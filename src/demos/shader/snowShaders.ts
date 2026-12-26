/*
 * Gravner–Griffeath snow crystals: a hexagonal lattice stored in a square texture with skewed axes, so the six
 * neighbours of (i, j) are ±(1,0), ±(0,1), ±(1,−1). One texel holds
 *   r — 1 once the cell belongs to the crystal     g — water frozen on, but not yet part of it
 *   b — ice                                        a — vapour
 * Two passes make a step: vapour spreads (and bounces off the ice), then cells along the edge freeze, join or melt.
 */
export const snowVert = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const HEAD = /* glsl */ `
precision highp float;
uniform sampler2D tState;
uniform float uN;
vec4 at(ivec2 p) { return texelFetch(tState, clamp(p, ivec2(0), ivec2(int(uN) - 1)), 0); }
const ivec2 NB[6] = ivec2[6](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1), ivec2(1, -1), ivec2(-1, 1));
/** plan position of a lattice cell measured from the seed, in cells */
vec2 planOf(vec2 c) { vec2 d = c - floor(uN * 0.5); return vec2(d.x + d.y * 0.5, d.y * 0.8660254); }
`
export const snowSeedFrag = /* glsl */ `
${HEAD}
uniform float uRho;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), c = ivec2(int(uN * 0.5));
  ivec2 d = p - c;
  int h = max(abs(d.x), max(abs(d.y), abs(d.x + d.y)));
  gl_FragColor = h <= 2 ? vec4(1.0, 0.0, 1.0, 0.0) : vec4(0.0, 0.0, 0.0, uRho);
}`
export const snowSpreadFrag = /* glsl */ `
${HEAD}
uniform float uRho;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = at(p);
  if (s.r < 0.5) {
    float sum = s.a;
    for (int k = 0; k < 6; k++) { vec4 n = at(p + NB[k]); sum += n.r > 0.5 ? s.a : n.a; }
    s.a = sum / 7.0;
    // the cloud far away keeps supplying vapour
    float r = length(planOf(vec2(p)));
    s.a = mix(s.a, uRho, smoothstep(uN * 0.46, uN * 0.49, r));
  }
  gl_FragColor = s;
}`
export const snowFreezeFrag = /* glsl */ `
${HEAD}
uniform float uBeta, uAlpha, uTheta, uKappa, uMu, uGamma;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = at(p);
  if (s.r < 0.5) {
    float n = 0.0, near = s.a;
    for (int k = 0; k < 6; k++) { vec4 q = at(p + NB[k]); n += step(0.5, q.r); near += q.a; }
    if (n > 0.5 && length(planOf(vec2(p))) < uN * 0.43) {
      s.g += (1.0 - uKappa) * s.a;
      s.b += uKappa * s.a;
      s.a = 0.0;
      bool join = n > 3.5 || (n < 2.5 ? s.g >= uBeta : (s.g >= 1.0 || (near < uTheta && s.g >= uAlpha)));
      if (join) { s.b += s.g; s.g = 0.0; s.r = 1.0; }
      else { float m = uMu * s.g, c = uGamma * s.b; s.g -= m; s.b -= c; s.a += m + c; }
    }
  }
  gl_FragColor = s;
}`

/** copies the crystal into one cell of the atlas as thickness + shape */
const SAMPLE = /* glsl */ `
/** smooth lookup at a plan position (cells): barycentric between the three lattice points around it */
vec4 ice(vec2 p) {
  vec2 q = vec2(p.x - p.y * 0.57735027, p.y * 1.15470054) + floor(uN * 0.5);
  vec2 i = floor(q), f = q - i;
  ivec2 c = ivec2(i);
  vec4 b = at(c + ivec2(1, 0)), d = at(c + ivec2(0, 1));
  if (f.x + f.y < 1.0) return at(c) * (1.0 - f.x - f.y) + b * f.x + d * f.y;
  return at(c + ivec2(1, 1)) * (f.x + f.y - 1.0) + b * (1.0 - f.y) + d * (1.0 - f.x);
}
`
export const snowKeepFrag = /* glsl */ `
${HEAD}
${SAMPLE}
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * uN * 0.88;
  vec4 s = ice(p);
  float k = uN * 0.0035;
  float h = s.b, g = length(vec2(ice(p + vec2(k, 0.0)).b - h, ice(p + vec2(0.0, k)).b - h));
  gl_FragColor = vec4(smoothstep(0.3, 0.7, s.r), clamp(h * 0.3, 0.0, 1.0), clamp(g * 0.6, 0.0, 1.0), 1.0);
}`

