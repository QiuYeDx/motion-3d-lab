import * as THREE from 'three'
import type { StylizeEffect } from '../../../lib/stylize'
import { FX_COMMON, hexRgb } from './shared'

/*
 * 敦煌壁画 — mineral pigment on a mud wall. Colours are gathered into the few pigments a cave painter had, laid in flat
 * steps from light to dark (叠晕), and drawn round with an even iron-red line. `uAge` then does what a thousand years
 * do: fading, cracks, and flakes that fall off and show the straw and clay underneath.
 */

export const dunhuangModes = [
  { id: 'tang', label: '盛唐', en: 'High Tang' },
  { id: 'wei', label: '北魏', en: 'Northern Wei' },
  { id: 'line', label: '白描', en: 'Line drawing' },
] as const
export type DunhuangMode = (typeof dunhuangModes)[number]['id']
export const dunhuangMeta = { title: '敦煌壁画', en: 'Dunhuang Mural', background: '#d9c09a', theme: 'light' as const }

// one pigment per hue family: red, orange, yellow, lime, green, green, cyan, azure, blue, violet, magenta, rose, light, dark
const PIGMENTS: Record<'tang' | 'wei', string[]> = {
  tang: ['#b5432c', '#c9793a', '#d9a94c', '#8fa65a', '#4f9a78', '#3f9080', '#3f8f94', '#3a7ba0', '#2f659a', '#6a5a86', '#9a4a55', '#b8564a', '#efe3cb', '#43302a'],
  wei: ['#8f3a28', '#a35a34', '#b98a4a', '#7c8a5c', '#5d8f82', '#4a8a86', '#3f7f92', '#2f6a90', '#27537f', '#4d4a66', '#6d3b3b', '#8a4438', '#e2d3b6', '#2c221f'],
}

const FRAG = /* glsl */ `
${FX_COMMON}
uniform sampler2D tPig;    // 14×2: pigments, row = palette
uniform float uFrom;
uniform float uTo;
uniform float uSwap;       // 0..1 dissolve between palettes
uniform float uPaint;      // 1 painted … 0 only the drawing
uniform float uAge;        // 0 the day it was finished … 1 a thousand years later

float loss(vec2 cp) {
  float big = fbm(cp * 0.011 + 5.0);
  float small = fbm(cp * 0.06 + 31.0);
  return big * 0.72 + small * 0.28;
}

vec3 stylize(vec2 px) {
  vec2 cp = px / uDpr;

  // the wall: clay with chopped straw
  float w1 = fbm(cp * 0.012), w2 = vnoise(cp * 0.7);
  vec3 wall = mix(vec3(0.80, 0.68, 0.51), vec3(0.89, 0.79, 0.63), w1) * (0.95 + 0.08 * w2);
  vec2 si = floor(cp / 13.0);
  float sa = hash12(si) * PI;
  vec2 sq = (fract(cp / 13.0) - 0.5 - 0.25 * (vec2(hash12(si + 3.0), hash12(si + 8.0)) - 0.5)) * 13.0;
  float straw = 1.0 - smoothstep(0.35, 0.95, abs(dot(sq, vec2(-sin(sa), cos(sa)))));
  straw *= 1.0 - smoothstep(3.0, 5.0, abs(dot(sq, vec2(cos(sa), sin(sa)))));
  vec3 clay = wall * vec3(0.84, 0.77, 0.69) * (0.92 + 0.16 * vnoise(cp * 0.35));
  clay = mix(clay, vec3(0.86, 0.74, 0.50), straw * step(hash12(si + 5.0), 0.5) * 0.6);

  // a slightly unsteady hand
  vec2 q = px + (vec2(vnoise(cp * 0.07), vnoise(cp * 0.07 + 40.0)) - 0.5) * 2.4 * uDpr;
  vec4 n = nrmT(q);
  vec3 c = toS(sceneT(q).rgb);
  // the limewash under the paint is a little lighter than bare clay
  vec3 col = mix(wall, vec3(0.93, 0.86, 0.73), 0.35);
  float body = 0.0;
  if (n.a > 0.5) {
    int fam = int(familyOf(c));
    float row = vnoise(cp * 0.03) * 0.8 + 0.2 * hash12(floor(cp / 2.0)) < uSwap ? uTo : uFrom;
    vec3 pig = texelFetch(tPig, ivec2(fam, int(row)), 0).rgb;
    float v = max(c.r, max(c.g, c.b));
    // 叠晕: three flat steps with a hair of lead white along each step
    float s = clamp(v * 1.12, 0.0, 0.999) * 3.0 + (vnoise(cp * 0.05) - 0.5) * 0.18;
    float k = clamp(floor(s), 0.0, 2.0);
    vec3 dark = pig * vec3(0.60, 0.56, 0.58), light = mix(pig, vec3(0.96, 0.90, 0.78), fam > 11 ? 0.25 : 0.46);
    vec3 paint = k < 0.5 ? dark : (k < 1.5 ? pig : light);
    float rim = 1.0 - smoothstep(0.0, 0.05, abs(fract(s) - 0.02));
    paint = mix(paint, light, rim * 0.35 * step(0.5, k));
    // ground mineral: coarse grains that catch the light, brushed on unevenly
    float gr = hash12(floor(cp * 1.4));
    paint *= 0.93 + 0.12 * gr + 0.10 * (fbm(cp * vec2(0.03, 0.10)) - 0.5);
    body = 0.96;
    col = mix(col, paint, body * uPaint);
  } else {
    // scattered blossoms on the empty ground, as on every ceiling and robe in the caves
    vec2 fi = floor(cp / 118.0);
    float h = hash12(fi + 0.5);
    vec2 fo = 0.5 + 0.44 * (vec2(hash12(fi + 11.0), hash12(fi + 23.0)) - 0.5);
    vec2 fq = (fract(cp / 118.0) - fo) * 118.0;
    float fa = atan(fq.y, fq.x) + h * 6.0, fr = length(fq);
    float petal = fr - 9.0 * (0.62 + 0.38 * abs(cos(fa * 2.0)));
    if (h < 0.42) {
      vec3 pc = texelFetch(tPig, ivec2(h < 0.15 ? 0 : (h < 0.29 ? 5 : 8), int(uTo)), 0).rgb;
      col = mix(col, mix(pc, vec3(0.95, 0.88, 0.75), smoothstep(8.0, 2.0, fr) * 0.6), (1.0 - smoothstep(-0.6, 0.6, petal)) * 0.85 * uPaint);
      col = mix(col, vec3(0.42, 0.17, 0.11), (1.0 - smoothstep(0.4, 1.1, abs(petal))) * 0.75);
    }
  }

  // iron-wire line, one weight, pressed harder here and there
  vec2 e = outline(q, (1.05 + 0.5 * vnoise(cp * 0.02)) * uDpr);
  float ln = max(e.x, e.y * 0.85) * (0.78 + 0.3 * vnoise(cp * 0.3));
  col = mix(col, mix(vec3(0.36, 0.13, 0.08), vec3(0.20, 0.12, 0.10), 1.0 - uPaint), clamp(ln, 0.0, 1.0) * 0.9);

  // ---- time
  if (uAge > 0.001) {
    // fading, damp stains and soot
    float stain = fbm(cp * 0.006 + 60.0);
    col = mix(col, col * vec3(0.93, 0.88, 0.80) + vec3(0.06, 0.045, 0.02), 0.8 * uAge);
    col = mix(vec3(luma(col)) * vec3(1.05, 0.98, 0.86), col, 1.0 - 0.28 * uAge);
    col *= 1.0 - 0.30 * uAge * smoothstep(0.55, 0.85, stain);
    // paint thinned by wind-blown sand
    float thin = smoothstep(0.50, 0.72, fbm(cp * vec2(0.02, 0.028) + 17.0) * 0.7 + 0.3 * hash12(floor(cp * 0.9)));
    col = mix(col, wall, thin * 0.5 * uAge);
    // flakes: a paint layer with an edge, lit from the upper left
    float th = mix(1.02, 0.585, uAge);
    float f0 = loss(cp), f1 = loss(cp + vec2(-1.5, 1.5));
    float m0 = smoothstep(th, th + 0.008, f0), m1 = smoothstep(th, th + 0.008, f1);
    col = mix(col, clay, m0);
    col += (m0 - m1) * vec3(0.20, 0.17, 0.12);
    // cracks
    vec2 cw = cp * 0.0115 + (vec2(fbm(cp * 0.02), fbm(cp * 0.02 + 8.0)) - 0.5) * 0.55;
    vec4 V = voronoi(cw);
    float cr = V.z / 0.0115;
    float open = smoothstep(0.35, 0.6, vnoise(cp * 0.012 + 70.0)) * uAge;
    col = mix(col, vec3(0.30, 0.20, 0.14), (1.0 - smoothstep(0.25, 0.95, cr)) * open * 0.85);
    col += (1.0 - smoothstep(0.0, 1.2, abs(cr - 1.6))) * open * 0.07;
  }
  vec2 uv = px / uRes;
  col *= 1.0 - 0.16 * smoothstep(0.4, 1.0, length((uv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  return clamp(col, 0.0, 1.0);
}`

