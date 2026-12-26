/* Saturn's rings in units of the planet's radius: optical depth by distance, and the parts people have named. */

export const R_IN = 1.18
export const R_OUT = 2.36
export const GM = 1.7 // sets the pace: about 13 s for a lap at the edge of ring B
export const TABLE = 2048

export const PARTS = [
  { to: 1.239, name: 'D 环', say: '薄得几乎看不见，再往里就是大气了' },
  { to: 1.527, name: 'C 环', say: '像一层纱，隔着它能看见土星' },
  { to: 1.951, name: 'B 环', say: '最亮也最密，光都透不过去' },
  { to: 2.027, name: '卡西尼缝', say: '三百多年前就被看见了，里面其实还有一点冰' },
  { to: 2.209, name: 'A 环', say: '外圈这道亮环，边缘齐得像裁过' },
  { to: 2.219, name: '恩克缝', say: '小卫星“潘”住在这道缝里，缝就是它扫出来的' },
  { to: 2.272, name: 'A 环外缘', say: '再往外就散了' },
  { to: 2.33, name: 'F 环', say: '细细一根，被两颗小卫星夹着走' },
]
export const partAt = (r: number) => PARTS.find((p) => r < p.to) ?? PARTS[PARTS.length - 1]

const noise = (seed: number) => {
  const h = (i: number) => {
    const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  return (x: number) => {
    const i = Math.floor(x)
    const f = x - i
    const u = f * f * (3 - 2 * f)
    return h(i) * (1 - u) + h(i + 1) * u
  }
}
const n1 = noise(1)
const n2 = noise(2)
const n3 = noise(3)
const grain = (r: number) => 0.5 * n1(r * 42) + 0.3 * n2(r * 130) + 0.2 * n3(r * 390)
const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** optical depth */
export function tau(r: number) {
  const g = grain(r)
  if (r < 1.239) return 0.012 * step(1.16, 1.23, r) * (0.4 + g)
  if (r < 1.527) return (0.06 + 0.16 * step(1.24, 1.52, r)) * (0.35 + 1.3 * g) + (Math.abs(r - 1.293) < 0.004 || Math.abs(r - 1.45) < 0.006 ? 0.3 : 0)
  if (r < 1.951) {
    const core = step(1.53, 1.68, r)
    return (0.75 + 1.2 * core) * (0.38 + 1.25 * g) * step(1.527, 1.533, r)
  }
  if (r < 2.027) return 0.1 * (0.3 + 1.2 * g) * step(1.957, 1.966, r) + 0.02
  if (r < 2.272) {
    if (Math.abs(r - 2.214) < 0.0052 || Math.abs(r - 2.2655) < 0.0016) return 0.004
    return (0.72 - 0.25 * step(2.03, 2.13, r)) * (0.62 + 0.72 * g) * step(2.027, 2.031, r)
  }
  return 0.35 * Math.exp(-(((r - 2.326) / 0.005) ** 2))
}

/** [optical depth, r, g, b] over R_IN … R_OUT, for shaders and for colouring the particles */
export function ringTable() {
  const d = new Float32Array(TABLE * 4)
  for (let i = 0; i < TABLE; i++) {
    const r = R_IN + ((i + 0.5) / TABLE) * (R_OUT - R_IN)
    const t = tau(r)
    const g = grain(r + 7)
    let c: [number, number, number]
    if (r < 1.527) c = [0.42, 0.37, 0.32]
    else if (r < 1.951) {
      const k = step(1.53, 1.75, r)
      c = [0.74 + 0.22 * k, 0.6 + 0.24 * k, 0.43 + 0.25 * k]
    } else if (r < 2.027) c = [0.5, 0.46, 0.42]
    else if (r < 2.3) c = [0.74, 0.68, 0.6]
    else c = [0.8, 0.78, 0.76]
    const v = 0.78 + 0.42 * g
    d.set([t, c[0] * v, c[1] * v, c[2] * v], i * 4)
  }
  return d
}

/** starting radii, as many per place as the ring is dense there */
export function sampleRadii(n: number, rnd: () => number) {
  const cdf = new Float64Array(TABLE + 1)
  for (let i = 0; i < TABLE; i++) {
    const r = R_IN + ((i + 0.5) / TABLE) * (R_OUT - R_IN)
    // dense parts saturate, or ring B would take every particle there is
    cdf[i + 1] = cdf[i] + r * (1 - Math.exp(-1.5 * tau(r)))
  }
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = ((i + rnd()) / n) * cdf[TABLE]
    let lo = 0
    let hi = TABLE
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (cdf[m] <= t) lo = m
      else hi = m
    }
    out[i] = R_IN + ((lo + (t - cdf[lo]) / (cdf[hi] - cdf[lo] || 1)) / TABLE) * (R_OUT - R_IN)
  }
  return out
}