/*
 * Dark-field microscope: the crystal is lit from the side by coloured lamps, so flat ice stays dark and transparent
 * while every edge and ridge catches light. Growth lines are the thickness itself, shaded through a thin-film ramp.
 */
export const snowShowFrag = /* glsl */ `
${HEAD}
${SAMPLE}
uniform vec2 uRes, uCentre;
uniform float uScale, uTime, uSpin, uSoft, uFade;
uniform vec2 uLight;
uniform mat3 uTilt;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
vec3 back(vec2 uv) {
  vec3 c = mix(vec3(0.0016, 0.0040, 0.0120), vec3(0.0030, 0.0110, 0.0310), smoothstep(0.0, 1.0, uv.y));
  float a = uRes.x / uRes.y;
  c += vec3(0.0050, 0.0260, 0.0700) * exp(-3.4 * length((uv - uCentre) * vec2(a, 1.0)));
  c += vec3(0.0220, 0.0060, 0.0260) * exp(-3.6 * length((uv - vec2(uCentre.x + 0.20, 0.15)) * vec2(a, 1.0)));
  return c;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 q = (gl_FragCoord.xy - uCentre * uRes) / uScale;      // cells on screen
  // onto the tilted plane of the flake
  vec3 ro = vec3(q * 0.0, 900.0), rd = normalize(vec3(q, -900.0));
  vec3 n = uTilt * vec3(0.0, 0.0, 1.0);
  float t = -dot(ro, n) / dot(rd, n);
  vec3 hit = transpose(uTilt) * (ro + rd * t);
  vec2 p = hit.xy;
  float cs = cos(uSpin), sn = sin(uSpin);
  mat2 R = mat2(cs, sn, -sn, cs);
  p = R * p;
  vec3 bg = back(uv);
  vec3 col = bg;
  float lim = uN * 0.44;
  if (length(p) < lim) {
    float px = 1.0 / uScale;
    float e = max(0.9, px);
    vec4 s = ice(p);
    vec4 sx = ice(p + vec2(e, 0.0)), sy = ice(p + vec2(0.0, e)), tx = ice(p - vec2(e, 0.0)), ty = ice(p - vec2(0.0, e));
    float cover = (s.r * 2.0 + sx.r + sy.r + tx.r + ty.r) / 6.0;
    cover = smoothstep(0.34, 0.62, cover);
    // ridges sit where more water froze; the outline itself is a bevel
    vec2 g = vec2(sx.b - tx.b, sy.b - ty.b) / e * 0.85 + vec2(sx.r - tx.r, sy.r - ty.r) / e * 0.75;
    g = transpose(R) * g;
    vec3 N = normalize(vec3(-g, 1.0));
    vec3 L1 = normalize(vec3(uLight, 0.42)), L2 = normalize(vec3(-uLight.y, uLight.x, 0.35)), L3 = normalize(vec3(-uLight, 0.30));
    float slope = 1.0 - N.z;
    float a = pow(max(dot(N, L1), 0.0), 3.0), b = pow(max(dot(N, L2), 0.0), 4.0), c = pow(max(dot(N, L3), 0.0), 4.0);
    // light bent on its way through picks the backdrop from somewhere else
    vec3 through = back(uv - N.xy * 0.16) * 2.6;
    float thick = s.b;
    vec3 film = 0.5 + 0.5 * cos(6.2831 * (thick * 0.42 + vec3(0.02, 0.16, 0.34)));
    vec3 iceC = through * (0.6 + 0.6 * film) + vec3(0.012, 0.046, 0.098) * (0.5 + 0.9 * film);
    float hot = smoothstep(0.02, 0.42, slope);
    iceC += hot * (vec3(0.80, 0.93, 1.0) * a * 2.1 + vec3(0.36, 0.52, 1.0) * b * 1.2 + vec3(1.0, 0.55, 0.60) * c * 1.0);
    iceC += vec3(0.55, 0.78, 1.0) * hot * 0.10;
    // tiny facets flashing as it turns
    vec2 cell = floor(p * 0.5);
    float tw = hash(cell);
    iceC += vec3(1.0) * step(0.985, tw) * pow(0.5 + 0.5 * sin(uTime * 2.2 + tw * 900.0 + uSpin * 40.0), 18.0) * (0.25 + hot);
    // not yet joined water: a breath of frost round the edge
    vec3 mist = vec3(0.35, 0.60, 0.95) * min(s.g, 1.0) * 0.05 * (1.0 - cover);
    // vapour eaten away close to the crystal shows as a darker halo
    float eaten = clamp(1.0 - s.a / 0.5, 0.0, 1.0) * (1.0 - cover);
    col = mix(bg * (1.0 - 0.30 * eaten * uSoft) + mist, iceC, cover * uFade);
  }
  col = 1.0 - exp(-col * 1.55);
  col = pow(col, vec3(0.4545));
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`

