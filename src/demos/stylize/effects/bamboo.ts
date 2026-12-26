import type { StylizeEffect } from '../../../lib/stylize'
import { FX_COMMON } from './shared'

/*
 * 竹编 — a picture woven from two sets of bamboo strips. At every crossing only one question is asked: which strip is on
 * top? Dark strips run down, pale ones across, so tone is a matter of how often the dark one surfaces. The choice follows
 * an 8-shaft herringbone threshold instead of noise, which keeps the mat strong and gives it its zigzag ribs. The
 * third mode is the open six-sided basket weave: three directions, holes in between, tone in the width of the strips.
 */

export const bambooModes = [
  { id: 'twill', label: '素编', en: 'Twill' },
  { id: 'dyed', label: '彩篾', en: 'Dyed' },
  { id: 'hex', label: '六角眼', en: 'Kagome' },
] as const
export type BambooMode = (typeof bambooModes)[number]['id']
export const bambooMeta = { title: '竹编', en: 'Bamboo Weave', background: '#b5a479', theme: 'light' as const }

const FRAG = /* glsl */ `
${FX_COMMON}
uniform float uMode, uPrev, uSwap;   // 0 twill, 1 dyed, 2 kagome
uniform float uPitch;                // css px per strip
uniform vec2 uGlint;                 // where the light comes from, −1 … 1

vec3 mean(vec2 cp, float r) {
  vec2 c = cp * uDpr;
  r *= uDpr;
  vec3 s = sceneT(c).rgb * 2.0 + sceneT(c + vec2(r, r)).rgb + sceneT(c + vec2(-r, r)).rgb + sceneT(c + vec2(r, -r)).rgb + sceneT(c + vec2(-r, -r)).rgb;
  return toS(s / 6.0);
}
float tone(vec3 c) { return smoothstep(0.10, 0.94, luma(c)); }

/** the split surface of a strip: long fibres, a pale waxy skin, here and there a node */
vec3 strip(vec3 base, float along, float across, float id, float P) {
  float f = vnoise(vec2(along * 0.018, across * 9.0 + id * 17.0)) * 0.6 + vnoise(vec2(along * 0.06, across * 26.0 + id * 31.0)) * 0.4;
  vec3 c = base * (0.86 + 0.26 * f);
  c *= 0.94 + 0.12 * hash12(vec2(id, 3.7));
  // nodes sit a hand apart, at a different height on every strip
  float L = 460.0, u = mod(along + hash12(vec2(id, 9.1)) * L, L);
  float nd = exp(-pow((u - 30.0) / (P * 0.16), 2.0));
  c *= 1.0 - 0.26 * nd;
  c += 0.10 * exp(-pow((u - 30.0 - P * 0.28) / (P * 0.13), 2.0));
  return c;
}
/** one cell of the weave: colour of whichever strip is on top, shaped and shaded */
vec3 woven(vec2 cp, float P, float dyed) {
  vec2 g = floor(cp / P), q = fract(cp / P) - 0.5;
  // herringbone order: the eight shafts step up and down again every dozen strips. Even the lightest spot keeps one
  // dark crossing in eight and the darkest one pale one, or the mat would fall apart
  #define TOP(G) step(clamp(tone(mean((G + 0.5) * P, P * 0.3)), 0.14, 0.86), (mod((G).y + abs(mod((G).x, 24.0) - 12.0), 8.0) + 0.5) / 8.0)
  vec3 pic = mean((g + 0.5) * P, P * 0.3);
  float top = TOP(g);                    // 1: the upright, dark strip is on top
  vec2 e = top > 0.5 ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  float same0 = TOP(g - e), same1 = TOP(g + e);
  // does this strip carry on over the next crossing, or dive under it?
  float dive0 = abs(same0 - top), dive1 = abs(same1 - top);
  float al = top > 0.5 ? q.y : q.x, ac = top > 0.5 ? q.x : q.y;
  float along = top > 0.5 ? cp.y : cp.x;
  float id = top > 0.5 ? g.x + 0.5 : g.y + 700.5;
  vec3 pale = vec3(0.945, 0.825, 0.560), dark = vec3(0.235, 0.110, 0.058);
  // smoked strips only where the picture is dark; elsewhere the upright ones are merely honey-coloured, so the
  // binding points read as texture and not as part of the drawing
  float tn = tone(pic);
  vec3 honey = mix(vec3(0.560, 0.365, 0.170), vec3(0.800, 0.620, 0.350), smoothstep(0.45, 0.85, tn));
  float k = smoothstep(0.24, 0.40, tn);
  dark = mix(dark, honey, k);
  if (dyed > 0.5) {
    // warp dyed strip by strip to a few vat colours, close to what the picture wants there
    float mx = max(pic.r, max(pic.g, pic.b)), mn = min(pic.r, min(pic.g, pic.b)), s = (mx - mn) / (mx + 0.001);
    vec3 hue = (pic - mn) / (mx - mn + 0.001);
    hue = floor(hue * 3.0 + 0.5) / 3.0;
    dark = mix(dark, (0.10 + 0.62 * hue) * (0.55 + 0.5 * mx), smoothstep(0.34, 0.52, s));
  }
  vec3 c = strip(top > 0.5 ? dark : pale, along, ac, id, P);
  // cross-section: nearly flat, rounded shoulders; ends bend down where the strip goes under
  float w = 0.465;
  float edge = smoothstep(w, w - 0.10, abs(ac));
  float round_ = sqrt(max(0.0, 1.0 - pow(abs(ac) / 0.52, 4.0)));
  float bend0 = dive0 * smoothstep(-0.16, -0.5, al), bend1 = dive1 * smoothstep(0.16, 0.5, al);
  float down = max(bend0, bend1);
  float sl = (bend1 - bend0) * 0.85;             // slope along the strip
  float sc = sign(ac) * pow(abs(ac) / 0.5, 3.0) * 0.9;
  vec3 n = normalize(top > 0.5 ? vec3(sc, sl, 1.0) : vec3(sl, sc, 1.0));
  vec3 L = normalize(vec3(-0.42 + uGlint.x * 0.35, 0.62 + uGlint.y * 0.25, 0.75));
  float dif = 0.52 + 0.62 * max(0.0, dot(n, L));
  // fibres make the shine a streak lying across the strip
  vec3 T = top > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float th = dot(normalize(T - n * dot(T, n)), H);
  float shine = pow(max(0.0, 1.0 - th * th), 34.0) * round_;
  float sheen = 0.5 + 0.5 * vnoise(vec2(along * 0.02, id * 3.0));
  c = c * dif * (0.70 + 0.30 * round_) * (1.0 - 0.52 * down * down);
  c += vec3(1.0, 0.93, 0.78) * shine * sheen * (top > 0.5 ? 0.115 : 0.085) * (1.0 - down);
  // the gap at the shoulder shows what lies below
  vec3 gap = vec3(0.105, 0.060, 0.034);
  // shadow the neighbouring strip drops on this one
  c = mix(gap, c, edge);
  return c;
}

/** six-sided open weave: three sets of strips at 60°, each over one neighbour and under the other */
vec3 kagome(vec2 cp, float P0, float aa) {
  float P = P0 * 3.1;                              // distance between parallel strips
  vec3 col = vec3(0.0);
  float bestZ = -1.0;
  // a dark cloth behind, taking a breath of the picture
  vec3 pc = mean(cp, 3.0);
  vec3 cloth = mix(vec3(0.145, 0.066, 0.052), vec3(0.62, 0.19, 0.12), 0.18 + 0.30 * tone(pc));
  cloth *= 0.90 + 0.10 * sin(cp.x * 2.2) * sin(cp.y * 2.2);
  col = cloth;
  float shade = 1.0;
  vec3 hit = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float a = float(k) * 1.0471976 + 0.5235988;
    vec2 d = vec2(cos(a), sin(a)), nrm = vec2(-d.y, d.x);
    float u = dot(cp, d), v = dot(cp, nrm) / P + 0.25;
    float i = floor(v), f = v - i - 0.5;           // across the strip, in pitches
    vec2 mid = d * u + nrm * (i + 0.25) * P;       // centre line of the strip here
    vec3 pic = mean(mid, P * 0.16);
    float t = tone(pic);
    // light places get broad pale strips, dark ones thin dark strips
    float hw = mix(0.115, 0.255, t);
    float m = 1.0 - smoothstep(hw - aa / P, hw + aa / P, abs(f));
    // over and under: a wave along the strip, a third of a turn apart for each direction
    float z = 0.5 + 0.5 * cos(6.2831853 * (u / (P * 1.1547) + float(k) / 3.0 + i * 0.5));
    // contact shadow just outside a strip that rides high
    shade *= 1.0 - 0.55 * z * (1.0 - smoothstep(hw, hw + 0.13, abs(f - 0.035))) * (1.0 - m);
    if (m > 0.01 && z > bestZ) {
      vec3 base = mix(vec3(0.30, 0.150, 0.080), vec3(0.955, 0.820, 0.545), smoothstep(0.12, 0.66, t));
      base = mix(base, pic * 1.05, 0.30 * smoothstep(0.12, 0.4, max(pic.r, max(pic.g, pic.b)) - min(pic.r, min(pic.g, pic.b))));
      vec3 c = strip(base, u, f / hw * 0.5, i + float(k) * 211.0, P0 * 1.5);
      float r = f / hw;
      vec2 n2 = nrm * pow(abs(r), 3.0) * sign(r) * 0.9;
      vec3 n = normalize(vec3(n2, 1.0));
      vec3 L = normalize(vec3(-0.42 + uGlint.x * 0.35, 0.62 + uGlint.y * 0.25, 0.75));
      c *= (0.50 + 0.64 * max(0.0, dot(n, L))) * mix(0.60, 1.05, z);
      float th = dot(d, normalize(L + vec3(0.0, 0.0, 1.0)).xy);
      c += vec3(1.0, 0.93, 0.78) * pow(max(0.0, 1.0 - th * th), 30.0) * 0.10 * z * (1.0 - r * r);
      hit = mix(bestZ < 0.0 ? cloth * shade : hit, c, m);
      bestZ = z;
    }
  }
  return bestZ < 0.0 ? cloth * shade : hit;
}

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr;
  float P = uPitch;
  float aa = 0.8 / uDpr;
  // a new weave comes in along the diagonal, the way a mat is started from one corner
  float at = (cp.x * 0.7 + cp.y * 0.5) / (uRes.x * 0.7 + uRes.y * 0.5) * uDpr;
  at = (floor(at * 46.0) + hash12(floor(cp / P)) * 1.4) / 46.0;
  float mode = uSwap > at ? uMode : uPrev;
  vec3 col = mode > 1.5 ? kagome(cp, P, aa) : woven(cp, P, mode);
  float edge = exp(-pow((uSwap - at) * 34.0, 2.0)) * step(uSwap, 1.15);
  col = mix(col, vec3(0.98, 0.87, 0.62), edge * 0.5);
  return clamp(col, 0.0, 1.0);
}`

