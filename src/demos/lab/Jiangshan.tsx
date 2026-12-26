import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, animate, motion, useMotionValue, useSpring, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'
import { hexToRgb } from '../shader/glsl'
import { PLACES, REACH, SHEETS, TAN, boatGeometry, buildSheet, craneGeometry } from './jiangshanCore'

/*
 * 千里江山 — a multiplane camera. The painting is six upright sheets of silk at different distances; nothing on them is
 * scrolled at its own speed. Only the camera walks sideways, and perspective does the rest. "拆开看" swings a second
 * camera round to the side and clips every sheet to what the first one sees, so the whole trick stands there in the open.
 */

type Mode = 'qing' | 'gold' | 'ink'
const MODES: { value: Mode; label: string }[] = [
  { value: 'qing', label: '青绿' },
  { value: 'gold', label: '金碧' },
  { value: 'ink', label: '水墨' },
]
// silk, silk edge, foot, slope, summit, second summit, line, sun │ trunk, leaf, leafDark, wall, roof, wood, red, white
const PAL: Record<Mode, string[]> = {
  qing: ['#d9bd88', '#b08a4e', '#c79a5c', '#4f9a7c', '#1c6c93', '#2b8a86', '#2b3a35', '#c8452f', '#4b3526', '#3d7f5c', '#22503f', '#efe0bd', '#33424c', '#8a5a34', '#b8412c', '#f8f1df'],
  gold: ['#14223f', '#070c1b', '#1c2b45', '#17555c', '#143c78', '#1d5f73', '#e9bd62', '#f3cf7e', '#c99a4a', '#2c7a6b', '#154a4e', '#f1d594', '#d9a548', '#a87633', '#e0694a', '#fff0cc'],
  ink: ['#ebe5d8', '#c9c0ae', '#ddd6c8', '#a3a39c', '#4d5355', '#6b7070', '#1f2224', '#b8372a', '#26282a', '#5d6462', '#33383a', '#f0ebdf', '#34393b', '#6e6a62', '#b8372a', '#faf7ef'],
}
const THEME: Record<Mode, { fg: string; fg2: string; soft: string; glass: string }> = {
  qing: { fg: '#2a2116', fg2: 'rgba(42,33,22,.74)', soft: '#dcc290', glass: 'rgba(250,238,210,.66)' },
  gold: { fg: '#fbe9c2', fg2: 'rgba(251,233,194,.74)', soft: '#14223f', glass: 'rgba(16,26,52,.66)' },
  ink: { fg: '#22211e', fg2: 'rgba(34,33,30,.7)', soft: '#ebe5d8', glass: 'rgba(250,247,240,.7)' },
}

const COMMON = /* glsl */ `
precision highp float;
uniform vec3 uPal[16];
uniform vec4 uCam;   // x, y of the painting camera, half view (tan) in x and y
uniform float uOpen, uTime, uFade, uGold, uInk;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.28 + noise(p * 4.3 + 3.0) * 0.17; }
// 1 inside what the painting camera sees at this depth; only matters once the sheets are taken apart
float seen(vec3 w) {
  vec2 c = abs(w.xy - uCam.xy) / (uCam.zw * -w.z);
  return mix(1.0, step(max(c.x, c.y), 1.0), step(0.001, uOpen));
}`

