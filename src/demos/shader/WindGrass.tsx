import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { hexToRgb } from './glsl'

/*
 * 风过草地 — instanced blades, bent in the vertex shader by a wind field that scrolls over the hill (a broad gust plus
 * fine flutter). Whatever walks through the grass draws into a small top-down map (direction and how flat); blades read
 * it and lie down, and the map fades so they stand up again. Blades are dealt out evenly on screen, not on the ground.
 */

const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const BLADES = MOBILE ? 30000 : 72000
const FLOWERS = MOBILE ? 420 : 900
const AREA = { x: 15, z0: -19, z1: 7.5 }

type Hour = 'morning' | 'noon' | 'dusk'
type Pal = { value: Hour; label: string; top: string; low: string; sun: string; root: string; mid: string; tip: string; sheen: string; at: [number, number, number]; haze: number }
const HOURS: Pal[] = [
  { value: 'morning', label: '清晨', top: '#86b8cd', low: '#f1e6cf', sun: '#fff3cf', root: '#24483c', mid: '#4c7f60', tip: '#96ba86', sheen: '#dbe6bf', at: [-0.55, 0.3, -0.78], haze: 0.85 },
  { value: 'noon', label: '正午', top: '#4f9fd6', low: '#dff0ee', sun: '#ffffff', root: '#1f4a22', mid: '#4a8730', tip: '#93bd45', sheen: '#e2eb9a', at: [0.35, 0.82, -0.45], haze: 0.4 },
  { value: 'dusk', label: '日落', top: '#5b5f9c', low: '#ffbd86', sun: '#ffdf9e', root: '#2b2c2c', mid: '#6b5a30', tip: '#c98a40', sheen: '#ffd58a', at: [0.42, 0.16, -0.9], haze: 0.6 },
]

const height = (x: number, z: number) => 1.15 * Math.sin(x * 0.16 + 0.9) * Math.sin(z * 0.13 + 1.1) + 0.4 * Math.sin(x * 0.33 - z * 0.21) + 0.09 * -Math.min(0, z + 4) * (1 + 0.35 * Math.sin(x * 0.2 + 1.3))
const LAND = /* glsl */ `
float land(vec2 p) {
  return 1.15 * sin(p.x * 0.16 + 0.9) * sin(p.y * 0.13 + 1.1) + 0.4 * sin(p.x * 0.33 - p.y * 0.21) - 0.09 * min(0.0, p.y + 4.0) * (1.0 + 0.35 * sin(p.x * 0.2 + 1.3));
}`
const COMMON = /* glsl */ `
uniform float uTime, uWind, uHaze;
uniform vec3 uTop, uLow, uSun, uAt, uRoot, uMid, uTip, uSheen;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
vec3 skyAt(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uLow, uTop, 1.0 - exp(-h * 4.2));
  float s = max(dot(d, normalize(uAt)), 0.0);
  c = mix(c, uSun, pow(s, 24.0) * 0.55 + pow(s, 5.0) * 0.22);
  return c;
}
vec3 haze(vec3 c, vec3 w) {
  vec3 v = w - cameraPosition; float d = length(v);
  vec3 dir = v / d; dir.y = 0.04;
  return mix(c, skyAt(normalize(dir)), clamp(1.0 - exp(-pow(d * 0.052, 2.2) * uHaze), 0.0, 0.94));
}`
const WIND = /* glsl */ `
${LAND}
uniform sampler2D tFlat;
/** x: gust 0 … 1, y: flutter −1 … 1 */
vec2 wind(vec2 p) {
  vec2 q = p - vec2(1.0, 0.28) * uTime * 2.6;
  float g = vn(q * vec2(0.16, 0.26)) * 0.65 + vn(q * vec2(0.42, 0.6) + 7.0) * 0.35;
  g = smoothstep(0.36, 0.78, g);
  return vec2(g, sin(uTime * 5.2 + p.x * 3.1 + p.y * 2.3) * (0.35 + 0.65 * g));
}
vec3 flatAt(vec2 p) { return texture2D(tFlat, vec2((p.x + ${AREA.x.toFixed(1)}) / ${(AREA.x * 2).toFixed(1)}, (p.y - (${AREA.z0.toFixed(1)})) / ${(AREA.z1 - AREA.z0).toFixed(1)})).rgb; }
/** where a stem of height h rooted at p is at fraction t; also gives how flat it lies */
vec3 stem(vec2 p, float h, float t, float lean, float stiff, out float down, out float gust) {
  vec2 w = wind(p);
  gust = w.x * uWind;
  vec3 f = flatAt(p);
  down = clamp(f.z, 0.0, 1.0);
  vec2 dir = normalize(vec2(1.0, 0.28));
  vec2 off = dir * (0.12 + 0.95 * gust + 0.10 * w.y * uWind) * stiff + vec2(cos(lean), sin(lean)) * 0.28;
  off = mix(off, normalize(f.xy + 1e-4) * 1.55, down);
  float b = min(length(off), 1.6);
  // bend along an arc so the length is kept
  float a = b * t;
  vec2 d = off / max(b, 1e-4);
  float s = b < 1e-3 ? t : sin(a) / b, c = b < 1e-3 ? 0.0 : (1.0 - cos(a)) / b;
  return vec3(p.x + d.x * c * h, land(p) + s * h * mix(1.0, 0.75, down), p.y + d.y * c * h);
}`