/** every finished crystal keeps falling in the background, out of focus when it is near or far */
export const flakeVert = /* glsl */ `
attribute vec4 aSeed;
attribute float aSlot;
uniform float uTime, uAspect, uCount;
varying vec2 vP;
varying float vBlur, vA, vSlot;
void main() {
  float z = aSeed.z;
  float size = mix(0.018, 0.10, z * z);
  float y = fract(aSeed.y - uTime * mix(0.012, 0.055, z) * (0.8 + 0.4 * aSeed.w));
  float x = aSeed.x + sin(uTime * 0.3 * (0.6 + aSeed.w) + aSeed.y * 20.0) * 0.03 * (0.4 + z);
  float a = uTime * (aSeed.w - 0.5) * 0.9 + aSeed.x * 40.0, c = cos(a), s = sin(a);
  float flat_ = 0.35 + 0.65 * abs(cos(uTime * 0.5 * (0.5 + aSeed.w) + aSeed.y * 30.0));
  vec2 q = mat2(c, s, -s, c) * position.xy * vec2(1.0, 1.0);
  q.y *= flat_;
  vP = position.xy;
  vBlur = abs(z - 0.45) * 1.7;
  vA = smoothstep(0.0, 0.08, y) * mix(0.55, 0.9, z);
  vSlot = aSlot;
  gl_Position = vec4(x * 2.0 - 1.0 + q.x * size * 2.0 / uAspect, mix(-1.25, 1.25, y) + q.y * size * 2.0, 0.0, 1.0);
}`
export const flakeFrag = /* glsl */ `
uniform sampler2D tAtlas;
uniform float uCount;
varying vec2 vP;
varying float vBlur, vA, vSlot;
void main() {
  float r = length(vP) * 2.0;
  vec3 col;
  float a;
  // until something has been grown there is only plain snow
  float soft = (1.0 - smoothstep(0.25 * (1.0 - vBlur), 0.95, r)) * mix(0.34, 0.13, clamp(vBlur, 0.0, 1.0));
  if (vSlot < uCount) {
    vec2 c = vec2(mod(vSlot, 3.0), floor(vSlot / 3.0));
    vec4 t = textureLod(tAtlas, (vP * 0.98 + 0.5 + c) / vec2(3.0, 2.0), vBlur * 4.6);
    a = t.r * (0.25 + 0.5 * t.b + 0.25 * t.g) * mix(0.9, 0.5, vBlur);
  } else a = soft;
  gl_FragColor = vec4(vec3(0.50, 0.72, 1.0) * a * vA * 0.75, 1.0);
}`
