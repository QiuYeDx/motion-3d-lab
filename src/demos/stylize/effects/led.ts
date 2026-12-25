import type { StylizeEffect } from '../../../lib/stylize'
import { FX_COMMON } from './shared'

/*
 * LED 大屏 — a wall of lamps seen from too close. The picture is averaged per cell; each cell is then built from what
 * the panel really has: red, green and blue emitters in a black housing, one amber diode, or a painted disc that is
 * either turned to its bright side or not. Modules of 16 cells differ a little and meet in a visible seam.
 */

export const ledModes = [
  { id: 'full', label: '全彩屏', en: 'Full colour' },
  { id: 'amber', label: '琥珀字幕', en: 'Amber' },
  { id: 'flip', label: '翻牌点阵', en: 'Flip-dot' },
] as const
export type LedMode = (typeof ledModes)[number]['id']
export const ledMeta = { title: 'LED 大屏', en: 'LED Wall', background: '#06152c', theme: 'dark' as const }

const FRAG = /* glsl */ `
${FX_COMMON}
uniform float uMode, uPrev, uSwap;   // 0 full, 1 amber, 2 flip
uniform float uPitch;                // css px between lamps

/** mean colour of a cell */
vec3 cellAt(vec2 g, float P) {
  vec2 c = (g + 0.5) * P * uDpr;
  float r = P * 0.27 * uDpr;
  vec3 s = sceneT(c).rgb * 2.0 + sceneT(c + vec2(r, r)).rgb + sceneT(c + vec2(-r, r)).rgb + sceneT(c + vec2(r, -r)).rgb + sceneT(c + vec2(-r, -r)).rgb;
  return toS(s / 6.0);
}
float bayer(vec2 p) {
  vec2 q = mod(p, 4.0);
  float a = mod(q.x, 2.0), b = mod(q.y, 2.0), c = floor(q.x * 0.5), d = floor(q.y * 0.5);
  float f = mod(2.0 * a + 3.0 * b, 4.0), e = mod(2.0 * c + 3.0 * d, 4.0);
  return (4.0 * f + e + 0.5) / 16.0;
}
float lens(vec2 q, vec2 half_, float s) { vec2 d = abs(q) - half_ + 0.07; return 1.0 - smoothstep(-s, s, length(max(d, 0.0)) - 0.07); }

vec3 full(vec2 cp, vec2 g, vec2 q, float P, float aa) {
  vec3 c = cellAt(g, P);
  // screens are driven hard: lift, saturate, and let each module drift a little
  float l = luma(c);
  c = clamp(mix(vec3(l), c, 1.28), 0.0, 1.0);
  c = pow(c, vec3(1.18)) * 1.2;
  vec2 m = floor(g / 16.0);
  c *= 0.955 + 0.09 * hash12(m + 3.0);
  c *= 0.95 + 0.10 * hash12(g + 0.7);
  float dead = step(0.9993, hash12(g + 51.0));
  c *= 1.0 - dead;
  // housing with a louvre over every row
  vec3 col = vec3(0.022, 0.023, 0.027) + 0.020 * smoothstep(0.34, 0.47, q.y);
  col *= 0.85 + 0.3 * hash12(floor(cp));
  float big = smoothstep(6.0, 8.5, P);
  // three emitters side by side, or one round package when they are too small to tell apart
  vec3 bars = vec3(lens(q - vec2(-0.27, -0.03), vec2(0.115, 0.33), aa), lens(q - vec2(0.0, -0.03), vec2(0.115, 0.33), aa), lens(q - vec2(0.27, -0.03), vec2(0.115, 0.33), aa));
  float disc = 1.0 - smoothstep(0.36 - aa, 0.36 + aa, length(q));
  vec3 lamp = mix(vec3(disc) * c * 1.12, bars * c * vec3(2.35, 2.05, 2.5), big);
  // hot centres, and light spilling over the black
  lamp += bars * big * pow(c, vec3(3.0)) * 0.30;
  vec3 spill = c * (0.17 + 0.20 * exp(-dot(q, q) * 5.0));
  col += lamp + spill * (0.65 + 0.35 * big);
  vec2 seam = abs(fract(g / 16.0 + q / 16.0 + 0.5 / 16.0) - 0.5) * 16.0;
  col *= 1.0 - 0.55 * smoothstep(7.90, 7.985, max(seam.x, seam.y));
  return col;
}
vec3 amber(vec2 cp, vec2 g, vec2 q, float P, float aa) {
  vec3 c = cellAt(g, P);
  float l = luma(c);
  l = smoothstep(0.24, 0.92, max(l, 0.86 * max(c.r, max(c.g, c.b)) - 0.08));
  float lv = floor(l * 3.0 + bayer(g)) / 3.0;
  float r = length(q);
  float disc = 1.0 - smoothstep(0.37 - aa, 0.37 + aa, r);
  vec3 off = vec3(0.105, 0.062, 0.030) * (0.65 + 0.7 * smoothstep(0.3, 0.0, length(q - vec2(-0.12, 0.13))));
  vec3 on = mix(vec3(1.0, 0.45, 0.05), vec3(1.0, 0.80, 0.36), exp(-r * r * 14.0));
  vec3 col = vec3(0.020, 0.017, 0.015);
  col = mix(col, off, disc);
  col = mix(col, on, disc * lv);
  col += vec3(1.0, 0.42, 0.06) * lv * 0.17 * exp(-r * r * 3.0);
  return col;
}
vec3 flip(vec2 cp, vec2 g, vec2 q, float P, float aa) {
  // discs are only re-read a few times a second, each on its own beat
  vec3 c = cellAt(g, P);
  float l = max(luma(c), 0.80 * max(c.r, max(c.g, c.b)));
  float want = step(bayer(g) * 0.52 + 0.33, l);
  // a slanted sweep runs over the board and shows every disc edge-on for a moment
  float sweep = fract((g.x * 0.62 - g.y * 0.22) * P / 900.0 - uTime * 0.13 + 0.02 * hash12(g));
  float turn = smoothstep(0.0, 0.030, sweep) * (1.0 - smoothstep(0.030, 0.060, sweep));
  float half_ = max(0.10, abs(cos(turn * PI * 0.5)));
  vec2 ax = normalize(vec2(1.0, 1.0));
  vec2 e = vec2(dot(q, ax), dot(q, vec2(-ax.y, ax.x)) / half_);
  float r = length(e);
  float disc = 1.0 - smoothstep(0.43 - aa, 0.43 + aa, r);
  float notch = 1.0 - smoothstep(0.075, 0.075 + aa, length(q - vec2(0.33, -0.33)));
  float light = 0.86 + 0.24 * dot(q, vec2(-0.7, 0.9)) + 0.05 * (hash12(g) - 0.5);
  vec3 face = mix(vec3(0.075, 0.078, 0.082), vec3(0.95, 0.86, 0.14), want) * light * mix(0.62, 1.0, half_);
  vec3 col = vec3(0.030, 0.031, 0.034) * (0.8 + 0.4 * smoothstep(0.2, 0.5, max(abs(q.x), abs(q.y))));
  // a sliver of shadow below each disc
  col *= 1.0 - 0.6 * (1.0 - smoothstep(0.36, 0.5, length(q - vec2(0.035, -0.06))));
  col = mix(col, face, disc);
  col = mix(col, vec3(0.13), notch * 0.9);
  return col;
}
vec3 look(float mode, vec2 cp, vec2 g, vec2 q, float P, float aa) {
  if (mode < 0.5) return full(cp, g, q, P, aa);
  if (mode < 1.5) return amber(cp, g, q, P, aa);
  return flip(cp, g, q, P, aa);
}

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr;
  float P = uPitch;
  vec2 g = floor(cp / P), q = fract(cp / P) - 0.5;
  float aa = 0.75 / (P * uDpr);
  // modes change module by module, like panels coming up one after another
  vec2 m = floor(g / 16.0);
  float at = hash12(m + 9.0) * 0.55 + 0.35 * px.x / uRes.x;
  float mode = uSwap > at ? uMode : uPrev;
  vec3 col = look(mode, cp, g, q, P, aa);
  float flash = exp(-pow((uSwap - at) * 16.0, 2.0)) * step(uSwap, 1.2);
  col = mix(col, vec3(0.02), flash * 0.85);
  // refresh: a faint band rolling down
  if (mode < 1.5) {
    float y = fract(px.y / uRes.y + uTime * 0.11);
    col *= 1.0 - 0.07 * exp(-pow((y - 0.5) * 9.0, 2.0));
  }
  return clamp(col, 0.0, 1.0);
}`

const TARGET = new WeakMap<StylizeEffect, { pitch: number }>()

export function createLedEffect(): StylizeEffect {
  const u = { uMode: { value: 0 }, uPrev: { value: 0 }, uSwap: { value: 2 }, uPitch: { value: 9 } }
  const st = { pitch: 9 }
  const fx: StylizeEffect = {
    frag: FRAG,
    background: ledMeta.background,
    uniforms: u,
    update(dt) {
      u.uSwap.value = Math.min(2, u.uSwap.value + dt / 0.9)
      u.uPitch.value = st.pitch
    },
  }
  TARGET.set(fx, st)
  return fx
}
export function setLedMode(fx: StylizeEffect, m: LedMode) {
  const i = ledModes.findIndex((x) => x.id === m)
  const u = fx.uniforms!
  if (u.uMode.value === i) return
  u.uPrev.value = u.uMode.value
  u.uMode.value = i
  u.uSwap.value = 0
}
/** css px from one lamp to the next */
export const setLedPitch = (fx: StylizeEffect, p: number) => void (TARGET.get(fx)!.pitch = p)