const BLADE_VERT = /* glsl */ `
${COMMON}
${WIND}
attribute vec4 aBlade;   // x, z, height, turn
attribute vec2 aVar;
varying vec3 vW;
varying vec3 vC;
void main() {
  float t = position.y, down, gust;
  vec3 c = stem(aBlade.xy, aBlade.z, t, aBlade.w * 3.0, 0.75 + 0.5 * aVar.x, down, gust);
  float near = length(vec3(aBlade.x, c.y, aBlade.y) - cameraPosition);
  // blades face the camera more the further away they are, and widen so the hill stays closed
  vec3 v = normalize(cameraPosition - c);
  vec3 side = normalize(mix(vec3(cos(aBlade.w), 0.0, sin(aBlade.w)), normalize(cross(vec3(0.0, 1.0, 0.0), v)), smoothstep(3.0, 9.0, near) * 0.8 + 0.1));
  float w = (0.017 + 0.0042 * near) * (0.7 + 0.6 * aVar.y) * (1.0 - t * t * 0.96);
  vec3 p = c + side * position.x * w;
  vW = p;
  vec3 sun = normalize(uAt);
  vec3 col = mix(uRoot, uMid, smoothstep(0.0, 0.5, t));
  col = mix(col, uTip, smoothstep(0.35, 1.0, t) * (0.65 + 0.35 * aVar.x));
  col *= 0.82 + 0.34 * vn(aBlade.xy * 0.45) + 0.12 * (aVar.y - 0.5);
  // seen against the sun a blade glows; bent by a gust it shows its pale back
  float thru = pow(max(dot(-v, sun), 0.0), 3.0) * smoothstep(0.1, 0.9, t);
  col += uSun * uTip * thru * 0.42;
  col = mix(col, uSheen, gust * smoothstep(0.35, 1.0, t) * (0.20 + 0.18 * aVar.x));
  col *= mix(1.0, 0.80, down * (1.0 - t * 0.5));
  vC = col;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`
const BLADE_FRAG = /* glsl */ `
${COMMON}
varying vec3 vW;
varying vec3 vC;
void main() { gl_FragColor = vec4(haze(vC, vW), 1.0); }`