type State = { age: number; paint: number }
const STATE = new WeakMap<StylizeEffect, State>()

export function createDunhuangEffect(): StylizeEffect {
  const data = new Float32Array(14 * 2 * 4)
  ;[PIGMENTS.tang, PIGMENTS.wei].forEach((row, r) => row.forEach((h, i) => data.set([...hexRgb(h), 1], (r * 14 + i) * 4)))
  const tex = new THREE.DataTexture(data, 14, 2, THREE.RGBAFormat, THREE.FloatType)
  tex.needsUpdate = true
  const u = { tPig: { value: tex }, uFrom: { value: 0 }, uTo: { value: 0 }, uSwap: { value: 1.01 }, uPaint: { value: 1 }, uAge: { value: 0.72 } }
  const st: State = { age: 0.72, paint: 1 }
  const fx: StylizeEffect = {
    frag: FRAG,
    normals: true,
    background: dunhuangMeta.background,
    uniforms: u,
    update(dt) {
      u.uSwap.value = Math.min(1.01, u.uSwap.value + dt / 0.9)
      u.uPaint.value += (st.paint - u.uPaint.value) * (1 - Math.exp(-dt * 4))
      u.uAge.value += Math.sign(st.age - u.uAge.value) * Math.min(Math.abs(st.age - u.uAge.value), dt * 0.42)
    },
  }
  STATE.set(fx, st)
  return fx
}
export function setDunhuangMode(fx: StylizeEffect, m: DunhuangMode) {
  STATE.get(fx)!.paint = m === 'line' ? 0 : 1
  const row = m === 'wei' ? 1 : m === 'tang' ? 0 : (fx.uniforms!.uTo.value as number)
  if (row === fx.uniforms!.uTo.value) return
  fx.uniforms!.uFrom.value = fx.uniforms!.uTo.value
  fx.uniforms!.uTo.value = row
  fx.uniforms!.uSwap.value = 0
}
/** 0 freshly painted … 1 a thousand years old; the wall ages (or heals) gradually */
export const setDunhuangAge = (fx: StylizeEffect, a: number) => void (STATE.get(fx)!.age = a)