/* ------------------------------------------------------------------ shaders */

const COMMON = /* glsl */ `
#define R_IN ${R_IN.toFixed(3)}
#define R_OUT ${R_OUT.toFixed(3)}
#define GM ${GM.toFixed(3)}
uniform sampler2D tRing;
vec4 ringAt(float r) { return textureLod(tRing, vec2((r - R_IN) / (R_OUT - R_IN), 0.5), 0.0) * step(R_IN, r) * step(r, R_OUT); }
`
export const quadVert = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

/** state: position in the ring plane (xz) and velocity (vx, vz); home: starting radius, start angle, seeds */
export const seedFrag = /* glsl */ `
#define GM ${GM.toFixed(3)}
uniform sampler2D tHome;
varying vec2 vUv;
void main() {
  vec4 h = textureLod(tHome, vUv, 0.0);
  float v = sqrt(GM / h.x), c = cos(h.y), s = sin(h.y);
  gl_FragColor = vec4(c * h.x, -s * h.x, -s * v, -c * v);
}`
export const moveFrag = /* glsl */ `
#define GM ${GM.toFixed(3)}
uniform sampler2D tState, tHome;
uniform vec4 uMoon[4];     // x, z, GM of the moon, softening
uniform float uDt, uHeal;
varying vec2 vUv;
void main() {
  vec4 s = textureLod(tState, vUv, 0.0);
  float home = textureLod(tHome, vUv, 0.0).x;
  // drift – kick – drift keeps orbits closed for hours
  vec2 p = s.xy + s.zw * uDt * 0.5;
  float r = length(p);
  vec2 a = -GM * p / (r * r * r);
  for (int k = 0; k < 4; k++) {
    vec2 d = p - uMoon[k].xy;
    float q = dot(d, d) + uMoon[k].w * uMoon[k].w;
    a -= uMoon[k].z * d / (q * sqrt(q));
  }
  vec2 v = s.zw + a * uDt;
  // neighbours bumping into each other wear down whatever is not a circle
  vec2 e = p / r, t = vec2(e.y, -e.x);
  float vr = dot(v, e), vt = dot(v, t), vc = sqrt(GM / r);
  float k = 1.0 - exp(-uDt * 0.30);
  // with no moon about, every grain slowly finds its way back to where it started
  float want = uHeal * clamp((home - r) * 0.9, -0.12, 0.12);
  vr += (want - vr) * mix(k, 1.0 - exp(-uDt * 1.6), uHeal);
  vt += (vc - vt) * mix(k, 1.0 - exp(-uDt * 1.6), uHeal);
  v = e * vr + t * vt;
  p += v * uDt * 0.5;
  // whatever is thrown into the planet or far away starts again from home
  r = length(p);
  if (r < 1.04 || r > 3.6) {
    float an = atan(-p.y, p.x), c = cos(an), sn = sin(an), vv = sqrt(GM / home);
    p = vec2(c, -sn) * home;
    v = vec2(-sn, -c) * vv;
  }
  gl_FragColor = vec4(p, v);
}`