const FLOWER_VERT = /* glsl */ `
${COMMON}
${WIND}
attribute vec4 aBlade;
attribute vec3 aTint;
varying vec3 vW;
varying vec3 vC;
void main() {
  float down, gust;
  vec3 top = stem(aBlade.xy, aBlade.z, 1.0, aBlade.w, 0.8, down, gust);
  vec3 low = stem(aBlade.xy, aBlade.z, 0.8, aBlade.w, 0.8, down, gust);
  vec3 up = normalize(mix(top - low, vec3(0.0, 0.35, 1.0), 0.35)), x = normalize(cross(up, vec3(0.3, 0.1, 1.0))), z = cross(x, up);
  float near = length(top - cameraPosition), s = 0.036 + 0.0052 * near;
  vec3 p = top + (x * position.x + up * position.y + z * position.z) * s;
  vW = p;
  vec3 v = normalize(cameraPosition - p);
  float heart = step(length(position.xz), 0.36);
  vec3 col = mix(aTint, vec3(0.98, 0.76, 0.20) * (aTint.g < 0.4 ? 0.25 : 1.0), heart) * (0.86 + 0.14 * uSun);
  col += aTint * uSun * pow(max(dot(-v, normalize(uAt)), 0.0), 3.0) * 0.25;
  vC = mix(col, col * uLow * 1.15, 0.35);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

const SKY_FRAG = /* glsl */ `
${COMMON}
varying vec3 vD;
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vD);
  vec3 c = skyAt(d);
  float s = max(dot(d, normalize(uAt)), 0.0);
  c = mix(c, uSun, smoothstep(0.9988, 0.9992, s) * 0.95);
  if (d.y > 0.01) {
    vec2 q = d.xz / (d.y + 0.14) * 0.9 + vec2(uTime * 0.022, 0.0);
    float n = fbm(q * vec2(0.9, 1.5)), m = fbm(q * vec2(0.9, 1.5) + vec2(0.10, 0.16));
    float k = smoothstep(0.50, 0.74, n) * smoothstep(0.01, 0.12, d.y);
    vec3 cl = mix(mix(uLow, vec3(1.0), 0.65), mix(uTop, uLow, 0.45), clamp((m - n) * 3.0 + 0.32, 0.0, 1.0));
    c = mix(c, cl + uSun * pow(s, 6.0) * 0.12, k * 0.86);
  }
  gl_FragColor = vec4(c, 1.0);
}`

const FLAT_FRAG = /* glsl */ `
uniform sampler2D tFlat;
uniform vec4 uSeg;
uniform float uOn, uFade, uRad;
varying vec2 vUv;
void main() {
  vec3 v = texture2D(tFlat, vUv).rgb;
  v.z = max(0.0, v.z * uFade - 0.0006);
  if (uOn > 0.5) {
    vec2 p = vec2(mix(${(-AREA.x).toFixed(1)}, ${AREA.x.toFixed(1)}, vUv.x), mix(${AREA.z0.toFixed(1)}, ${AREA.z1.toFixed(1)}, vUv.y));
    vec2 a = uSeg.xy, b = uSeg.zw - a;
    float t = clamp(dot(p - a, b) / max(dot(b, b), 1e-5), 0.0, 1.0);
    vec2 o = p - a - b * t;
    float k = 1.0 - smoothstep(uRad * 0.35, uRad, length(o));
    // away from the path and a little along it
    vec2 dir = normalize(normalize(o + 1e-4) * 0.8 + (dot(b, b) > 1e-6 ? normalize(b) : vec2(0.0)) * 0.6 + 1e-4);
    if (k > v.z) v = vec3(mix(v.xy, dir, 0.7), k);
  }
  gl_FragColor = vec4(v, 1.0);
}`

/** plain things standing in the same light */
const THING_VERT = 'varying vec3 vW; varying vec3 vN; attribute vec3 color; varying vec3 vC; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; gl_Position = projectionMatrix * viewMatrix * w; }'
const THING_FRAG = /* glsl */ `
${COMMON}
varying vec3 vW; varying vec3 vN; varying vec3 vC;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), s = normalize(uAt);
  float l = 0.5 + 0.5 * dot(n, s);
  vec3 c = vC * (mix(uTop, uLow, 0.6) * 0.46 + uSun * (0.34 + 0.42 * l * l)) + vC * uLow * 0.12 * max(n.y, 0.0);
  gl_FragColor = vec4(haze(c, vW), 1.0);
}`

function tinted(parts: [THREE.BufferGeometry, string][]) {
  const list = parts.map(([g, c]) => {
    const n = g.index ? g.toNonIndexed() : g
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k)
    const [r, gg, b] = hexToRgb(c)
    n.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n.attributes.position.count * 3 }, (_, i) => [r, gg, b][i % 3]), 3))
    return n
  })
  return mergeGeometries(list)!
}
const ball = (x: number, y: number, z: number, a: number, b = a, c = a, seg = 18) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)).scale(a, b, c).translate(x, y, z)

type Ctl = { hour: number; wind: number; ptr: { x: number; y: number; on: boolean; t: number } }

function Meadow({ ctl }: { ctl: Ctl }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const ready = useRef(false)
  const rabbit = useRef<THREE.Group>(null)
  const ears = useRef<THREE.Group>(null)
  const kite = useRef<THREE.Group>(null)
  const S = useMemo(() => {
    const P = HOURS[ctl.hour]
    const col = (h: string) => ({ value: new THREE.Vector3(...hexToRgb(h)) })
    const light = { uTime: { value: 0 }, uWind: { value: 1 }, uHaze: { value: P.haze }, uTop: col(P.top), uLow: col(P.low), uSun: col(P.sun), uAt: { value: new THREE.Vector3(...P.at).normalize() }, uRoot: col(P.root), uMid: col(P.mid), uTip: col(P.tip), uSheen: col(P.sheen) }
    const rt = () => new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })
    const flat = [rt(), rt()]
    const u = { ...light, tFlat: { value: flat[0].texture as THREE.Texture } }

    const blade = new THREE.InstancedBufferGeometry()
    const rows = [0, 0.3, 0.55, 0.78]
    const pos: number[] = []
    rows.forEach((t) => pos.push(-1, t, 0, 1, t, 0))
    pos.push(0, 1, 0)
    blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    const idx: number[] = []
    for (let i = 0; i < 3; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    idx.push(6, 7, 8)
    blade.setIndex(idx)
    const spread = (n: number, near: number, bias: number) => {
      const a = new Float32Array(n * 4)
      for (let i = 0; i < n; ) {
        const d = near + (25 - near) * Math.pow(Math.random(), bias)
        const w = (Math.random() - 0.5) * 1.5
        const x = Math.sin(w) * d
        const z = 7.4 - Math.cos(w) * d
        if (Math.abs(x) > AREA.x || z < AREA.z0) continue
        a.set([x, z, 0, 0], i * 4)
        i++
      }
      return a
    }
    const at = spread(BLADES, 0.9, 1.45)
    const vary = new Float32Array(BLADES * 2)
    for (let i = 0; i < BLADES; i++) {
      const tuft = 0.5 + 0.5 * Math.sin(at[i * 4] * 1.9) * Math.sin(at[i * 4 + 1] * 2.3 + 1)
      at[i * 4 + 2] = 0.42 + 0.34 * Math.random() + 0.2 * tuft
      at[i * 4 + 3] = Math.random() * Math.PI * 2
      vary[i * 2] = Math.random()
      vary[i * 2 + 1] = Math.random()
    }
    blade.setAttribute('aBlade', new THREE.InstancedBufferAttribute(at, 4))
    blade.setAttribute('aVar', new THREE.InstancedBufferAttribute(vary, 2))
    blade.instanceCount = BLADES
    const mk = (v: string, f: string, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: u, side: THREE.DoubleSide, toneMapped: false, ...extra })

    // flowers: five petals round a heart, in drifts
    const pg = new THREE.InstancedBufferGeometry()
    const pp: number[] = []
    for (let k = 0; k < 40; k++) {
      const r = (a: number) => 0.55 + 0.45 * Math.abs(Math.cos(a * 2.5))
      const a0 = (k / 40) * Math.PI * 2
      const a1 = ((k + 1) / 40) * Math.PI * 2
      const q = (a: number, s: number): [number, number, number] => [Math.cos(a) * r(a) * s, 0.22 * s * r(a), Math.sin(a) * r(a) * s]
      pp.push(0, 0.1, 0, ...q(a0, 0.36), ...q(a1, 0.36), ...q(a0, 0.36), ...q(a0, 1), ...q(a1, 1), ...q(a0, 0.36), ...q(a1, 1), ...q(a1, 0.36))
    }
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3))
    const fa = spread(FLOWERS, 2.6, 1.0)
    const tint = new Float32Array(FLOWERS * 3)
    const T = ['#ffffff', '#fff6da', '#ef5a45', '#f7c948', '#b9a2ee'].map(hexToRgb)
    for (let i = 0; i < FLOWERS; i++) {
      const drift = Math.sin(fa[i * 4] * 0.7 + 2) + Math.sin(fa[i * 4 + 1] * 0.9)
      fa[i * 4 + 2] = 0.66 + Math.random() * 0.26
      fa[i * 4 + 3] = Math.random() * 6
      tint.set(T[Math.random() < 0.6 ? (drift > 0.5 ? 2 : drift < -0.6 ? 4 : 0) : Math.floor(Math.random() * 4)], i * 3)
    }
    pg.setAttribute('aBlade', new THREE.InstancedBufferAttribute(fa, 4))
    pg.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3))
    pg.instanceCount = FLOWERS

    const ground = new THREE.PlaneGeometry(AREA.x * 2 + 26, 40, 90, 70).rotateX(-Math.PI / 2).translate(0, 0, -10)
    const gp = ground.attributes.position
    for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)) - 0.02)
    ground.computeVertexNormals()
    const soil = mk(`varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`, `${COMMON} varying vec3 vW; void main() { vec3 c = mix(uRoot, uMid, 0.35 + 0.3 * vn(vW.xz * 0.5)); gl_FragColor = vec4(haze(c, vW), 1.0); }`)
    const thing = mk(THING_VERT, THING_FRAG)

    const leaf = '#6f9a4e'
    const tree = tinted([
      [new THREE.CylinderGeometry(0.1, 0.2, 1.7, 10).translate(0, 0.85, 0), '#7a5a44'],
      [new THREE.CylinderGeometry(0.05, 0.08, 0.9, 8).rotateZ(-0.8).translate(0.35, 1.6, 0), '#7a5a44'],
      ...([[0, 2.5, 0, 0.95], [0.8, 2.15, 0.1, 0.7], [-0.8, 2.2, 0, 0.72], [0.35, 3.05, -0.1, 0.7], [-0.4, 2.95, 0.15, 0.68], [0.1, 2.0, 0.5, 0.65]] as number[][]).map(([x, y, z, r]): [THREE.BufferGeometry, string] => [ball(x, y, z, r, r * 0.86, r), leaf]),
    ])
    const fur = '#e9dccb'
    const bunny = tinted([
      [ball(0, 0.3, -0.08, 0.2, 0.2, 0.28), fur],
      [ball(0, 0.52, 0.17, 0.145, 0.14, 0.16), fur],
      [ball(0, 0.36, -0.36, 0.08), '#ffffff'],
      [ball(0.075, 0.56, 0.28, 0.022, 0.026, 0.022, 10), '#2a211d'],
      [ball(-0.075, 0.56, 0.28, 0.022, 0.026, 0.022, 10), '#2a211d'],
      [ball(0, 0.505, 0.325, 0.022, 0.016, 0.016, 10), '#e58f86'],
    ])
    const ear = tinted([
      [ball(0.07, 0.2, 0, 0.046, 0.2, 0.03), fur],
      [ball(-0.07, 0.2, 0, 0.046, 0.2, 0.03), fur],
      [ball(0.07, 0.2, 0.018, 0.026, 0.155, 0.018), '#eeb3a4'],
      [ball(-0.07, 0.2, 0.018, 0.026, 0.155, 0.018), '#eeb3a4'],
    ])
    const tri = (a: number[], b: number[], c: number[]) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3))
      g.computeVertexNormals()
      return g
    }
    const N = [0, 0.85, 0]
    const E = [0.6, 0.2, 0]
    const So = [0, -0.85, 0]
    const We = [-0.6, 0.2, 0]
    const O = [0, 0.2, 0.12]
    const kiteGeo = tinted([
      [tri(N, O, E), '#f0573f'],
      [tri(N, We, O), '#ffd166'],
      [tri(We, So, O), '#f0573f'],
      [tri(E, O, So), '#ffd166'],
    ])
    const tailGeo = new THREE.BufferGeometry()
    tailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(41 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage))
    tailGeo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: 41 * 6 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3))
    tailGeo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: 41 * 6 }, (_, i) => hexToRgb('#f0573f')[i % 3]), 3))
    const ti: number[] = []
    for (let i = 0; i < 40; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    tailGeo.setIndex(ti)

    const sky = mk('varying vec3 vD; void main() { vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vD = (inverse(viewMatrix) * vec4(v.xyz, 0.0)).xyz; gl_Position = vec4(position.xy, 0.99999, 1.0); }', SKY_FRAG, { depthWrite: false })
    const stamp = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FLAT_FRAG, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tFlat: { value: null }, uSeg: { value: new THREE.Vector4() }, uOn: { value: 0 }, uFade: { value: 1 }, uRad: { value: 0.8 } } })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), stamp)
    quad.frustumCulled = false
    return {
      u,
      flat,
      blade,
      grass: mk(BLADE_VERT, BLADE_FRAG),
      pg,
      petals: mk(FLOWER_VERT, BLADE_FRAG),
      ground,
      soil,
      thing,
      tree,
      bunny,
      ear,
      kiteGeo,
      tailGeo,
      sky,
      stamp,
      quad,
      off: new THREE.Scene().add(quad),
      cam: new THREE.Camera(),
      ray: new THREE.Raycaster(),
      hand: { x: 0, z: 0, on: false },
      hop: { x: MOBILE ? 0.3 : 2.2, z: 1.5, tx: 3, tz: 0.5, yaw: 0, t: 0, rest: 1.4, peek: 0, y: 0 },
      kx: 0,
      warm: false,
      c: new THREE.Vector3(),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    let dead = false
    const raf = requestAnimationFrame(() => {
      const prev = gl.getRenderTarget()
      gl.setRenderTarget(null)
      const jobs = [gl.compileAsync(scene, camera)]
      gl.setRenderTarget(S.flat[0])
      jobs.push(gl.compileAsync(S.off, S.cam))
      gl.setRenderTarget(prev)
      Promise.all(jobs)
        .catch(() => {})
        .then(() => {
          if (!dead) ready.current = true
        })
    })
    return () => {
      dead = true
      cancelAnimationFrame(raf)
    }
  }, [gl, scene, camera, S])
  useEffect(() => () => [S.flat[0], S.flat[1], S.blade, S.grass, S.pg, S.petals, S.ground, S.soil, S.thing, S.tree, S.bunny, S.ear, S.kiteGeo, S.tailGeo, S.sky, S.stamp, S.quad.geometry].forEach((d) => d.dispose()), [S])

  const press = (x0: number, z0: number, x1: number, z1: number, rad: number, on: boolean, fade: number) => {
    const q = S.stamp.uniforms
    q.tFlat.value = S.flat[0].texture
    q.uSeg.value.set(x0, z0, x1, z1)
    q.uOn.value = on ? 1 : 0
    q.uFade.value = fade
    q.uRad.value = rad
    gl.setRenderTarget(S.flat[1])
    gl.render(S.off, S.cam)
    S.flat.reverse()
    S.u.tFlat.value = S.flat[0].texture
  }

  const live = (dt: number) => {
    const t = (S.u.uTime.value += dt)
    const auto = gl.autoClear
    gl.autoClear = false
    // the hand
    let hx = S.hand.x
    let hz = S.hand.z
    let on = false
    if (ctl.ptr.on) {
      S.ray.setFromCamera(new THREE.Vector2(ctl.ptr.x, ctl.ptr.y), camera)
      const { origin: o, direction: d } = S.ray.ray
      for (let s = 1; s < 30; s += 0.12) {
        const x = o.x + d.x * s
        const z = o.z + d.z * s
        if (o.y + d.y * s < height(x, z) + 0.2) {
          hx = x
          hz = z
          on = Math.abs(x) < AREA.x && z > AREA.z0
          break
        }
      }
    }
    const moved = Math.hypot(hx - S.hand.x, hz - S.hand.z)
    press(S.hand.on && moved < 4 ? S.hand.x : hx, S.hand.on && moved < 4 ? S.hand.z : hz, hx, hz, 0.95, on, Math.exp(-dt / 4.5))
    S.hand = { x: hx, z: hz, on }

    // the rabbit: hop, hop, look around — and off when a hand comes near
    const r = S.hop
    // seen this low, the ray often lands far behind the rabbit: passing close to it counts too
    const near = ctl.ptr.on ? Math.min(on ? Math.hypot(hx - r.x, hz - r.z) : 9, S.ray.ray.distanceToPoint(S.c.set(r.x, height(r.x, r.z) + 0.4, r.z)) * 1.6) : 9
    if (near < 1.7 && r.rest > 0) {
      const a = Math.atan2(r.x - hx, r.z - hz) + (Math.random() - 0.5)
      r.tx = r.x + Math.sin(a) * 4
      r.tz = r.z + Math.cos(a) * 3
      r.rest = 0
    }
    const lim = MOBILE || POSTER ? [-0.8, 0.8] : [-0.4, 5.2]
    r.tx = Math.min(lim[1], Math.max(lim[0], r.tx))
    r.tz = Math.min(MOBILE ? 0.8 : 3.0, Math.max(-3.5, r.tz))
    if (r.rest > 0) {
      r.rest -= dt
      r.peek += (1 - r.peek) * (1 - Math.exp(-dt * 6))
      r.y *= Math.exp(-dt * 12)
      if (r.rest <= 0) {
        r.tx = lim[0] + Math.random() * (lim[1] - lim[0])
        r.tz = -3 + Math.random() * 5.6
      }
    } else {
      r.peek += (0 - r.peek) * (1 - Math.exp(-dt * 8))
      const dx = r.tx - r.x
      const dz = r.tz - r.z
      const d = Math.hypot(dx, dz)
      if (d < 0.12) r.rest = 1.8 + Math.random() * 2.4
      else {
        const v = Math.min(d, dt * 2.5)
        const x0 = r.x
        const z0 = r.z
        r.x += (dx / d) * v
        r.z += (dz / d) * v
        const to = Math.atan2(dx, dz)
        r.yaw += Math.atan2(Math.sin(to - r.yaw), Math.cos(to - r.yaw)) * (1 - Math.exp(-dt * 9))
        r.t += dt * 2.7
        r.y = Math.abs(Math.sin(r.t * Math.PI)) * 0.42
        press(x0, z0, r.x, r.z, 0.5, true, 1)
      }
    }
    gl.autoClear = auto
    const g = rabbit.current!
    g.position.set(r.x, height(r.x, r.z) + r.y + r.peek * 0.3, r.z)
    g.rotation.set(r.rest > 0 ? -0.2 * r.peek : Math.cos(r.t * Math.PI) * 0.3 * Math.sign(Math.sin(r.t * Math.PI)), r.yaw + (r.rest > 0 ? Math.sin(t * 1.3) * 0.5 * r.peek : 0), 0)
    ears.current!.rotation.x = r.rest > 0 ? 0.05 + Math.sin(t * 3.1) * 0.05 : -0.9
  }

  useFrame((st, raw) => {
    if (!S.warm) {
      S.warm = true
      for (const f of S.flat) {
        gl.setRenderTarget(f)
        gl.clear()
      }
      gl.setRenderTarget(null)
    }
    if (!ready.current) return
    const dt = Math.min(raw, 1 / 30)
    if (POSTER) {
      S.u.uTime.value = 14.2
      S.hop.x = 0.9
      S.hop.z = 2.2
      S.hop.yaw = 0.3
      S.hop.rest = 5
      S.hop.peek = 1
      live(0.0001)
    } else live(dt)
    gl.setRenderTarget(null)
    const P = HOURS[ctl.hour]
    const k = 1 - Math.exp(-dt * 1.8)
    const mix = (v: THREE.Vector3, h: string) => v.lerp(S.c.set(...hexToRgb(h)), k)
    mix(S.u.uTop.value, P.top)
    mix(S.u.uLow.value, P.low)
    mix(S.u.uSun.value, P.sun)
    mix(S.u.uRoot.value, P.root)
    mix(S.u.uMid.value, P.mid)
    mix(S.u.uTip.value, P.tip)
    mix(S.u.uSheen.value, P.sheen)
    S.u.uAt.value.lerp(S.c.set(...P.at), k).normalize()
    S.u.uHaze.value += (P.haze - S.u.uHaze.value) * k
    S.u.uWind.value += (ctl.wind - S.u.uWind.value) * k
    // the kite rides the same wind
    const t = S.u.uTime.value
    const w = S.u.uWind.value
    const kt = kite.current!
    const kx = (MOBILE ? -0.4 : POSTER ? 0.7 : 3.3) + Math.sin(t * 0.31) * 0.7 + Math.sin(t * 0.83) * 0.22 * w
    const ky = (MOBILE ? 3.9 : 4.5) + Math.sin(t * 0.47) * 0.32 + Math.sin(t * 1.3) * 0.13 * w
    kt.position.set(kx, ky, -4)
    kt.rotation.set(-0.35, 0.25, -0.5 + Math.sin(t * 0.9) * 0.16 * w)
    const tp = S.tailGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i <= 40; i++) {
      const s = i / 40
      const x = Math.sin(s * 9 - t * 3.4) * 0.16 * (0.25 + s) * (0.5 + w * 0.6) - s * 0.15
      const y = -0.85 - s * 1.9
      const wd = (i % 8 < 4 ? 0.055 : 0.014) * (1 - s * 0.3)
      tp.setXYZ(i * 2, x - wd, y, Math.cos(s * 8 - t * 3) * 0.1 * s)
      tp.setXYZ(i * 2 + 1, x + wd, y, Math.cos(s * 8 - t * 3) * 0.1 * s)
    }
    tp.needsUpdate = true
    const mobile = st.size.width < 760
    const cam = camera as THREE.PerspectiveCamera
    const sway = POSTER ? 0 : Math.sin(t * 0.13) * 0.16
    cam.position.set(sway, height(0, 7.4) + 1.62, 7.4)
    cam.lookAt(sway * 0.4, height(0, 7.4) + (mobile ? 0.55 : 1.2), -2)
    cam.updateMatrixWorld()
    gl.render(scene, camera)
  }, 1)

  return (
    <>
      <mesh material={S.sky} frustumCulled={false} renderOrder={-2}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh geometry={S.ground} material={S.soil} />
      <mesh geometry={S.blade} material={S.grass} frustumCulled={false} />
      <mesh geometry={S.pg} material={S.petals} frustumCulled={false} />
      <mesh geometry={S.tree} material={S.thing} position={[MOBILE || POSTER ? 2.6 : 6.4, height(MOBILE || POSTER ? 2.6 : 6.4, -12) - 0.1, -12]} scale={1.15} />
      <group ref={rabbit} scale={1.05}>
        <mesh geometry={S.bunny} material={S.thing} />
        <group ref={ears} position={[0, 0.6, 0.12]}>
          <mesh geometry={S.ear} material={S.thing} />
        </group>
      </group>
      <group ref={kite} scale={MOBILE ? 0.62 : 1}>
        <mesh geometry={S.kiteGeo} material={S.thing} />
        <mesh geometry={S.tailGeo} material={S.thing} frustumCulled={false} />
      </group>
    </>
  )
}

const WINDS = [
  { value: 0.22, label: '无风' },
  { value: 1, label: '微风' },
  { value: 1.7, label: '大风' },
]

export default function WindGrass() {
  const ctl = useMemo<Ctl>(() => ({ hour: POSTER ? 1 : 1, wind: 1, ptr: { x: 0, y: 0, on: false, t: 0 } }), [])
  const [hour, setHour] = useState<Hour>('noon')
  const [wind, setWind] = useState(1)
  const at = (e: React.PointerEvent) => Object.assign(ctl.ptr, { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2, on: !(e.target as HTMLElement).closest('.dock') })
  const dusk = hour === 'dusk'
  return (
    <div
      className={`stage wgr wgr-${hour}`}
      onPointerMove={at}
      onPointerDown={at}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse') ctl.ptr.on = false
      }}
      onPointerLeave={() => (ctl.ptr.on = false)}
    >
      <style>{css}</style>
      <Canvas linear flat dpr={[1, 1.75]} camera={{ fov: MOBILE ? 58 : 46, near: 0.1, far: 80 }} gl={{ antialias: true, alpha: false }}>
        <Meadow ctl={ctl} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            风看不见，
            <br />
            草看得见
          </h1>
          <p>{BLADES.toLocaleString()} 根草叶各自弯腰，一阵风从坡上滚过去，就翻出一道浅色的浪。在草里划一道，倒下的过会儿又站起来。</p>
        </motion.div>
        <div className="dock">
          <Seg
            items={HOURS}
            value={hour}
            onChange={(h) => {
              ctl.hour = HOURS.findIndex((x) => x.value === h)
              setHour(h)
            }}
          />
          <span className="dock-sep" />
          <Seg
            items={WINDS}
            value={wind}
            onChange={(w) => {
              ctl.wind = w
              setWind(w)
            }}
          />
        </div>
        <p className="hint">{dusk ? '逆着光，草叶会透亮' : '草里有只兔子，靠近它就跑'}</p>
      </div>
    </div>
  )
}

const css = `
.wgr { background: #cfe6ee; touch-action: none; }
.wgr canvas { display: block; }
.wgr .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; bottom: auto; top: 118px; transform: none; }
.wgr .hero-copy h1 { font-size: clamp(38px, 4.4vw, 64px); }
.wgr .hero-copy p { color: #24402f; }
.wgr .scrim { --soft-bg: #dcecf1; opacity: .8; }
.wgr-dusk .scrim { --soft-bg: #f3cba6; }
.wgr .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: rgba(255,255,255,.62); }
@media (max-width: 760px) {
  .wgr .hero-copy { top: 84px; bottom: auto; transform: none; }
  .wgr .hero-copy h1 { font-size: 32px; }
  .wgr .hero-copy h1 br { display: none; }
  .wgr .hero-copy p { margin-top: 10px; font-size: 13.5px; line-height: 1.6; }
  .wgr .dock .seg { padding: 0 10px; flex: none; }
}
`
