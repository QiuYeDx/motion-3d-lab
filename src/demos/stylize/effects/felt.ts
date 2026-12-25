import type { StylizeEffect } from '../../../lib/stylize'
import { FX_COMMON } from './shared'

/*
 * 羊毛毡 — the picture as thousands of short curled wool fibres. A jittered grid deals out fibres; each takes the colour
 * of the scene at its own root, so along every silhouette fibres of one colour stray over the other and the edge turns
 * fuzzy by itself. Fibres overlap by a random height, those of an object lying above the ground cloth.
 */

export const feltModes = [
  { id: 'needle', label: '戳毡', en: 'Needle felt' },
  { id: 'patch', label: '布贴', en: 'Appliqué' },
  { id: 'natural', label: '原色羊毛', en: 'Undyed' },
] as const
export type FeltMode = (typeof feltModes)[number]['id']
export const feltMeta = { title: '羊毛毡', en: 'Needle Felt', background: '#c7d7d6', theme: 'light' as const }

const FRAG = /* glsl */ `
${FX_COMMON}
uniform float uPatch;    // 0 modelled wool … 1 flat felt shapes sewn on
uniform float uNatural;  // 1 undyed fleece
uniform float uFuzz;     // fibre length

vec3 dye(vec3 c) {
  // wool takes colour softly: less contrast, never quite black or white
  float l = luma(c);
  vec3 d = mix(vec3(l), c, 0.93);
  d = 0.065 + d * 0.89;
  if (uNatural > 0.001) {
    vec3 n = l < 0.45 ? mix(vec3(0.19, 0.15, 0.13), vec3(0.55, 0.43, 0.34), l / 0.45) : mix(vec3(0.55, 0.43, 0.34), vec3(0.95, 0.91, 0.84), (l - 0.45) / 0.55);
    d = mix(d, n, uNatural);
  }
  return d;
}
/** colour of the wool rooted at a point; a = 1 on objects */
vec4 wool(vec2 q) {
  vec4 n = nrmT(q);
  vec3 c = toS(sceneT(q).rgb);
  if (uPatch > 0.001 && n.a > 0.5) {
    // cut from a sheet: one even colour with only a hint of the light
    float mx = max(c.r, max(c.g, c.b));
    vec3 hue = c / max(mx, 0.02);
    float v = mx < 0.24 ? 0.17 : (mx < 0.52 ? 0.54 : (mx < 0.80 ? 0.78 : 0.95));
    c = mix(c, hue * v, uPatch);
  }
  return vec4(dye(c), n.a);
}

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr;
  // the mat underneath: colours a little displaced where the wool was pushed about
  vec2 wob = (vec2(vnoise(cp * 0.16), vnoise(cp * 0.16 + 31.0)) - 0.5) * 5.0 * uDpr;
  vec4 base = wool(px + wob);
  float mat_ = fbm(cp * vec2(0.09, 0.11)) * 0.6 + vnoise(cp * 0.7) * 0.4;
  vec3 col = base.rgb * (0.80 + 0.20 * mat_);
  float top = -1.0, shade = 1.0;

  const float CELL = 6.6;
  vec2 gi = floor(cp / CELL);
  for (int k = 0; k < 25; k++) {
    vec2 g = gi + vec2(float(k % 5) - 2.0, float(k / 5) - 2.0);
    vec4 h = vec4(hash12(g + 1.7), hash12(g + 19.3), hash12(g + 43.1), hash12(g + 71.9));
    vec2 o = (g + h.xy) * CELL;
    float a = h.z * TAU;
    vec2 d = vec2(cos(a), sin(a));
    vec2 q = cp - o;
    float len = (8.0 + 6.5 * h.w) * uFuzz;
    float x = dot(q, d), u = x / len;
    if (abs(u) > 1.0) continue;
    float curl = (h.y - 0.5) * 0.115 * x * x + 0.8 * sin(x * 0.5 + h.x * 9.0);
    float y = dot(q, vec2(-d.y, d.x)) - curl;
    float w = 0.72 * (1.0 - u * u * 0.6);
    float m = 1.0 - smoothstep(w - 0.35, w + 0.55, abs(y));
    if (m < 0.02) continue;
    vec4 f = wool(o * uDpr);
    // objects lie on top of the cloth; within each, chance decides
    float z = h.w * 0.8 + f.a * 0.55;
    if (z < top) continue;
    // most strands match, some are lighter or from another batch
    float tone = 0.90 + 0.22 * h.x;
    vec3 fc = f.rgb * tone;
    fc = mix(fc, mix(vec3(0.97, 0.94, 0.88), f.rgb, 0.45), step(0.955, h.y) * 0.7);
    fc *= 0.86 + 0.20 * smoothstep(-w, w, y * (d.x > 0.0 ? 1.0 : -1.0));
    top = mix(top, z, step(0.5, m));
    col = mix(col, fc, m * 0.78);
  }

  // shapes press into the ground: a soft shadow around and a rounded edge inside
  float near = 0.0, inside = 0.0;
  for (int k = 0; k < 10; k++) {
    float a = float(k) * 0.6283185;
    vec2 e = vec2(cos(a), sin(a));
    near += nrmT(px + (e * 7.0 + vec2(-2.5, 4.0)) * uDpr).a;
    inside += 1.0 - nrmT(px + e * mix(5.0, 6.5, uPatch) * uDpr).a;
  }
  col *= 1.0 - 0.36 * smoothstep(0.0, 8.0, near) * (1.0 - base.a);
  col *= 1.0 - 0.20 * smoothstep(1.0, 7.0, inside) * base.a;

  // needle pricks
  vec2 ni = floor(cp / 10.5);
  vec2 no = (ni + 0.2 + 0.6 * vec2(hash12(ni + 5.0), hash12(ni + 55.0))) * 10.5;
  float prick = 1.0 - smoothstep(0.5, 2.6, length(cp - no));
  col *= 1.0 - prick * 0.13 * step(0.55, hash12(ni + 9.0)) * (1.0 - uPatch * 0.7);

  if (uPatch > 0.001) {
    // a running stitch just inside the edge: walk outwards to find the border and its direction
    vec2 grad = vec2(0.0);
    float lo = 0.0, hi = 0.0;
    vec2 o2 = outline(px, 5.4 * uDpr), o1 = outline(px, 3.4 * uDpr);
    for (int k = 0; k < 12; k++) {
      float a = float(k) * 0.5235988;
      vec2 e = vec2(cos(a), sin(a));
      vec4 s = wool(px + e * 7.0 * uDpr);
      vec3 dc = abs(s.rgb - base.rgb);
      grad += e * (max(dc.r, max(dc.g, dc.b)) + abs(s.a - base.a));
    }
    float band = clamp(o2.x - o1.x, 0.0, 1.0) * base.a;
    vec2 t = normalize(vec2(-grad.y, grad.x) + 1e-4);
    // dashes measured along the border; the anchor grid keeps them steady round curves
    vec2 an = (floor(cp / 46.0) + 0.5) * 46.0;
    float s = dot(cp - an, t);
    float dash = smoothstep(-0.25, 0.1, sin(s * 0.62));
    vec3 thread = luma(base.rgb) > 0.55 ? vec3(0.42, 0.33, 0.30) : vec3(0.96, 0.92, 0.84);
    float st = band * dash * uPatch;
    col = mix(col, thread * (0.86 + 0.2 * sin(s * 3.0)), st);
  }
  col *= 1.13 + 0.06 * vnoise(cp * 1.4);
  vec2 uv = px / uRes;
  col *= 1.0 - 0.10 * smoothstep(0.45, 1.0, length((uv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  return clamp(col, 0.0, 1.0);
}`

type State = { patch: number; natural: number; fuzz: number }
const STATE = new WeakMap<StylizeEffect, State>()

export function createFeltEffect(): StylizeEffect {
  const st: State = { patch: 0, natural: 0, fuzz: 1 }
  const u = { uPatch: { value: 0 }, uNatural: { value: 0 }, uFuzz: { value: 1 } }
  const fx: StylizeEffect = {
    frag: FRAG,
    normals: true,
    background: feltMeta.background,
    uniforms: u,
    update(dt) {
      const k = 1 - Math.exp(-dt * 4)
      u.uPatch.value += (st.patch - u.uPatch.value) * k
      u.uNatural.value += (st.natural - u.uNatural.value) * k
      u.uFuzz.value += (st.fuzz - u.uFuzz.value) * k
    },
  }
  STATE.set(fx, st)
  return fx
}
export function setFeltMode(fx: StylizeEffect, m: FeltMode) {
  const st = STATE.get(fx)!
  st.patch = m === 'patch' ? 1 : 0
  st.natural = m === 'natural' ? 1 : 0
}
/** length of the fibres, 1 = normal */
export const setFeltFuzz = (fx: StylizeEffect, f: number) => void (STATE.get(fx)!.fuzz = f)
