import type { StylizeEffect } from '../../../lib/stylize'
import { FX_COMMON, hexRgb } from './shared'

/*
 * 拓片 — damp paper pressed onto a carved stone and dabbed with an ink pad. Whatever stands proud of the stone takes ink;
 * engraved lines stay paper-white; the ground between the figures, roughed with a chisel, takes ink only on its ridges.
 * Light neutral surfaces of the scene count as ground, everything else as raised. Ink arrives dab by dab (`uInk`).
 */

export const rubbingModes = [
  { id: 'wujin', label: '乌金拓', en: 'Wujin' },
  { id: 'chanyi', label: '蝉翼拓', en: 'Cicada wing' },
  { id: 'zhu', label: '朱拓', en: 'Vermilion' },
] as const
export type RubbingMode = (typeof rubbingModes)[number]['id']
export const rubbingMeta = { title: '拓片', en: 'Ink Rubbing', background: '#e9e2d2', theme: 'light' as const }

const LOOK: Record<RubbingMode, { ink: string; load: number }> = {
  wujin: { ink: '#15120f', load: 1 },
  chanyi: { ink: '#3b4245', load: 0.56 },
  zhu: { ink: '#a8261b', load: 0.9 },
}

const FRAG = /* glsl */ `
${FX_COMMON}
uniform vec3 uColor;
uniform float uLoad;   // how much ink the pad carries
uniform float uInk;    // 0 bare paper … 1 finished
uniform float uWear;   // 0 freshly carved … 1 weathered stele

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr;
  // xuan paper: long fibres, a few soft creases from being pressed in and peeled off
  float fib = vnoise(cp * vec2(0.9, 0.10)) * 0.5 + vnoise(cp * vec2(0.13, 1.1)) * 0.5;
  float soft = fbm(cp * 0.008);
  vec3 paper = mix(vec3(0.885, 0.850, 0.775), vec3(0.955, 0.930, 0.870), soft) * (0.965 + 0.06 * fib);
  vec2 wq = cp * 0.006 + (vec2(fbm(cp * 0.009), fbm(cp * 0.009 + 30.0)) - 0.5) * 1.2;
  vec4 W = voronoi(wq);
  float fold = 1.0 - smoothstep(0.0, 0.010, W.z);

  // hand-cut lines are never quite straight
  vec2 q = px + (vec2(vnoise(cp * 0.09), vnoise(cp * 0.09 + 40.0)) - 0.5) * 2.2 * uDpr;
  vec4 n = nrmT(q);
  vec3 c = toS(sceneT(q).rgb);
  float on = smoothstep(0.35, 0.65, n.a);

  float mx = max(c.r, max(c.g, c.b)), ch = mx - min(c.r, min(c.g, c.b));
  float ground = smoothstep(0.42, 0.56, mx) * (1.0 - smoothstep(0.16, 0.30, ch / max(mx, 0.05)));
  // chisel marks: short slanted ridges, row by row
  vec2 hp = mat2(0.94, 0.34, -0.34, 0.94) * cp;
  float row = floor(hp.x / 5.4);
  float ridge = abs(fract(hp.x / 5.4) - 0.5) * 2.0;
  float seg = vnoise(vec2(row * 7.3, hp.y * 0.055)) * 0.75 + vnoise(cp * 0.16) * 0.35;
  float chisel = smoothstep(0.30, 0.62, seg + 0.32 - ridge * 0.62);

  // raised stone: solid, a touch thinner where it turns away from the pad
  float solid = 0.97 - 0.10 * smoothstep(0.35, 0.9, luma(c));
  float ink = mix(solid, 0.16 + 0.50 * chisel, ground) * on;

  // engraved lines and the gap round every raised shape
  vec2 e = outline(q, (0.95 + 0.45 * vnoise(cp * 0.03)) * uDpr);
  ink *= 1.0 - clamp(max(e.x, e.y) * (0.92 + 0.2 * vnoise(cp * 0.4)), 0.0, 1.0) * 0.96;

  // stone: pits everywhere, and with age chips, scars and cracks
  float pit = vnoise(cp * 0.55) * 0.55 + vnoise(cp * 1.25 + 9.0) * 0.45;
  float pt = mix(0.835, 0.70, uWear);
  ink *= 1.0 - smoothstep(pt, pt + 0.07, pit) * 0.92;
  float chip = fbm(cp * 0.021 + 70.0) * 0.74 + vnoise(cp * 0.21) * 0.26;
  float ct = mix(0.92, 0.605, uWear);
  ink *= 1.0 - smoothstep(ct, ct + 0.035, chip) * 0.97;
  if (uWear > 0.02) {
    vec2 kq = cp * 0.0042 + (vec2(fbm(cp * 0.013 + 5.0), fbm(cp * 0.013 + 15.0)) - 0.5) * 0.62;
    vec4 K = voronoi(kq);
    float crack = 1.0 - smoothstep(0.35, 1.7 + 2.2 * vnoise(cp * 0.05), K.z / 0.0042);
    ink *= 1.0 - crack * smoothstep(0.15, 0.55, uWear) * step(0.38, K.w);
  }

  // the pad: overlapping round dabs, each with its own load, laid down one after another
  float cover = 0.0, tone = 0.0;
  vec2 dp = cp / 38.0, di = floor(dp);
  float sweep = px.x / uRes.x * 0.55 + (1.0 - px.y / uRes.y) * 0.15;
  for (int k = 0; k < 9; k++) {
    vec2 g = di + vec2(float(k % 3) - 1.0, float(k / 3) - 1.0);
    vec2 o = g + 0.5 + 0.55 * (vec2(hash12(g + 1.3), hash12(g + 8.1)) - 0.5);
    float h = hash12(g + 21.7);
    float when = sweep * 0.72 + h * 0.34;
    float born = smoothstep(when, when + 0.05, uInk * 1.02);
    float r = length(dp - o) * (1.0 + 0.10 * vnoise(cp * 0.12));
    float disc = (1.0 - smoothstep(0.62, 0.98, r)) * born;
    cover = max(cover, disc);
    tone = max(tone, disc * (0.80 + 0.34 * h) * (0.88 + 0.16 * smoothstep(0.2, 0.8, r)));
  }
  float weave = 0.90 + 0.16 * vnoise(cp * 0.85) + 0.08 * (fib - 0.5);
  float d = ink * smoothstep(0.0, 0.55, cover) * mix(1.0, tone, 0.85) * weave;
  d = clamp(d * mix(0.92, 1.10, uLoad), 0.0, 1.0);
  // thin ink lets the paper through; heavy ink closes up and shines a little
  d = mix(pow(d, 1.35) * 0.74, d, smoothstep(0.5, 0.95, uLoad));
  d *= 1.0 - fold * 0.30;
  vec3 col = mix(paper, uColor * (0.9 + 0.35 * fbm(cp * 0.05)), clamp(d, 0.0, 0.985));
  // stray ink from the pad's edge on the bare paper next to the stone
  col *= 1.0 - fold * 0.035;
  return clamp(col, 0.0, 1.0);
}`

