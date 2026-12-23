import * as THREE from 'three'
import type { StylizeEffect } from '../../../lib/stylize'
import { FX_COMMON } from './shared'

/*
 * 刮画 — a black wax coat over a bright underlayer. Tone is the density and width of scratches: a jittered grid of short
 * strokes, each laid across the form (along the tangent of the surface it sits on), plus a scratched contour.
 * `tMask` is a second, hand-made layer of scratches (see `ScratchArt.tsx`).
 */

export const scratchModes = [
  { id: 'rainbow', label: '彩虹纸', en: 'Rainbow' },
  { id: 'gold', label: '金箔', en: 'Gold foil' },
  { id: 'white', label: '白刮板', en: 'Scratchboard' },
] as const
export type ScratchMode = (typeof scratchModes)[number]['id']
export const scratchMeta = { title: '刮画', en: 'Scratch Art', background: '#0c0b0f', theme: 'dark' as const }

const FRAG = /* glsl */ `
${FX_COMMON}
uniform float uFrom, uTo, uSwap;
uniform sampler2D tMask;
uniform vec2 uGlint;     // where the light sits, for the foil

vec3 ramp(float t) {
  t = fract(t) * 6.0;
  vec3 a = vec3(1.00, 0.27, 0.42), b = vec3(1.00, 0.58, 0.16), c = vec3(1.00, 0.89, 0.27), d = vec3(0.28, 0.87, 0.52), e = vec3(0.21, 0.68, 1.00), f = vec3(0.72, 0.42, 1.00);
  vec3 x = t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : t < 4.0 ? mix(d, e, t - 3.0) : t < 5.0 ? mix(e, f, t - 4.0) : mix(f, a, t - 5.0);
  return x;
}
vec3 under(float id, vec2 cp, vec2 uv) {
  if (id < 0.5) return ramp(uv.x * 1.25 - uv.y * 0.55 + 0.16 * fbm(cp * 0.004) + 0.12);
  if (id < 1.5) {
    float s = fbm(cp * vec2(0.012, 0.03));
    float g = 0.5 + 0.5 * sin((uv.x - uGlint.x * 0.5) * 7.0 + (uv.y - uGlint.y * 0.5) * 4.0 + s * 5.0);
    return mix(vec3(0.68, 0.43, 0.13), vec3(1.0, 0.90, 0.58), g * 0.85 + 0.15 * vnoise(cp * 0.8));
  }
  return vec3(0.955, 0.945, 0.92);
}

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr, uv = px / uRes;
  // the wax: brushed on, faintly streaky, with a dull sheen
  float br = vnoise(cp * vec2(0.02, 0.55)) * 0.6 + vnoise(cp * vec2(0.5, 0.03)) * 0.4;
  vec3 wax = vec3(0.052, 0.048, 0.062) * (0.75 + 0.55 * br) + vec3(0.030, 0.028, 0.036) * smoothstep(0.55, 0.9, fbm(cp * 0.006));

  const float CELL = 6.4;
  vec2 gp = cp / CELL, gi = floor(gp);
  float cut = 0.0, burr = 0.0;
  for (int k = 0; k < 25; k++) {
    vec2 g = gi + vec2(float(k % 5) - 2.0, float(k / 5) - 2.0);
    vec2 h = vec2(hash12(g + 3.1), hash12(g + 17.9));
    vec2 o = (g + 0.15 + 0.7 * h) * CELL;
    vec4 n = nrmT(o * uDpr);
    vec3 s = toS(sceneT(o * uDpr).rgb);
    float t = max(luma(s), 0.82 * max(s.r, max(s.g, s.b)));
    float r = hash12(g + 41.3);
    if (n.a < 0.5) continue;
    t = smoothstep(0.07, 0.86, t);
    if (r > t * 1.22) continue;
    vec3 v = n.rgb * 2.0 - 1.0;
    // across the form; flat faces fall back to one slant
    vec2 d = length(v.xy) > 0.16 ? normalize(vec2(-v.y, v.x)) : normalize(vec2(0.82, 0.57));
    float a = (h.x - 0.5) * 0.36;
    d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
    vec2 q = cp - o;
    float along = dot(q, d), len = 7.0 + 6.0 * h.y;
    float side = dot(q, vec2(-d.y, d.x)) + 0.05 * along * (h.y - 0.5) * along * 0.2;
    float w = (0.42 + 1.0 * t * t) * (1.0 - smoothstep(0.35, 1.0, abs(along) / len));
    w *= 0.75 + 0.5 * vnoise(cp * 0.9 + g);
    cut = max(cut, 1.0 - smoothstep(w - 0.35, w + 0.45, abs(side)));
    burr = max(burr, (1.0 - smoothstep(0.0, 0.9, abs(abs(side) - w - 0.8))) * step(abs(along), len * 0.7));
  }
  // the pixel's own tone: strokes stop short of black areas, and anything brighter than white is scraped clean
  vec3 own = sceneT(px).rgb;
  float tone = max(own.r, max(own.g, own.b));
  float here = nrmT(px).a;
  cut *= mix(1.0, smoothstep(0.004, 0.02, tone), here);
  cut = max(cut, smoothstep(1.35, 1.6, tone) * here * (0.86 + 0.14 * step(0.25, vnoise(cp * 0.9))));
  // contours: one confident scratch, lifted here and there
  vec2 q = px + (vec2(vnoise(cp * 0.06), vnoise(cp * 0.06 + 50.0)) - 0.5) * 2.4 * uDpr;
  vec2 e = outline(q, 0.95 * uDpr);
  float ln = max(e.x, e.y * 0.8) * smoothstep(0.16, 0.4, vnoise(cp * 0.045 + 12.0));
  cut = max(cut, clamp(ln, 0.0, 1.0));

  // hand scratches; wax creeps back grain by grain as the mask fades
  float m = textureLod(tMask, uv, 0.0).r;
  float gr = vnoise(cp * 0.55) * 0.65 + hash12(floor(cp * 1.3)) * 0.35;
  float hand = smoothstep(0.10 + gr * 0.55, 0.26 + gr * 0.55, m);
  cut = max(cut, hand);
  burr = max(burr, smoothstep(0.04, 0.2, m) * (1.0 - hand) * 0.8);

  float idx = smoothstep(uSwap - 0.10, uSwap + 0.02, 1.0 - fbm(cp * 0.01) * 0.35 - uv.x * 0.65);
  vec3 paint = mix(under(uFrom, cp, uv), under(uTo, cp, uv), uSwap > 1.0 ? 1.0 : 1.0 - idx);
  paint *= 0.93 + 0.09 * vnoise(cp * 0.7);
  vec3 col = wax + burr * vec3(0.040, 0.038, 0.046);
  col = mix(col, paint, clamp(cut, 0.0, 1.0));
  return clamp(col, 0.0, 1.0);
}`

const none = () => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  t.needsUpdate = true
  return t
}

export function createScratchEffect(): StylizeEffect {
  const u = { uFrom: { value: 0 }, uTo: { value: 0 }, uSwap: { value: 1.2 }, tMask: { value: none() as THREE.Texture }, uGlint: { value: new THREE.Vector2() } }
  return {
    frag: FRAG,
    normals: true,
    background: scratchMeta.background,
    uniforms: u,
    update(dt) {
      u.uSwap.value = Math.min(1.2, u.uSwap.value + dt / 0.9)
    },
  }
}
export function setScratchMode(fx: StylizeEffect, m: ScratchMode) {
  const i = scratchModes.findIndex((x) => x.id === m)
  const u = fx.uniforms!
  if (u.uTo.value === i) return
  u.uFrom.value = u.uTo.value
  u.uTo.value = i
  u.uSwap.value = 0
}