const VERT = /* glsl */ `
attribute float aCrest;
attribute vec4 aInfo;
varying vec3 vW;
varying float vD;
varying vec4 vInfo;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vD = aCrest - position.y; vInfo = aInfo;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const PEAK = COMMON + /* glsl */ `
varying vec3 vW;
varying float vD;
varying vec4 vInfo;
void main() {
  float H = vInfo.z, seed = vInfo.w;
  vec2 p = vec2(vW.x - vInfo.x, vW.y - vInfo.y);
  float h = p.y / H;                       // 0 foot … 1 summit
  float n = fbm(p * 1.7 / H * 3.0 + seed);
  float slope = length(vec2(dFdx(vD), dFdy(vD))) / max(1e-5, length(vec2(dFdx(vW.y), dFdy(vW.y))) + 1e-5);
  float d = vD / max(1.0, slope);          // rough distance to the outline
  // folds fan out from the summit: a hard dark edge on one side of each, fading out to the next
  float q = p.x / (vD + H * 0.34);
  float s1 = q * 4.2 + n * 1.5 + seed;
  float s2 = q * 11.0 + fbm(p * 4.0 / H * 3.0 + seed * 2.0) * 2.4;
  float w1 = fwidth(s1), w2 = fwidth(s2);
  float c1 = fract(s1), c2 = fract(s2);
  float body = smoothstep(0.0, 0.95, c1) * 0.66 + smoothstep(0.0, 1.0, c2) * 0.34;
  float l1 = 1.0 - smoothstep(0.0, 0.035 + w1 * 1.2, min(c1, 1.0 - c1));
  float l2 = (1.0 - smoothstep(0.0, 0.05 + w2 * 1.2, min(c2, 1.0 - c2))) * (1.0 - smoothstep(0.25, 0.7, w2));
  l1 *= 1.0 - smoothstep(0.25, 0.7, w1);
  // malachite below, azurite on top, some hills more one than the other
  float kind = hash(vec2(seed, 3.1));
  vec3 top = mix(uPal[4], uPal[5], smoothstep(0.35, 0.75, kind));
  vec3 col = mix(uPal[2], uPal[3], smoothstep(0.04, 0.42, h + (n - 0.5) * 0.25));
  col = mix(col, top, smoothstep(0.3 + kind * 0.25, 0.82, h + (n - 0.5) * 0.35));
  col *= mix(0.68, 1.16, body);
  col = mix(col, mix(uPal[2], uPal[0], 0.4), (1.0 - body) * 0.0 + smoothstep(0.7, 1.0, body) * 0.22 * (1.0 - uGold));
  col *= 0.93 + 0.14 * noise(vW.xy * 9.0) ;
  // ink: washes thin out towards the foot
  col = mix(col, mix(uPal[0], col, 0.25 + 0.75 * smoothstep(0.0, 0.8, h) * (0.55 + 0.45 * (1.0 - body))), uInk);
  float px = fwidth(vW.y) ;
  float rim = 1.0 - smoothstep(px * 0.8, px * 2.4, d);
  float line = max(rim, max(l1 * 0.62, l2 * 0.26) * smoothstep(0.02, 0.4, h));
  col = mix(col, uPal[6], line * mix(0.72, 0.95, uGold));
  // moss dots along the ridges
  vec2 g = vW.xy * 7.0 / sqrt(H); vec2 gi = floor(g);
  float dotR = length(fract(g) - 0.5 - (vec2(hash(gi), hash(gi + 5.0)) - 0.5) * 0.5);
  float moss = (1.0 - smoothstep(0.13, 0.2, dotR)) * step(0.62, hash(gi + 9.0)) * smoothstep(0.35, 0.05, vD / H) * smoothstep(0.35, 0.7, h);
  col = mix(col, uPal[10], moss * 0.8 * (1.0 - smoothstep(0.1, 0.35, fwidth(g.y))));
  col += uGold * uPal[6] * smoothstep(0.5, 1.0, body) * smoothstep(0.55, 1.0, h) * 0.2;
  col = mix(col, uPal[0], uFade * (1.0 - uGold * 0.25));
  float a = smoothstep(0.0, 0.26, h + (fbm(vW.xy * vec2(0.9, 2.2) / H * 4.0 + uTime * 0.03) - 0.5) * 0.22);
  gl_FragColor = vec4(col, a * seen(vW));
}`

const PROP_VERT = COMMON + /* glsl */ `
attribute float aTone, aFlap;
uniform float uBirds;
varying vec3 vW;
varying vec3 vCol;
void main() {
  vec3 p = position;
  float id = floor((aFlap + 2.0) / 10.0);
  p.y += uBirds * (aFlap - id * 10.0) * (sin(uTime * 5.2 + id * 1.7) * 1.05 - 0.55);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vCol = uPal[8 + int(aTone + 0.5)];
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const PROP = COMMON + /* glsl */ `
varying vec3 vW;
varying vec3 vCol;
void main() {
  vec3 col = vCol * (0.9 + 0.2 * noise(vW.xy * 14.0));
  gl_FragColor = vec4(mix(col, uPal[0], uFade), seen(vW));
}`

const FLAT_VERT = /* glsl */ `
varying vec3 vW;
varying vec2 vUv;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`

/** each sheet's silk: water lines, a breath of mist, and the frame that shows up when the stack is opened */
const SILK = COMMON + /* glsl */ `
uniform float uWater, uHH, uSeed, uBack;
varying vec3 vW;
varying vec2 vUv;
void main() {
  vec2 p = vW.xy / uHH;
  vec2 c = abs(vW.xy - uCam.xy) / (uCam.zw * -vW.z);
  float m = max(c.x, c.y);
  float bg = 0.0; vec3 col = uPal[0];
  if (uBack > 0.5) {
    float weave = 0.5 + 0.25 * sin(vW.x * 26.0) + 0.25 * sin(vW.y * 26.0);
    float blot = fbm(vW.xy * 0.13);
    col = mix(uPal[0], uPal[1], smoothstep(0.25, 1.25, length((vW.xy - uCam.xy) / (uCam.zw * -vW.z) * vec2(0.72, 0.9))) * 0.8 + (blot - 0.5) * 0.35);
    col *= 0.975 + 0.05 * weave * (1.0 - smoothstep(0.02, 0.1, fwidth(vW.x)));
    // sun / moon hangs with the camera: it is infinitely far away
    vec2 s = (vW.xy - uCam.xy) / uHH - vec2(-0.42 * uCam.z / uCam.w, 0.62);
    float r = length(s), e = fwidth(r);
    float disc = 1.0 - smoothstep(0.105 - e, 0.105 + e, r);
    col = mix(col, uPal[7], disc * (0.82 + 0.18 * noise(s * 60.0)));
    col += uGold * uPal[7] * exp(-r * r * 9.0) * 0.28 * (1.0 - disc);
    bg = 1.0;
  }
  // net-like ripples below the water line, the way the old painters did it
  float below = uWater - p.y;
  vec2 q = vec2(p.x * 7.0, p.y * 26.0);
  q.y += sin(q.x * 1.7 + uSeed + uTime * 0.35) * 0.32 + sin(q.x * 3.9 - uTime * 0.22) * 0.14;
  float rip = abs(fract(q.y) - 0.5) * 2.0;
  float ew = fwidth(q.y);
  float line = (1.0 - smoothstep(0.0, 0.1 + ew * 1.6, rip)) * smoothstep(0.35, 0.62, noise(vec2(q.x * 0.9 + uSeed, floor(q.y) * 3.1)));
  float wa = line * smoothstep(0.0, 0.06, below) * (1.0 - smoothstep(0.3, 0.5, below)) * 0.34 * (1.0 - uFade);
  // mist lies on the water line
  float mist = smoothstep(0.42, 0.75, fbm(vec2(p.x * 1.1 - uTime * 0.012 + uSeed, p.y * 4.0))) * exp(-pow((p.y - uWater - 0.05) * 6.0, 2.0)) * 0.72 * (1.0 - uBack);
  vec3 mc = mix(uPal[0], vec3(1.0), 0.28 * (1.0 - uGold));
  float a = max(bg, mist);
  col = mix(mix(mc, col, bg), uPal[6], wa / max(0.001, max(a, wa)));
  a = max(a, wa);
  // opened up: tint the pane and draw its frame
  float inside = step(m, 1.0);
  vec2 fw = fwidth(c);
  float fr = max(step(1.0 - fw.x * 2.2, c.x), step(1.0 - fw.y * 2.2, c.y)) * inside;
  vec3 pane = mix(uPal[0], vec3(1.0), 0.3 - 0.2 * uGold);
  float pa = 0.16 * uOpen * (1.0 - bg);
  col = mix(mix(pane, col, clamp(a / max(a + pa, 0.001), 0.0, 1.0)), uPal[6], fr * uOpen * 0.75);
  a = max(max(a, pa), fr * uOpen * 0.75);
  gl_FragColor = vec4(col, a * mix(1.0, inside, step(0.001, uOpen)));
}`

const FALL = COMMON + /* glsl */ `
varying vec3 vW;
varying vec2 vUv;
void main() {
  float x = (vUv.x - 0.5) * 2.0;
  float spread = mix(1.0, 0.34, smoothstep(0.0, 1.0, vUv.y));
  float edge = 1.0 - smoothstep(spread * 0.72, spread, abs(x) + (noise(vec2(vUv.y * 14.0, uTime * 0.5)) - 0.5) * 0.2);
  float th = noise(vec2(x / spread * 9.0, vUv.y * 5.0 + uTime * 1.5)) * 0.6 + noise(vec2(x / spread * 21.0, vUv.y * 9.0 + uTime * 2.6)) * 0.4;
  vec3 col = mix(uPal[15], uPal[4], smoothstep(0.5, 0.85, th) * 0.5);
  gl_FragColor = vec4(col, edge * smoothstep(1.0, 0.94, vUv.y) * smoothstep(0.0, 0.3, vUv.y) * 0.94 * seen(vW));
}`

const GOLD_VERT = COMMON + /* glsl */ `
attribute vec4 aRnd;
uniform float uPx;
uniform vec2 uSlot;
varying vec3 vW;
varying float vR;
void main() {
  // flakes of gold leaf drifting through the whole depth; they wrap round the camera
  float z = -3.0 - aRnd.z * 26.0;
  float w = -z * uCam.z * 2.6;
  vec3 p = vec3(aRnd.x * w + uTime * (0.12 + aRnd.w * 0.12), aRnd.y * 2.4 - uTime * (0.025 + 0.03 * aRnd.w), z);
  p.x = uCam.x + mod(p.x - uCam.x, w) - w * 0.5;
  p.y = uCam.y + (fract(p.y / 2.4) - 0.5) * 2.3 * -z * uCam.w;
  vW = p; vR = aRnd.w;
  vec4 v = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * v;
  gl_PointSize = uPx * (0.02 + 0.03 * aRnd.w) / -v.z;
  // drawn once per gap between two sheets: only the flakes that float in this gap
  if (z > uSlot.x || z <= uSlot.y) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`
const GOLD = COMMON + /* glsl */ `
varying vec3 vW;
varying float vR;
void main() {
  float a = uTime * (0.6 + vR) + vR * 40.0;
  vec2 c = gl_PointCoord - 0.5; c = mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
  c.y /= 0.35 + 0.65 * abs(sin(a * 1.3));
  float k = step(max(abs(c.x), abs(c.y)), 0.3);
  gl_FragColor = vec4(mix(uPal[6], vec3(1.0, 0.9, 0.62), 0.4 + 0.6 * abs(sin(a * 1.3))), k * uGold * 0.85 * seen(vW));
}`

const CRANES = -37 // they fly between the second sheet and the third

type Ctl = { x: MotionValue<number>; open: MotionValue<number>; px: MotionValue<number>; py: MotionValue<number> }

function Painting({ ctl, mode }: { ctl: Ctl; mode: Mode }) {
  useScreenWarmup()
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const clock = useMemo(() => ({ t: 3 }), [])
  const boats = useRef<(THREE.Mesh | null)[]>([])
  const cranes = useRef<THREE.Mesh>(null)
  const rays = useRef<THREE.LineSegments>(null)
  const S = useMemo(() => {
    const raw = (m: Mode) => PAL[m].map((h) => new THREE.Vector3(...hexToRgb(h)))
    const shared = {
      uPal: { value: raw('qing') },
      uCam: { value: new THREE.Vector4(0, 0, TAN, TAN) },
      uOpen: { value: 0 },
      uTime: { value: 0 },
      uGold: { value: 0 },
      uInk: { value: 0 },
    }
    const mat = (vertexShader: string, fragmentShader: string, u: Record<string, { value: unknown }> = {}) =>
      new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, uFade: { value: 0 }, ...u }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })
    const sheets = SHEETS.map((s, i) => {
      const hh = -s.z * TAN
      return {
        ...s,
        hh,
        built: buildSheet(i),
        peak: mat(VERT, PEAK, { uFade: { value: s.fade } }),
        prop: mat(PROP_VERT, PROP, { uFade: { value: s.fade * 0.8 }, uBirds: { value: 0 } }),
        silk: mat(FLAT_VERT, SILK, { uFade: { value: s.fade }, uWater: { value: s.base }, uHH: { value: hh }, uSeed: { value: s.seed }, uBack: { value: 0 } }),
      }
    })
    const back = mat(FLAT_VERT, SILK, { uFade: { value: 1 }, uWater: { value: -9 }, uHH: { value: 66 * TAN }, uSeed: { value: 1 }, uBack: { value: 1 } })
    const N = 520
    const dust = new THREE.BufferGeometry()
    dust.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    dust.setAttribute('aRnd', new THREE.BufferAttribute(Float32Array.from({ length: N * 4 }, () => Math.random()), 4))
    const ray = new THREE.BufferGeometry()
    ray.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3))
    return {
      shared,
      sheets,
      back,
      target: { qing: raw('qing'), gold: raw('gold'), ink: raw('ink') },
      fall: mat(FLAT_VERT, FALL),
      boat: mat(PROP_VERT, PROP, { uBirds: { value: 0 } }),
      bird: mat(PROP_VERT, PROP, { uBirds: { value: 1 } }),
      gold: SHEETS.map((s, i) => mat(GOLD_VERT, GOLD, { uPx: { value: 1 }, uSlot: { value: new THREE.Vector2(SHEETS[i + 1]?.z ?? 0, s.z) } })),
      dust,
      ray,
      rayMat: new THREE.LineBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
      quad: new THREE.PlaneGeometry(1, 1),
      boatG: boatGeometry(false),
      sailG: boatGeometry(true),
      desk: new THREE.Color(),
      craneG: craneGeometry(),
    }
  }, [])
  const BOATS = useMemo(
    () => [
      { x: PLACES.fisher, k: 4, s: 0.95, sail: false, v: 0.05 },
      { x: PLACES.fisher + 4.6, k: 3, s: 1.1, sail: true, v: -0.07 },
      { x: 17.4, k: 3, s: 1.15, sail: true, v: 0.06 },
      { x: 29.5, k: 4, s: 0.9, sail: false, v: -0.05 },
      { x: 40, k: 3, s: 1.1, sail: true, v: 0.05 },
      { x: PLACES.end - 2, k: 4, s: 1.05, sail: true, v: 0.08 },
    ],
    [],
  )
  const first = useRef(true)
  useFrame(({ camera, gl }, raw) => {
    const dt = Math.min(raw, 1 / 30)
    if (!POSTER) clock.t += dt
    const u = S.shared
    const k = first.current ? 1 : 1 - Math.exp(-dt * 3.2)
    first.current = false
    S.target[mode].forEach((c, i) => u.uPal.value[i].lerp(c, k))
    u.uGold.value += ((mode === 'gold' ? 1 : 0) - u.uGold.value) * k
    u.uInk.value += ((mode === 'ink' ? 1 : 0) - u.uInk.value) * k
    const o = ctl.open.get()
    const X = ctl.x.get() + ctl.px.get() * 0.5
    const Y = ctl.py.get() * -0.35
    const aspect = size.width / size.height
    u.uTime.value = clock.t
    u.uOpen.value = o
    u.uCam.value.set(X, Y, TAN * (aspect < 0.8 ? aspect + (0.8 - aspect) * Math.min(1, o * 2) : Math.min(aspect, 1.78)), TAN)
    for (const m of S.gold) m.uniforms.uPx.value = (size.height * dpr) / TAN / 2
    // the viewer's camera: identical to the painting's when closed, off to the side when open
    const yaw = -o * (aspect < 0.8 ? 0.82 : 1.02)
    const pitch = o * 0.3
    const dist = 32 + o * (aspect < 0.8 ? 250 : 88)
    camera.position.set(X + Math.sin(yaw) * Math.cos(pitch) * dist, Y + Math.sin(pitch) * dist, -32 + Math.cos(yaw) * Math.cos(pitch) * dist)
    camera.lookAt(X, Y, -32)
    ;(camera as THREE.PerspectiveCamera).setViewOffset(size.width, size.height, o * (aspect < 0.8 ? -0.1 : -0.045) * size.width, o * (aspect < 0.8 ? 0.09 : 0.0) * size.height, size.width, size.height)
    // the desk behind the opened stack
    const a = u.uPal.value[0]
    const b = u.uPal.value[1]
    S.desk.setRGB(a.x * 0.35 + b.x * 0.65, a.y * 0.35 + b.y * 0.65, a.z * 0.35 + b.z * 0.65, THREE.SRGBColorSpace)
    gl.setClearColor(S.desk, 1)
    boats.current.forEach((m, i) => {
      const b = BOATS[i]
      if (!m) return
      const s = SHEETS[b.k]
      // the group already stands at the sheet's depth. Below the feet of its hills, so it always sails in front of them
      m.position.set(b.x + Math.sin(clock.t * b.v + i) * 1.6, -s.z * TAN * (s.base - 0.15) + Math.sin(clock.t * 1.1 + i) * 0.03, 0)
      m.rotation.z = Math.sin(clock.t * 0.9 + i * 2) * 0.03
      // it points where it is going, and swings round slowly at either end
      m.scale.set(b.s * Math.tanh(Math.cos(clock.t * b.v + i) * Math.sign(b.v) * 9), b.s, 1)
    })
    // the cranes cross the sky at their own pace and come round again
    const lap = ((clock.t * 0.75 + 14) % 60) - 30
    cranes.current!.position.set(X * 0.425 + (lap + (POSTER ? 17 : 0)) * 2.05, 5.1 + Math.sin(clock.t * 0.3) * 0.8, CRANES)
    // edges of the view pyramid
    const P = S.ray.attributes.position as THREE.BufferAttribute
    const c = u.uCam.value
    ;[[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b], i) => {
      P.setXYZ(i * 2, X, Y, 0)
      P.setXYZ(i * 2 + 1, X + a * c.z * 66, Y + b * c.w * 66, -66)
    })
    P.needsUpdate = true
    const line = u.uPal.value[6]
    S.rayMat.color.setRGB(line.x, line.y, line.z)
    S.rayMat.opacity = o * 0.5
    rays.current!.visible = o > 0.01
  })
  // Nothing here writes depth, so the drawing order has to be the depth order: ten slots per sheet, far to near.
  const slot = (i: number) => (i + 1) * 10
  return (
    <>
      <mesh geometry={S.quad} material={S.back} position={[REACH / 2, 0, -66]} scale={[260, 60, 1]} renderOrder={0} frustumCulled={false} />
      {S.sheets.map((s, i) => (
        <group key={i} position-z={s.z}>
          <mesh geometry={S.quad} material={s.silk} position={[REACH / 2, 0, -0.02]} scale={[REACH + s.hh * 8, s.hh * 2.6, 1]} renderOrder={slot(i)} frustumCulled={false} />
          {s.built.peaks.map(({ geo, fall: f }, j) => (
            <group key={j}>
              <mesh geometry={geo} material={s.peak} renderOrder={slot(i) + 1 + j * 2} frustumCulled={false} />
              {f && <mesh geometry={S.quad} material={S.fall} position={[f.x, f.y, 0]} scale={[f.w, f.h, 1]} renderOrder={slot(i) + 2 + j * 2} frustumCulled={false} />}
            </group>
          ))}
          <mesh geometry={s.built.props} material={s.prop} renderOrder={slot(i) + 7} frustumCulled={false} />
          {BOATS.map((b, j) => b.k === i && <mesh key={`b${j}`} ref={(m) => void (boats.current[j] = m)} geometry={b.sail ? S.sailG : S.boatG} material={S.boat} renderOrder={slot(i) + 8} frustumCulled={false} />)}
        </group>
      ))}
      <mesh ref={cranes} geometry={S.craneG} material={S.bird} renderOrder={slot(SHEETS.filter((s) => s.z < CRANES).length - 1) + 9} frustumCulled={false} scale={1.85} />
      {S.gold.map((m, i) => (
        <points key={i} geometry={S.dust} material={m} renderOrder={slot(i) + 9} frustumCulled={false} />
      ))}
      <lineSegments ref={rays} geometry={S.ray} material={S.rayMat} renderOrder={90} frustumCulled={false} />
    </>
  )
}