const STATE = new WeakMap<StylizeEffect, { pitch: number; x: number; y: number }>()

export function createBambooEffect(): StylizeEffect {
  const u = { uMode: { value: 0 }, uPrev: { value: 0 }, uSwap: { value: 2 }, uPitch: { value: 6 }, uGlint: { value: [0, 0] as [number, number] } }
  const st = { pitch: 6, x: 0, y: 0 }
  const fx: StylizeEffect = {
    frag: FRAG,
    background: bambooMeta.background,
    uniforms: u,
    update(dt) {
      u.uSwap.value = Math.min(2, u.uSwap.value + dt / 1.1)
      u.uPitch.value = st.pitch
      const k = 1 - Math.exp(-dt * 5)
      const g = u.uGlint.value
      g[0] += (st.x - g[0]) * k
      g[1] += (st.y - g[1]) * k
    },
  }
  STATE.set(fx, st)
  return fx
}
export function setBambooMode(fx: StylizeEffect, m: BambooMode) {
  const i = bambooModes.findIndex((x) => x.id === m)
  const u = fx.uniforms!
  if (u.uMode.value === i) return
  u.uPrev.value = u.uMode.value
  u.uMode.value = i
  u.uSwap.value = 0
}
/** css px per strip */
export const setBambooPitch = (fx: StylizeEffect, p: number) => void (STATE.get(fx)!.pitch = p)
/** moves the light, −1 … 1 */
export const setBambooLight = (fx: StylizeEffect, x: number, y: number) => void Object.assign(STATE.get(fx)!, { x, y })