const LIGHT = /* glsl */ `
uniform vec3 uSun;
#define SQ 1.1086
/** 1 in sunlight, 0 behind the (slightly flattened) planet */
float sunlit(vec3 p) {
  vec3 q = p * vec3(1.0, SQ, 1.0), s = normalize(uSun * vec3(1.0, SQ, 1.0));
  float along = dot(q, s);
  float d = length(q - s * along);
  return along > 0.0 ? 1.0 : smoothstep(0.985, 1.012, d);
}`
export const grainVert = /* glsl */ `
${COMMON}
${LIGHT}
uniform sampler2D tState, tHome;
uniform float uPx, uSize, uMin;
varying vec3 vCol;
varying float vA, vBig;
varying vec3 vL;
void main() {
  vec4 s = textureLod(tState, position.xy, 0.0);
  vec4 h = textureLod(tHome, position.xy, 0.0);
  float thick = 0.0035;
  vec3 p = vec3(s.x, (h.z - 0.5) * thick * (0.4 + h.w), s.y);
  vec4 ring = ringAt(h.x);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float sz = uSize * (0.45 + 1.3 * h.w * h.w * h.w) * uPx / -mv.z;
  float want = max(sz, uMin);
  vA = min(1.0, (sz * sz) / (want * want));
  gl_PointSize = min(want, 46.0) + step(3.0, want);
  vBig = smoothstep(4.0, 7.0, want);
  gl_Position = projectionMatrix * mv;
  vec3 V = normalize(cameraPosition - p);
  float lit = sunlit(p);
  // on the sunny face light comes back; on the other it has to get through, so dense rings turn dark
  float same = step(0.0, V.y * uSun.y);
  float t = ring.x;
  float through = exp(-t * 1.3) * (0.35 + 1.1 * min(1.0, t * 5.0));
  float ahead = pow(max(0.0, dot(-V, uSun)), 6.0);
  float dust = exp(-t * 3.0);
  float b = mix(through * 0.62, 0.10 + 0.62 * (1.0 - exp(-t * 1.25)), same) + ahead * dust * 1.5;
  vCol = ring.yzw * ring.yzw * 1.25 * b * (0.82 + 0.4 * h.z) * (0.022 + lit);
  // planetshine on the part that lies in shadow or close in
  vCol += ring.yzw * vec3(0.9, 0.75, 0.5) * 0.02 * smoothstep(2.4, 1.2, length(p));
  vL = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
  if (h.x > 2.29) vA *= 0.9;
}`
export const grainFrag = /* glsl */ `
varying vec3 vCol;
varying float vA, vBig;
varying vec3 vL;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  q.y = -q.y;
  float d = dot(q, q);
  if (d > 1.0) discard;
  // up close each point is a lump of ice with its own day side
  vec3 n = vec3(q, sqrt(1.0 - d));
  float s = mix(1.0, 0.12 + 1.15 * max(0.0, dot(n, vL)), vBig);
  float a = vA * mix(1.0, 1.0 - smoothstep(0.80, 1.0, d), vBig);
  vec3 c = vCol * s;
  c = pow(1.0 - exp(-c * 1.45), vec3(0.4545));
  gl_FragColor = vec4(c, a);
}`

export const planetVert = /* glsl */ `
varying vec3 vP, vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  vN = normalize(position * vec3(1.0, 1.1086, 1.0));
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const planetFrag = /* glsl */ `
${COMMON}
${LIGHT}
uniform float uTime;
varying vec3 vP, vN;
float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float ns(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  float lat = asin(clamp(N.y, -1.0, 1.0)), lon = atan(N.z, N.x);
  // soft bands, each drifting at its own speed; three-fold seams avoided by using cos/sin of longitude
  float wob = ns(vec2(cos(lon) * 3.0 + lat * 14.0, sin(lon) * 3.0 + uTime * 0.02)) - 0.5;
  float l = lat + wob * 0.018;
  float b = 0.5 + 0.22 * sin(l * 9.0 + 0.6) + 0.14 * sin(l * 23.0 + 1.7) + 0.09 * sin(l * 51.0) + 0.05 * sin(l * 97.0 + 0.4);
  vec3 c = mix(vec3(0.60, 0.42, 0.22), vec3(0.96, 0.80, 0.53), smoothstep(0.1, 0.9, b));
  c = mix(c, vec3(0.98, 0.88, 0.66), 0.55 * exp(-pow(lat * 5.5, 2.0)));
  c = mix(c, vec3(0.55, 0.56, 0.50), 0.55 * smoothstep(0.85, 1.35, abs(lat)));
  // the six-sided jet stream round the north pole
  float pr = 1.5708 - lat, hx = cos(mod(lon + uTime * 0.05, 1.0472) - 0.5236);
  float edge = pr * hx / 0.2;
  c = mix(c, c * vec3(0.70, 0.62, 0.50), smoothstep(1.06, 0.98, edge) * 0.6);
  c *= 1.0 - 0.35 * exp(-pow((edge - 1.0) * 11.0, 2.0)) * step(0.0, lat);
  float nl = dot(N, uSun);
  float day = smoothstep(-0.05, 0.22, nl) * (0.25 + 0.75 * max(nl, 0.0));
  // stripes of shadow the rings throw on it
  float t = -vP.y / uSun.y;
  float sh = 1.0;
  if (t > 0.0) {
    float r = length((vP + uSun * t).xz);
    sh = exp(-ringAt(r).x * 1.6);
  }
  float nv = max(dot(N, V), 0.0);
  vec3 col = c * day * sh * (0.35 + 0.65 * pow(nv, 0.45)) * 1.25;
  // light scattered back from the rings keeps the night side from being quite black
  col += c * vec3(0.55, 0.52, 0.48) * 0.030 * smoothstep(0.75, 0.0, abs(lat)) * (0.3 + 0.7 * nv);
  // sunlight bent round the edge when we look from behind
  float rim = pow(1.0 - nv, 5.0);
  col += vec3(1.0, 0.72, 0.42) * rim * smoothstep(-0.35, 0.25, nl) * (0.10 + 1.4 * pow(max(0.0, dot(-V, uSun)), 4.0));
  col = pow(1.0 - exp(-col * 1.45), vec3(0.4545));
  col += (h1(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`
