import * as THREE from 'three'

/*
 * The bowl and its breaks. One closed lathe (outside, rim, inside) is drawn once per shard; the fragment shader throws
 * away everything that does not belong to that shard. A shard is a cell of a 3D Voronoi diagram with a rough border, so
 * outside, inside and shadow all agree on where the crack runs. Looking through a cut you see the back of the wall,
 * which is painted as raw clay. Mended cracks are the same borders of earlier diagrams, filled with gold.
 */

export const SHARDS = 15
export const LAYERS = 3

const OUT: [number, number][] = [[0, 0.09], [0.5, 0.08], [0.52, 0], [0.64, 0], [0.67, 0.1], [0.74, 0.16], [1.02, 0.27], [1.28, 0.47], [1.47, 0.74], [1.58, 1.04], [1.625, 1.28]]
const IN: [number, number][] = [[1.6, 1.325], [1.555, 1.3], [1.515, 1.05], [1.4, 0.78], [1.21, 0.53], [0.95, 0.345], [0.6, 0.235], [0.25, 0.2], [0, 0.195]]

function profile(n: number) {
  // keep the foot crisp, round the rest
  const curve = (p: [number, number][], k: number) => new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(k).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y))
  const foot = OUT.slice(0, 5).map(([x, y]) => new THREE.Vector2(x, y))
  const wall = curve(OUT.slice(4), n)
  const inner = curve([OUT[OUT.length - 1], ...IN], n)
  return [...foot, ...wall.slice(1), ...inner.slice(1)]
}
export const bowlGeometry = (seg = 176, n = 26) => new THREE.LatheGeometry(profile(n), seg)

/** a point in the middle of the wall: a = angle, t = 0 foot … 1 rim */
function wallPoint(a: number, t: number, out: THREE.Vector3) {
  const f = t * 5.999 + 4
  const i = Math.floor(f)
  const k = f - i
  const [x0, y0] = OUT[i]
  const [x1, y1] = OUT[Math.min(10, i + 1)]
  const r = x0 + (x1 - x0) * k - 0.03
  return out.set(Math.sin(a) * r, y0 + (y1 - y0) * k + 0.02, Math.cos(a) * r)
}

/** shard centres: small ones round the blow, larger ones further away */
export function scatterSeeds(hit: THREE.Vector3, rnd: () => number) {
  const out: THREE.Vector3[] = []
  const p = new THREE.Vector3()
  for (let tries = 0; out.length < SHARDS; tries++) {
    if (out.length === 0) p.set(0, 0.14, 0) // the foot stays in one piece
    else wallPoint(rnd() * Math.PI * 2, 0.12 + 0.88 * Math.sqrt(rnd()), p)
    const gap = (0.26 + 0.24 * p.distanceTo(hit)) * Math.pow(0.985, tries / 6)
    if (out.every((q) => q.distanceTo(p) > gap)) out.push(p.clone())
  }
  return out
}

const CUT = /* glsl */ `
uniform vec3 uSeeds[${SHARDS * LAYERS}];
uniform int uCur;
uniform float uApart;
varying vec3 vP;
varying float vId;
vec3 tri(vec3 p) { return abs(fract(p) - 0.5) * 2.0; }
/** a broken edge is never smooth */
vec3 rough(vec3 p) {
  return p + 0.075 * (tri(p.yzx * 1.7 + 0.13) - 0.5) + 0.032 * (tri(p.zxy * 4.9 + 0.37) - 0.5) + 0.010 * (tri(p.yzx * 15.0) - 0.5);
}
/** x: shard, y: distance to its border */
vec2 shard(vec3 p, int layer) {
  float d1 = 1e9, best = 0.0;
  vec3 s1 = vec3(0.0);
  for (int i = 0; i < ${SHARDS}; i++) {
    vec3 s = uSeeds[layer * ${SHARDS} + i];
    float d = dot(p - s, p - s);
    if (d < d1) { d1 = d; best = float(i); s1 = s; }
  }
  float b = 1e9;
  for (int i = 0; i < ${SHARDS}; i++) {
    vec3 s = uSeeds[layer * ${SHARDS} + i];
    float g = distance(s, s1);
    if (g > 1e-4) b = min(b, (dot(p - s, p - s) - d1) / (2.0 * g));
  }
  return vec2(best, b);
}
`
const VARY = 'varying vec3 vP;\nvarying float vId;\n'

export type BowlUniforms = {
  uSeeds: { value: THREE.Vector3[] }
  uCur: { value: number }
  uApart: { value: number }
  uCrack: { value: number }
  uGold: { value: THREE.Vector3 }
  uHits: { value: THREE.Vector3[] }
  uGlaze: { value: THREE.Vector3 }
}