type State = { color: [number, number, number]; load: number; wear: number }
const STATE = new WeakMap<StylizeEffect, State>()

export function createRubbingEffect(): StylizeEffect {
  const L = LOOK.wujin
  const st: State = { color: hexRgb(L.ink), load: L.load, wear: 0.4 }
  const u = { uColor: { value: [...st.color] }, uLoad: { value: st.load }, uInk: { value: 0 }, uWear: { value: st.wear } }
  const fx: StylizeEffect = {
    frag: FRAG,
    normals: true,
    background: rubbingMeta.background,
    uniforms: u,
    update(dt) {
      const k = 1 - Math.exp(-dt * 3.5)
      for (let i = 0; i < 3; i++) u.uColor.value[i] += (st.color[i] - u.uColor.value[i]) * k
      u.uLoad.value += (st.load - u.uLoad.value) * k
      u.uWear.value += (st.wear - u.uWear.value) * k
      u.uInk.value = Math.min(1.1, u.uInk.value + dt / 3.4)
    },
  }
  STATE.set(fx, st)
  return fx
}
export function setRubbingMode(fx: StylizeEffect, m: RubbingMode) {
  const st = STATE.get(fx)!
  st.color = hexRgb(LOOK[m].ink)
  st.load = LOOK[m].load
}
/** 0 freshly carved … 1 weathered */
export const setRubbingWear = (fx: StylizeEffect, w: number) => void (STATE.get(fx)!.wear = w)
/** take a new sheet and start dabbing again (`from` 1 = already finished) */
export const restartRubbing = (fx: StylizeEffect, from = 0) => void (fx.uniforms!.uInk.value = from)