const STOPS = [
  { x: 0, t: '卷首', d: '远山淡，近山浓。往前走一步，前面的走得多，后面的走得少。' },
  { x: PLACES.fisher, t: '渔舟', d: '有人撑船，有人张帆。水纹一根一根，画得像网。' },
  { x: PLACES.bridge, t: '长桥', d: '桥架在水浅的地方，中间留了一座亭子，走累了可以坐。' },
  { x: PLACES.fall, t: '飞瀑', d: '水从石青里落下来，到了山脚就散成雾。' },
  { x: PLACES.hall, t: '楼阁', d: '山坳里藏着一群房子，屋檐都往上翘。' },
  { x: PLACES.end, t: '卷尾', d: '船往外走，山往后退。往回拖，再看一遍。' },
]

export default function Jiangshan() {
  const x = useMotionValue(POSTER ? 45.5 : 0)
  const open = useMotionValue(0)
  const px = useSpring(0, { stiffness: 50, damping: 16 })
  const py = useSpring(0, { stiffness: 50, damping: 16 })
  const ctl = useMemo<Ctl>(() => ({ x, open, px, py }), [x, open, px, py])
  const [mode, setMode] = useState<Mode>('qing')
  const [apart, setApart] = useState(false)
  const [stop, setStop] = useState(0)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const idle = useRef(0)
  const drag = useRef<{ id: number; x: number } | null>(null)
  const clamp = (v: number) => Math.min(PLACES.end + 1, Math.max(0, v))

  useEffect(() => x.on('change', (v) => setStop(STOPS.reduce((b, s, i) => (Math.abs(s.x - v) < Math.abs(STOPS[b].x - v) ? i : b), 0))), [x])
  useEffect(() => {
    // unrolls by itself until someone takes hold of it, and again after a while
    if (POSTER) return
    let raf = 0
    let last = performance.now()
    let dir = 1
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (now > idle.current && !drag.current) {
        if (x.get() >= PLACES.end) dir = -1
        if (x.get() <= 0) dir = 1
        x.set(clamp(x.get() + dir * dt * 1.15 * Math.min(1, (now - idle.current) / 1500)))
      }
      raf = requestAnimationFrame(tick)
    }
    idle.current = performance.now() + 900
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [x])
  const hold = () => {
    idle.current = performance.now() + 5000
    run.current?.stop()
  }
  const glide = (to: number) => {
    hold()
    run.current = animate(x, clamp(to), { duration: 1.1 + Math.abs(to - x.get()) * 0.035, ease: [0.4, 0, 0.15, 1] })
    idle.current = performance.now() + 7000
  }
  const release = () => {
    if (!drag.current) return
    drag.current = null
    hold()
    run.current = animate(x, x.get(), { type: 'inertia', velocity: x.getVelocity(), power: 0.7, timeConstant: 420, min: 0, max: PLACES.end + 1, bounceStiffness: 120, bounceDamping: 26 })
  }
  const th = THEME[mode]
  return (
    <div
      className="stage qls"
      style={{ '--fg': th.fg, '--fg-2': th.fg2, '--glass': th.glass, '--soft-bg': th.soft } as React.CSSProperties}
      onWheel={(e) => {
        hold()
        x.set(clamp(x.get() + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.008))
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return
        hold()
        drag.current = { id: e.pointerId, x: e.clientX }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        px.set((e.clientX / innerWidth) * 2 - 1)
        py.set((e.clientY / innerHeight) * 2 - 1)
        const d = drag.current
        if (d?.id !== e.pointerId) return
        idle.current = performance.now() + 5000
        x.set(clamp(x.get() - (e.clientX - d.x) * (12 / innerHeight)))
        d.x = e.clientX
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <style>{css}</style>
      <Canvas flat dpr={[1, 2]} camera={{ fov: 30, near: 0.5, far: 400, position: [0, 0, 0] }} gl={{ antialias: true, alpha: false }}>
        <Painting ctl={ctl} mode={mode} />
      </Canvas>
      <div className="overlay">
        <motion.div className="qls-copy" animate={{ opacity: apart ? 0 : 1, x: apart ? 24 : 0 }} initial={false} transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}>
          <div className="qls-soft" />
          <h1>千里江山</h1>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.p key={stop} initial={{ opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.7 }}>
              <b>{STOPS[stop].t}</b>
              {STOPS[stop].d}
            </motion.p>
          </AnimatePresence>
        </motion.div>
        <motion.div className="qls-how" initial={false} animate={{ opacity: apart ? 1 : 0, y: apart ? 0 : 12 }} transition={{ duration: 0.5, delay: apart ? 0.5 : 0, ease: [0.23, 1, 0.32, 1] }}>
          <h2>六层绢，一台相机</h2>
          <p>没有哪一层自己在动，动的只有相机。同样往前走一步，近的那层几乎走出画面，远的那层才挪一点点。</p>
        </motion.div>
        <div className="qls-stops">
          {STOPS.map((s, i) => (
            <button key={s.t} aria-pressed={i === stop} onClick={() => glide(s.x)}>
              {s.t}
            </button>
          ))}
        </div>
        <div className="dock">
          <Seg items={MODES} value={mode} onChange={setMode} />
          <span className="dock-sep" />
          <button
            className="seg"
            aria-pressed={apart}
            onClick={() => {
              const to = !apart
              setApart(to)
              animate(open, to ? 1 : 0, { duration: 1.9, ease: [0.6, 0, 0.1, 1] })
            }}
          >
            <span>{apart ? '合起来' : '拆开看'}</span>
          </button>
        </div>
        <p className="hint">左右拖动 · 滚轮展卷</p>
      </div>
    </div>
  )
}

const css = `
.qls { background: #d9bd88; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.qls:active { cursor: grabbing; }
.qls canvas { display: block; }
.qls .overlay { transition: color .8s; }
.qls-copy { position: absolute; top: 84px; right: clamp(20px, 5vw, 76px); display: flex; flex-direction: row-reverse; gap: 22px; pointer-events: none !important; font-family: 'Songti SC', 'STSong', 'Noto Serif SC', 'SimSun', serif; isolation: isolate; }
.qls-copy h1, .qls-copy p { writing-mode: vertical-rl; margin: 0; }
.qls-copy h1 { font: 700 clamp(44px, 5vw, 70px)/1.1 'Songti SC', 'STSong', 'Noto Serif SC', 'SimSun', serif; letter-spacing: .12em; }
.qls-copy p { height: 15.5em; font-size: 17px; line-height: 2; letter-spacing: .12em; color: var(--fg); }
.qls-copy p b { display: inline-block; margin-bottom: .8em; padding: .5em .12em .42em; border-radius: 3px; background: #b8372a; color: #fff3e0; font-weight: 600; line-height: 1.3; }
.qls-soft { position: absolute; z-index: -1; inset: -70px -110px -90px -90px; background: radial-gradient(closest-side, var(--soft-bg) 0%, color-mix(in srgb, var(--soft-bg) 76%, transparent) 52%, transparent 100%); opacity: .82; transition: opacity .6s; }
.qls-how { position: absolute; right: clamp(24px, 5vw, 76px); bottom: 118px; width: min(380px, calc(100% - 48px)); pointer-events: none !important; }
.qls-how h2 { margin: 0; font: 600 clamp(26px, 3vw, 40px)/1.15 var(--display); letter-spacing: -.02em; }
.qls-how p { margin: 14px 0 0; font-size: 15px; line-height: 1.75; color: var(--fg-2); }
.qls-stops { position: absolute; left: 24px; bottom: 26px; display: flex; gap: 2px; padding: 0 6px; border-radius: 10px; background: color-mix(in srgb, var(--soft-bg) 62%, transparent); white-space: nowrap; transition: background .6s; }
.qls .hint { padding: 6px 9px; margin: 0 -9px -6px 0; border-radius: 10px; background: color-mix(in srgb, var(--soft-bg) 62%, transparent); }
.qls-stops button { flex: none; border: 0; background: none; padding: 8px 9px; font: 500 13px/1 var(--sans); color: var(--fg-2); opacity: .8; cursor: pointer; transition: opacity .3s, color .3s; }
.qls-stops button[aria-pressed='true'] { color: var(--fg); opacity: 1; box-shadow: inset 0 -2px 0 -0.5px #b8372a; }
@media (max-width: 760px) {
  .qls-copy { top: 72px; gap: 12px; }
  .qls-copy h1 { font-size: 38px; }
  .qls-copy p { font-size: 14px; }
  .qls-stops { left: 50%; transform: translateX(-50%); bottom: 76px; }
  .qls-stops button { padding: 8px 8px; }
  .qls-how { bottom: 124px; }
}
`