export function bowlMaterials() {
  const u: BowlUniforms = {
    uSeeds: { value: Array.from({ length: SHARDS * LAYERS }, () => new THREE.Vector3(99, 99, 99)) },
    uCur: { value: 0 },
    uApart: { value: 0 },
    uCrack: { value: 0 },
    uGold: { value: new THREE.Vector3() },
    uHits: { value: Array.from({ length: LAYERS }, () => new THREE.Vector3()) },
    uGlaze: { value: new THREE.Vector3(1, 0, 0) },
  }
  const vert = (s: THREE.WebGLProgramParametersWithUniforms) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VARY}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;\nvId = float(gl_InstanceID);')
  }
  const surface = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.12 })
  surface.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    vert(s)
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${CUT}
uniform float uCrack;
uniform vec3 uGold;
uniform vec3 uHits[${LAYERS}];
uniform vec3 uGlaze;
float gGold, gLine, gClay, gRise;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + 1.0), f.x), f.y), f.z);
}
/** three glazes: tenmoku with hare's-fur streaks, celadon that pools, white with a cobalt line */
vec3 glaze(vec3 p) {
  float a = atan(p.x, p.z), y = p.y;
  float fur = n3(vec3(sin(a) * 62.0, y * 5.0, cos(a) * 62.0)) * 0.55 + n3(vec3(sin(a) * 130.0, y * 9.0, cos(a) * 130.0)) * 0.45;
  float low = smoothstep(1.32, 0.35, y);
  vec3 t = mix(vec3(0.012, 0.009, 0.010), vec3(0.21, 0.085, 0.030), smoothstep(0.46, 0.80, fur) * (1.0 - low * 0.85));
  t = mix(t, vec3(0.30, 0.15, 0.06), smoothstep(1.24, 1.32, y) * 0.9);
  vec3 c = mix(vec3(0.33, 0.50, 0.40), vec3(0.15, 0.33, 0.26), smoothstep(0.75, 0.2, y) * 0.8) * (0.94 + 0.1 * n3(p * 5.0));
  c = mix(c, vec3(0.62, 0.70, 0.58), smoothstep(1.27, 1.325, y) * 0.7);
  vec3 w = vec3(0.86, 0.85, 0.82);
  float wob = 0.012 * sin(a * 9.0) + 0.02 * (n3(vec3(sin(a) * 3.0, 0.0, cos(a) * 3.0)) - 0.5);
  float ln = 1.0 - smoothstep(0.012, 0.022, abs(y - 1.17 - wob));
  ln = max(ln, 0.9 - smoothstep(0.004, 0.010, abs(y - 1.115 - wob)));
  ln = max(ln, 1.0 - smoothstep(0.010, 0.018, abs(y - 0.36 - wob * 0.5)));
  w = mix(w, vec3(0.035, 0.09, 0.36) * (0.7 + 0.6 * fur), clamp(ln, 0.0, 1.0));
  return t * uGlaze.x + c * uGlaze.y + w * uGlaze.z;
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 q = rough(vP);
  vec2 cur = shard(q, uCur);
  if (uApart > 0.5 && abs(cur.x - vId) > 0.5) discard;
  gGold = 0.0; gLine = 0.0; gRise = 0.0;
  float wob = 0.7 + 0.75 * n3(vP * 7.0);
  for (int l = 0; l < ${LAYERS}; l++) {
    float g = uGold[l];
    if (g <= 0.0) continue;
    float b = l == uCur ? cur.y : shard(q, l).y;
    // gold is laid along the seams starting from the blow
    float on = smoothstep(0.0, 0.05, g * 1.15 - distance(vP, uHits[l]) / 3.4 - 0.05 * n3(vP * 9.0));
    float w = 0.0205 * wob * on;
    gGold = max(gGold, 1.0 - smoothstep(w * 0.82, w + 0.0015, b));
    gRise = max(gRise, on * sqrt(max(0.0, 1.0 - b * b / max(w * w, 1e-7))));
  }
  float run = smoothstep(0.0, 0.03, uCrack * 1.2 - distance(vP, uHits[uCur]) / 3.0);
  gLine = (1.0 - smoothstep(0.002, 0.0075, cur.y)) * run * (1.0 - gGold);
  gClay = gl_FrontFacing ? smoothstep(0.125, 0.10, vP.y + 0.03 * n3(vP * 6.0)) * step(0.3, length(vP.xz)) : 1.0;
  gLine *= 1.0 - uApart;
  vec3 clay = vec3(0.42, 0.24, 0.15) * (0.8 + 0.4 * n3(vP * 40.0));
  diffuseColor.rgb = mix(glaze(vP), clay, gClay);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015, 0.01, 0.008), gLine);
  if (gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.68, 0.22), gGold); else gGold = 0.0;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(mix(roughnessFactor, 0.95, max(gClay, gLine)), 0.24 + 0.16 * n3(vP * 30.0), gGold);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, 0.82, gGold);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
  {
    // the seam stands a little proud of the glaze
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
    float hx = dFdx(gRise), hy = dFdy(gRise);
    vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
    float det = dot(dx, r1);
    vec3 grad = sign(det) * (hx * r1 + hy * r2) * 0.0075;
    if (gGold > 0.0 && abs(det) > 1e-12) normal = normalize(abs(det) * normal - grad);
  }`,
      )
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n  clearcoatNormal = normal;')
  }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    vert(s)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${CUT}`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (uApart > 0.5 && abs(shard(rough(vP), uCur).x - vId) > 0.5) discard;')
  }
  return { u, surface, depth }
}
