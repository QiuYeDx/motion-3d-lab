/*
 * Physarum after Jeff Jones (2010): each agent smells the trail at three points ahead, turns towards the strongest,
 * steps and leaves a little trail; the trail spreads and fades. Food keeps smelling, light repels.
 * All coordinates are texels of the trail field.
 */
export const slimeVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const HASH = /* glsl */ `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`

export const slimeAgentFrag = /* glsl */ `
precision highp float;
uniform sampler2D tAgents, tTrail, tLight, tFood;
uniform vec2 uField;
uniform float uTick, uReach, uCount, uReset;
uniform vec4 uArea;   // centre, half size of the ground worth searching (texels)
varying vec2 vUv;
${HASH}
float smell(vec2 p) {
  vec2 uv = p / uField;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return -40.0;
  // a road can only smell so good: that keeps two roads from always becoming one
  float s = min(texture2D(tTrail, uv).r, 26.0);
  vec2 o = max(abs(p - uArea.xy) - uArea.zw, 0.0);
  return s - texture2D(tLight, uv).r * 60.0 - min(120.0, length(o) * 0.8);
}
void main() {
  vec4 a = texture2D(tAgents, vUv);
  vec2 id = gl_FragCoord.xy;
  float r1 = hash(id + fract(uTick * 0.137) * 911.0), r2 = hash(id.yx + fract(uTick * 0.091) * 577.0);
  // now and then an agent starts again from a piece of food: that is the flow that keeps every road in use
  bool born = uReset > 0.5 || r1 < 0.0016;
  if (born) {
    float k = floor(hash(id * 1.7 + r2 * 91.0) * uCount);
    vec4 f = texture2D(tFood, vec2((k + 0.5) / 64.0, 0.5));
    float d = hash(id + 7.7 + r2) * 6.2831853;
    float rr = sqrt(hash(id + 3.1)) * (4.0 + 5.0 * uReset);
    gl_FragColor = vec4(f.xy * uField + vec2(cos(d), sin(d)) * rr, d, a.w);
    return;
  }
  float explorer = step(hash(id * 0.71), 0.06);
  float sa = mix(0.46, 0.7, explorer), ra = mix(0.42, 0.7, explorer);
  float h = a.z;
  float c = smell(a.xy + vec2(cos(h), sin(h)) * uReach);
  float l = smell(a.xy + vec2(cos(h + sa), sin(h + sa)) * uReach);
  float r = smell(a.xy + vec2(cos(h - sa), sin(h - sa)) * uReach);
  if (c < l && c < r) h += r2 < 0.5 ? ra : -ra;
  else if (l > r && l > c) h += ra;
  else if (r > l && r > c) h -= ra;
  h += (r1 - 0.5) * mix(0.10, 0.5, explorer);
  vec2 q = a.xy + vec2(cos(h), sin(h)) * 1.15;
  if (q.x < 2.0 || q.y < 2.0 || q.x > uField.x - 2.0 || q.y > uField.y - 2.0) {
    q = clamp(q, vec2(2.0), uField - 2.0);
    h += 2.2 + r2 * 1.9;
  }
  gl_FragColor = vec4(q, mod(h, 6.2831853), a.w);
}`

export const slimeDepositVert = /* glsl */ `
uniform sampler2D tAgents;
uniform vec2 uField;
void main() {
  vec4 a = texture2D(tAgents, position.xy);
  gl_Position = vec4(a.xy / uField * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}`
export const slimeDepositFrag = /* glsl */ `
uniform float uAmount;
void main() { gl_FragColor = vec4(uAmount, 0.0, 0.0, 1.0); }`

/** food keeps giving off scent: a soft disc per flake */
export const slimeScentVert = /* glsl */ `
attribute float aOn;
uniform vec2 uField;
varying float vOn;
void main() { vOn = aOn; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = aOn > 0.0 ? 22.0 : 0.0; }`
export const slimeScentFrag = /* glsl */ `
varying float vOn;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vOn * 1.5 * max(0.0, 1.0 - d * d), 0.0, 0.0, 1.0); }`

export const slimeSpreadFrag = /* glsl */ `
precision highp float;
uniform sampler2D tTrail, tLight;
uniform vec2 uField;
varying vec2 vUv;
void main() {
  vec2 e = 1.0 / uField;
  float s = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture2D(tTrail, vUv + vec2(float(x), float(y)) * e).r;
  float c = texture2D(tTrail, vUv).r;
  float v = mix(c, s / 9.0, 0.62) * 0.9;
  v *= 1.0 - 0.35 * min(1.0, texture2D(tLight, vUv).r);
  // slow history for the eye: veins that carry more for longer stand out
  float slow = mix(texture2D(tTrail, vUv).g, v, 0.05);
  gl_FragColor = vec4(v, slow, 0.0, 1.0);
}`

