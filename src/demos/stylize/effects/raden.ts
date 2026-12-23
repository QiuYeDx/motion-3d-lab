import * as THREE from 'three'
import type { StylizeEffect } from '../../../lib/stylize'
import { FX_COMMON, hexRgb } from './shared'

/*
 * 螺钿 — mother-of-pearl set into lacquer. The bright parts of the scene are laid with slivers of shell (Voronoi
 * shards, each with its own tilt and thickness), coloured by real two-beam interference, so moving the light runs
 * greens and pinks across them. Mid tones are dusted with gold powder, outlines are drawn in gold, and what is left is
 * polished lacquer. Modes only move uniforms, so they melt into each other.
 */

export const radenModes = [
  { id: 'shell', label: '螺钿', en: 'Mother-of-pearl' },
  { id: 'makie', label: '蒔绘', en: 'Gold maki-e' },
  { id: 'cinnabar', label: '朱漆', en: 'Red lacquer' },
] as const
export type RadenMode = (typeof radenModes)[number]['id']
export const radenMeta = { title: '螺钿漆器', en: 'Mother-of-pearl', background: '#07060a', theme: 'dark' as const }

const FRAG = /* glsl */ `
${FX_COMMON}
uniform vec3 uBase;
uniform float uShell;     // tone above which shell is laid
uniform float uGold;      // amount of gold powder
uniform float uCell;      // shard size, CSS px
uniform vec2 uTilt;       // direction the light comes from

/** interference colour of a nacre layer, th in nm */
vec3 film(float th, float cosT) {
  vec3 ph = TAU * 2.0 * 1.56 * th * cosT / vec3(640.0, 540.0, 455.0);
  return 0.5 + 0.5 * cos(ph);
}

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr;
  float grain = vnoise(cp * 0.9);

  // lacquer: deep, with a soft window reflection sliding over it
  vec2 uv = px / uRes;
  float band = exp(-pow((wipeCoord(px) - 0.62 - uTilt.x * 0.35) / 0.16, 2.0));
  vec4 n0 = nrmT(px);
  vec3 nv = n0.a > 0.5 ? normalize(n0.rgb * 2.0 - 1.0) : vec3(0.0, 0.0, 1.0);
  vec3 L = normalize(vec3(uTilt.x * 0.9 - 0.25, uTilt.y * 0.7 + 0.45, 0.85));
  float spec = pow(max(dot(nv, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 60.0) * step(0.5, n0.a);
  vec3 col = uBase * (0.72 + 0.5 * band + 0.10 * (fbm(cp * 0.01) - 0.5)) + vec3(0.9, 0.92, 1.0) * (0.022 * band + 0.10 * spec);

  // gold powder: dense where the scene is mid-bright, thinning into the lacquer
  vec3 c0 = toS(sceneT(px).rgb);
  float tone = n0.a > 0.5 ? luma(c0) : 0.0;
  vec2 gi = floor(cp / 1.5);
  float gh = hash12(gi);
  float cloud = smoothstep(0.52, 0.8, fbm(cp * 0.006 + 3.0)) * 0.10;
  float dens = (n0.a > 0.5 ? smoothstep(0.05, 0.62, tone) * 0.85 : cloud) * uGold;
  float twinkle = 0.5 + 0.5 * sin(hash12(gi + 7.7) * 40.0 + uTilt.x * 5.0 + uTilt.y * 4.0 + uTime * 0.4);
  vec3 gold = mix(vec3(0.62, 0.40, 0.13), vec3(1.0, 0.84, 0.48), 0.25 + 0.75 * twinkle * twinkle);
  col = mix(col, gold * (0.55 + 0.6 * tone), step(1.0 - dens, gh) * 0.92);

  // shell
  vec2 P = cp / uCell + (vec2(vnoise(cp * 0.05), vnoise(cp * 0.05 + 9.0)) - 0.5) * 0.4;
  vec4 V = voronoi(P);
  vec2 site = (V.xy - P) * uCell + cp;
  vec2 spx = site * uDpr;
  vec4 sn = nrmT(spx);
  vec3 sc = toS(sceneT(spx).rgb);
  float st = sn.a > 0.5 ? luma(sc) : 0.0;
  float h2 = hash12(vec2(V.w * 91.0, V.w * 17.0));
  bool here = (sn.a > 0.5) == (n0.a > 0.5);
  float lay = here && n0.a > 0.5 ? step(uShell, st + (V.w - 0.5) * 0.16) : 0.0;
  if (h2 < 0.035) lay = 0.0;                        // a sliver that fell out
  if (lay > 0.5) {
    float ang = V.w * TAU;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec3 tn = normalize(vec3(dir * 0.42 + (sn.rgb * 2.0 - 1.0).xy * 0.75, 1.0));
    float cosT = clamp(dot(tn, L), 0.0, 1.0);
    vec2 loc = cp - site;
    // neighbours come from the same shell: thickness drifts slowly across the sheet, a little from sliver to sliver
    float th = 228.0 + 120.0 * fbm(site * 0.0065 + 11.0) + 62.0 * (h2 - 0.5) + dot(loc, dir) * 2.4 + 22.0 * vnoise(cp * 0.2 + V.w * 50.0);
    vec3 nacre = film(th, 0.55 + 0.45 * cosT);
    nacre = mix(vec3(0.84, 0.90, 0.87), nacre, 0.40);
    // growth lines
    nacre *= 0.95 + 0.07 * sin(dot(loc, vec2(-dir.y, dir.x)) * 2.6 + vnoise(cp * 0.12) * 6.0);
    // keep a hint of the scene's own colour, so shapes stay apart
    vec3 hue = sc / max(max(sc.r, max(sc.g, sc.b)), 0.05);
    nacre *= mix(vec3(1.0), hue, 0.45);
    nacre *= 0.40 + 0.66 * smoothstep(0.15, 0.95, st);
    nacre += vec3(1.0) * pow(cosT, 22.0) * 0.30;
    float bd = V.z * uCell;
    float cut = smoothstep(0.35, 1.0, bd);
    nacre *= 0.80 + 0.20 * smoothstep(0.8, 2.6, bd);
    col = mix(col, nacre, cut);
  }

  // gold outlines, brushed a little unevenly
  vec2 e = outline(px, 1.15 * uDpr);
  float line = max(e.x, e.y * 0.75) * (0.72 + 0.5 * vnoise(cp * 0.13));
  float gl = 0.55 + 0.6 * vnoise(cp * 0.05 + uTilt * 1.5) + 0.25 * grain;
  col = mix(col, vec3(0.96, 0.74, 0.36) * gl, clamp(line, 0.0, 1.0) * 0.95);

  col *= 1.0 - 0.25 * smoothstep(0.45, 1.05, length((uv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  return clamp(col, 0.0, 1.0);
}`