export const slimeLightFrag = /* glsl */ `
precision highp float;
uniform sampler2D tLight;
uniform vec4 uStroke;   // from, to (field px)
uniform float uOn, uRad, uFade;
uniform vec2 uField;
varying vec2 vUv;
void main() {
  float v = texture2D(tLight, vUv).r * uFade;
  if (uOn > 0.5) {
    vec2 p = vUv * uField, a = uStroke.xy, b = uStroke.zw - uStroke.xy;
    float t = clamp(dot(p - a, b) / max(dot(b, b), 1e-4), 0.0, 1.0);
    v = max(v, 1.0 - smoothstep(uRad * 0.55, uRad, length(p - a - b * t)));
  }
  gl_FragColor = vec4(v, 0.0, 0.0, 1.0);
}`

export const slimeShowFrag = /* glsl */ `
precision highp float;
uniform sampler2D tTrail, tLight;
uniform vec2 uField;
uniform float uTime, uPx;
varying vec2 vUv;
${HASH}
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
float body(vec2 uv) {
  vec2 t = texture2D(tTrail, uv).rg;
  return 1.0 - exp(-max(0.0, mix(t.r, t.g, 0.72) - 1.1) * 0.115);
}
void main() {
  vec2 e = 1.0 / uField, p = vUv * uField;
  float h = body(vUv);
  float hx = body(vUv + vec2(e.x, 0.0)) - body(vUv - vec2(e.x, 0.0));
  float hy = body(vUv + vec2(0.0, e.y)) - body(vUv - vec2(0.0, e.y));
  float sh = body(vUv + vec2(-3.0, 4.0) * e);
  vec3 n = normalize(vec3(-hx, -hy, 0.34));
  // agar: dark, wet, a little cloudy
  float cloud = vn(p * 0.012) * 0.6 + vn(p * 0.05) * 0.3 + vn(p * 0.6) * 0.1;
  vec2 q = vUv - vec2(0.64, 0.56);
  vec3 agar = mix(vec3(0.050, 0.056, 0.042), vec3(0.135, 0.140, 0.095), exp(-dot(q, q) * 3.2)) * (0.8 + 0.4 * cloud);
  agar *= 1.0 - 0.45 * smoothstep(0.1, 0.7, sh) * (1.0 - smoothstep(0.05, 0.4, h));
  // a thin film of slime left behind where it has searched
  float film = smoothstep(0.02, 0.9, texture2D(tTrail, vUv).g * 0.32);
  agar = mix(agar, vec3(0.27, 0.225, 0.075), film * 0.55);
  // veins: ochre at the edge, egg-yolk where they swell; the plasma inside pulses back and forth
  float pulse = 0.5 + 0.5 * sin(uTime * 2.1 + vn(p * 0.02) * 9.0);
  vec3 thin = vec3(0.62, 0.40, 0.07), mid = vec3(0.95, 0.70, 0.10), thick = vec3(1.0, 0.90, 0.36);
  vec3 vein = h < 0.5 ? mix(thin, mid, h * 2.0) : mix(mid, thick, h * 2.0 - 1.0);
  float lit = max(0.0, dot(n, normalize(vec3(-0.5, 0.65, 0.6))));
  vein *= 0.42 + 0.72 * lit + 0.10 * pulse * h;
  float spec = pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.5, 1.0)))), 42.0);
  vein += vec3(1.0, 0.97, 0.82) * spec * 0.55 * smoothstep(0.2, 0.6, h);
  vec3 col = mix(agar, vein, smoothstep(0.05, 0.26, h));
  // light on the dish
  float li = texture2D(tLight, vUv).r;
  col += vec3(0.60, 0.70, 0.86) * li * (0.30 + 0.10 * cloud) * (1.0 - 0.5 * h);
  col += (hash(gl_FragCoord.xy) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}`

/** an oat flake: an oval with a crease, lying at its own angle */
export const slimeFlakeVert = /* glsl */ `
attribute float aOn;
attribute float aSeed;
uniform float uSize;
varying float vOn;
varying float vSeed;
void main() { vOn = aOn; vSeed = aSeed; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = aOn > 0.0 ? uSize * (1.0 + 0.6 * (1.0 - aOn)) : 0.0; }`
export const slimeFlakeFrag = /* glsl */ `
varying float vOn;
varying float vSeed;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float a = vSeed * 6.28;
  p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
  vec2 q = p * vec2(1.35, 1.95 + 0.25 * sin(vSeed * 40.0));
  float d = length(q) + 0.05 * sin(atan(q.y, q.x) * 5.0 + vSeed * 20.0);
  float shape = 1.0 - smoothstep(0.86, 0.95, d);
  float shadow = 1.0 - smoothstep(0.6, 1.25, length(q - vec2(0.12, 0.2)));
  float crease = exp(-pow(q.y * 9.0 - 0.8 * sin(q.x * 2.0), 2.0)) * (1.0 - smoothstep(0.5, 0.8, abs(q.x)));
  vec3 c = mix(vec3(0.97, 0.91, 0.77), vec3(0.80, 0.68, 0.47), smoothstep(0.2, 0.95, d));
  c = mix(c, vec3(0.70, 0.56, 0.36), crease * 0.32);
  float al = max(shape, shadow * 0.55) * vOn;
  gl_FragColor = vec4(mix(vec3(0.02), c, shape), al);
}`