type Look = { base: number[]; shell: number; gold: number }
const LOOKS: Record<RadenMode, Look> = {
  shell: { base: hexRgb('#0d0a10'), shell: 0.3, gold: 0.55 },
  makie: { base: hexRgb('#100b0a'), shell: 0.8, gold: 1.15 },
  cinnabar: { base: hexRgb('#7d150d'), shell: 0.36, gold: 0.7 },
}
type State = { to: Look; cell: number; tilt: THREE.Vector2; user: number; t: number }
const STATE = new WeakMap<StylizeEffect, State>()

export function createRadenEffect(): StylizeEffect {
  const l = LOOKS.shell
  const u = {
    uBase: { value: new THREE.Vector3(...l.base) },
    uShell: { value: l.shell },
    uGold: { value: l.gold },
    uCell: { value: 13 },
    uTilt: { value: new THREE.Vector2() },
  }
  const base = new THREE.Vector3()
  const st: State = { to: l, cell: 13, tilt: new THREE.Vector2(), user: 0, t: 0 }
  const fx: StylizeEffect = {
    frag: FRAG,
    normals: true,
    background: radenMeta.background,
    uniforms: u,
    update(dt) {
      const k = 1 - Math.exp(-dt * 4)
      u.uBase.value.lerp(base.set(st.to.base[0], st.to.base[1], st.to.base[2]), k)
      u.uShell.value += (st.to.shell - u.uShell.value) * k
      u.uGold.value += (st.to.gold - u.uGold.value) * k
      u.uCell.value += (st.cell - u.uCell.value) * k
      // the light wanders by itself; a visitor's pointer takes over while it moves
      st.t += dt
      st.user = Math.max(0, st.user - dt)
      const own = Math.min(1, st.user)
      const x = Math.sin(st.t * 0.5) * 0.6 * (1 - own) + st.tilt.x * own
      const y = Math.sin(st.t * 0.37 + 1) * 0.45 * (1 - own) + st.tilt.y * own
      u.uTilt.value.x += (x - u.uTilt.value.x) * (1 - Math.exp(-dt * 3))
      u.uTilt.value.y += (y - u.uTilt.value.y) * (1 - Math.exp(-dt * 3))
    },
  }
  STATE.set(fx, st)
  return fx
}
export const setRadenMode = (fx: StylizeEffect, m: RadenMode) => void (STATE.get(fx)!.to = LOOKS[m])
export const setRadenCell = (fx: StylizeEffect, px: number) => void (STATE.get(fx)!.cell = px)
/** where the light comes from, −1 … 1 on both axes */
export function setRadenLight(fx: StylizeEffect, x: number, y: number) {
  const s = STATE.get(fx)!
  s.tilt.set(x, y)
  s.user = 3
}
