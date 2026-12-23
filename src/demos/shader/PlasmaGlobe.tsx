import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { AnimatePresence, animate, motion, motionValue, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { SIMPLEX_3D } from './glsl'

/*
 * 等离子球 — every arc is a camera-facing ribbon whose path is computed in the vertex shader: it leaves the electrode,
 * wanders through simplex noise, bows upwards because hot gas rises, and lands on the glass. The CPU only moves the
 * landing points (repulsion, drift, attraction to a finger) and hands them over in a small float texture.
 */

const R = 1.5
const MAX = 34
const BRANCHES = 3
const SEGS = 72
const BG = '#07050e'

type GasId = 'xenon' | 'argon' | 'neon' | 'krypton'
type Gas = { id: GasId; label: string; note: string; inner: string; outer: string; haze: string }
const GASES: Gas[] = [
  { id: 'xenon', label: '氖氙', note: '最常见的配方：蓝紫的弧身，落点泛粉', inner: '#6a4dff', outer: '#ff4f9a', haze: '#4a1f9e' },
  { id: 'argon', label: '氩', note: '细而密的冷紫色，边缘发蓝', inner: '#3f6bff', outer: '#a98bff', haze: '#1c2f9a' },
  { id: 'neon', label: '氖', note: '霓虹灯的橙红，弧身更粗', inner: '#ff3d1f', outer: '#ffa24a', haze: '#8a2008' },
  { id: 'krypton', label: '氪', note: '偏绿的冷白，像极光', inner: '#1fd69a', outer: '#c4ffe6', haze: '#0b5a4a' },
]
const COUNTS = [
  { value: 12, label: '疏' },
  { value: 22, label: '中' },
  { value: 34, label: '密' },
]

type Ctl = {
  touch: { on: boolean; p: THREE.Vector3 }
  power: MotionValue<number>
  count: number
  gas: Gas
  lastUser: number
}

/* ------------------------------------------------------------------ arcs */

const ARC_VERT = /* glsl */ `
uniform sampler2D tArc;     // row 0: landing direction + intensity, row 1: seed, attraction, -, -
uniform float uTime;
uniform float uWidth;
attribute vec2 aId;         // arc, branch (0 = trunk)
varying float vT;
varying float vS;
varying float vI;
varying float vHot;
${SIMPLEX_3D}

vec3 path(float t, vec3 dir, float seed, float pull, float branch) {
  // the foot on the electrode sits a little off the landing direction, so arcs curve
  vec3 k = vec3(seed * 17.0, seed * 31.0, seed * 7.0);
  vec3 foot = normalize(dir + 0.75 * vec3(snoise(k + uTime * 0.11), snoise(k.yzx + uTime * 0.13), snoise(k.zxy - uTime * 0.12)));
  float s = t * t * (3.0 - 2.0 * t);
  vec3 d = normalize(mix(foot, dir, s));
  vec3 p = d * mix(0.2, ${(R * 0.985).toFixed(3)}, t);
  float env = sin(3.14159 * t);
  // slow billow travelling outwards, then a fine fast crackle
  vec3 q = d * 1.15 + k + vec3(0.0, 0.0, t * 1.7 - uTime * 0.55);
  p += vec3(snoise(q), snoise(q + 19.1), snoise(q + 47.7)) * env * (0.24 - 0.09 * pull);
  vec3 c = vec3(t * 9.0, seed * 50.0, uTime * 2.6);
  p += vec3(snoise(c), snoise(c + 7.7), snoise(c + 13.3)) * env * 0.032;
  p.y += env * 0.17 * (1.0 - abs(dir.y)) * (1.0 - 0.5 * pull);
  if (branch > 0.5) {
    // a branch leaves the trunk part-way and lands nearby
    float b0 = 0.42 + 0.17 * branch;
    float u = clamp((t - b0) / (1.0 - b0), 0.0, 1.0);
    vec3 bk = k + branch * 5.3;
    vec3 off = vec3(snoise(bk + uTime * 0.23), snoise(bk.yzx - uTime * 0.2), snoise(bk.zxy + uTime * 0.21));
    p += off * u * u * 0.55 + vec3(snoise(c * 1.3 + 3.0), snoise(c * 1.3 + 9.0), snoise(c * 1.3 + 21.0)) * u * 0.05;
  }
  float l = length(p);
  return p * min(1.0, ${(R * 0.985).toFixed(3)} / l);
}

void main() {
  vec4 a = texture2D(tArc, vec2((aId.x + 0.5) / ${MAX.toFixed(1)}, 0.25));
  vec4 b = texture2D(tArc, vec2((aId.x + 0.5) / ${MAX.toFixed(1)}, 0.75));
  float branch = aId.y;
  float t0 = branch > 0.5 ? 0.42 + 0.17 * branch : 0.0;
  float t = mix(t0, 1.0, position.x);
  vec3 dir = normalize(a.xyz);
  vec3 p = path(t, dir, b.x, b.y, branch);
  // central difference over a longish step: the crackle must not flip the ribbon's side vector
  vec3 p1 = path(max(t - 0.02, t0), dir, b.x, b.y, branch);
  vec3 p2 = path(min(t + 0.02, 1.0), dir, b.x, b.y, branch);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec4 mv1 = modelViewMatrix * vec4(p1, 1.0);
  vec4 mv2 = modelViewMatrix * vec4(p2, 1.0);
  vec2 tan2 = normalize(mv2.xy / -mv2.z - mv1.xy / -mv1.z + 1e-6);
  float flick = 0.82 + 0.18 * snoise(vec3(uTime * 7.0, b.x * 90.0, branch));
  vI = a.w * flick * (branch > 0.5 ? 0.42 * smoothstep(0.0, 0.12, position.x) : 1.0);
  // gathered arcs share their first stretch: without this the bundle burns out near the electrode
  vI *= mix(1.0, (0.2 + 0.6 * smoothstep(0.15, 0.6, t) - 0.35 * smoothstep(0.7, 1.0, t)) * (branch > 0.5 ? 0.3 : 1.0), b.y);
  // … and again when the bundle points straight at the viewer
  vec3 dv = normalize(mat3(modelViewMatrix) * dir);
  vI *= 1.0 - 0.6 * b.y * smoothstep(0.55, 1.0, dv.z);
  float w = uWidth * (branch > 0.5 ? 0.55 : 1.0) * (0.75 + 0.45 * b.y);
  w *= 1.0 + 0.7 * smoothstep(0.9, 1.0, t) + 0.5 * (1.0 - smoothstep(0.0, 0.15, t));
  mv.xy += vec2(-tan2.y, tan2.x) * position.y * w;
  vT = t;
  vS = position.y;
  vHot = b.y;
  gl_Position = projectionMatrix * mv;
}`
const ARC_FRAG = /* glsl */ `
uniform vec3 uInner;
uniform vec3 uOuter;
uniform float uPower;
varying float vT;
varying float vS;
varying float vI;
varying float vHot;
void main() {
  float s = vS * vS;
  float edge = 1.0 - smoothstep(0.7, 1.0, abs(vS));
  float core = exp(-s * 230.0);
  float mid = exp(-s * 38.0);
  float halo = exp(-s * 5.0) * edge;
  vec3 tint = mix(uInner, uOuter, smoothstep(0.35, 1.0, vT));
  vec3 col = tint * (halo * 0.13 + mid * 0.75) + mix(tint, vec3(1.0), 0.72) * core * (1.1 + vHot * 0.2);
  gl_FragColor = vec4(col * vI * uPower, 1.0);
}`

/** where an arc meets the glass it spreads into a soft patch */
const SPOT_VERT = /* glsl */ `
uniform sampler2D tArc;
attribute float aArc;
varying vec2 vUv;
varying float vI;
void main() {
  vec4 a = texture2D(tArc, vec2((aArc + 0.5) / ${MAX.toFixed(1)}, 0.25));
  vec4 b = texture2D(tArc, vec2((aArc + 0.5) / ${MAX.toFixed(1)}, 0.75));
  vec3 n = normalize(a.xyz);
  vec3 u = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(n, u);
  float s = 0.2 + 0.12 * b.y;
  vUv = position.xy;
  vI = a.w * (1.0 - 0.8 * b.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(n * ${(R * 0.99).toFixed(3)} + (u * position.x + v * position.y) * s, 1.0);
}`
const SPOT_FRAG = /* glsl */ `
uniform vec3 uOuter;
uniform float uPower;
varying vec2 vUv;
varying float vI;
void main() {
  float d = dot(vUv, vUv);
  float a = (exp(-d * 9.0) * 0.55 + exp(-d * 60.0)) * 0.7 * (1.0 - smoothstep(0.7, 1.0, d));
  gl_FragColor = vec4(uOuter * a * vI * uPower, 1.0);
}`

const GLASS_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vW;
void main() {
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const GLASS_FRAG = /* glsl */ `
uniform vec3 uHaze;
uniform vec3 uOuter;
uniform vec3 uTouch;
uniform float uTouchOn;
uniform float uPower;
varying vec3 vN;
varying vec3 vW;
float panel(vec3 r, vec3 c, vec3 u, vec3 v, vec2 s, float soft) {
  float k = dot(r, c);
  if (k <= 0.0) return 0.0;
  vec3 p = r / k - c;
  vec2 q = abs(vec2(dot(p, u), dot(p, v))) - s;
  return (1.0 - smoothstep(-soft, soft, max(q.x, q.y)));
}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  float nv = max(dot(n, v), 0.0);
  float f = 0.03 + 0.97 * pow(1.0 - nv, 4.0);
  vec3 r = reflect(-v, n);
  vec3 col = uHaze * (0.10 * nv + 0.55 * pow(1.0 - nv, 2.2)) * uPower;
  // a tall softbox on the left and a faint strip on the right
  vec3 c1 = normalize(vec3(-0.75, 0.5, 0.55));
  vec3 u1 = normalize(cross(c1, vec3(0.0, 1.0, 0.0)));
  col += vec3(0.62, 0.70, 1.0) * panel(r, c1, u1, cross(u1, c1), vec2(0.12, 0.40), 0.13) * 0.09;
  vec3 c2 = normalize(vec3(0.9, 0.15, 0.1));
  vec3 u2 = normalize(cross(c2, vec3(0.0, 1.0, 0.0)));
  col += vec3(1.0, 0.75, 0.85) * panel(r, c2, u2, cross(u2, c2), vec2(0.05, 0.6), 0.05) * 0.10;
  col += vec3(0.30, 0.34, 0.55) * f * 0.55;
  // the glass lights up under a fingertip
  float d = distance(normalize(vW), uTouch);
  col += mix(uOuter, vec3(1.0), 0.25) * (exp(-d * d * 60.0) * 0.22 + smoothstep(0.02, 0.0, abs(d - 0.16)) * 0.22) * uTouchOn * uPower;
  gl_FragColor = vec4(col, 1.0);
}`

const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _c = new THREE.Color()

type Arc = { d: THREE.Vector3; v: THREE.Vector3; i: number; life: number; pull: number; seed: number }

function Globe({ ctl }: { ctl: Ctl }) {
  const light = useRef<THREE.PointLight>(null)
  const core = useRef<THREE.Mesh>(null)

  const S = useMemo(() => {
    const data = new Float32Array(MAX * 2 * 4)
    const tex = new THREE.DataTexture(data, MAX, 2, THREE.RGBAFormat, THREE.FloatType)
    const gas = ctl.gas
    const shared = {
      tArc: { value: tex },
      uTime: { value: 0 },
      uInner: { value: new THREE.Color(gas.inner) },
      uOuter: { value: new THREE.Color(gas.outer) },
      uHaze: { value: new THREE.Color(gas.haze) },
      uPower: { value: 1 },
    }
    const strip = new THREE.InstancedBufferGeometry()
    const pos: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= SEGS; i++) {
      pos.push(i / SEGS, -1, 0, i / SEGS, 1, 0)
      if (i < SEGS) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    strip.setIndex(idx)
    const ids: number[] = []
    for (let a = 0; a < MAX; a++) for (let b = 0; b < BRANCHES; b++) ids.push(a, b)
    strip.setAttribute('aId', new THREE.InstancedBufferAttribute(new Float32Array(ids), 2))
    const spot = new THREE.InstancedBufferGeometry()
    spot.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    spot.setIndex([0, 1, 2, 0, 2, 3])
    spot.setAttribute('aArc', new THREE.InstancedBufferAttribute(Float32Array.from({ length: MAX }, (_, i) => i), 1))
    const add = (vertexShader: string, fragmentShader: string, extra: Record<string, THREE.IUniform> = {}, side: THREE.Side = THREE.DoubleSide) =>
      new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, ...extra }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side })
    const arcs: Arc[] = Array.from({ length: MAX }, (_, i) => {
      const y = 1 - ((i + 0.5) / MAX) * 2
      const a = i * 2.39996
      const r = Math.sqrt(1 - y * y)
      return { d: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), v: new THREE.Vector3(), i: 0, life: Math.random() * 6, pull: 0, seed: (i * 0.6180339) % 1 }
    })
    return {
      data,
      tex,
      shared,
      strip,
      spot,
      arcs,
      arcMat: add(ARC_VERT, ARC_FRAG, { uWidth: { value: 0.13 } }),
      spotMat: add(SPOT_VERT, SPOT_FRAG),
      glassMat: add(GLASS_VERT, GLASS_FRAG, { uTouch: { value: new THREE.Vector3(0, 0, 1) }, uTouchOn: { value: 0 } }, THREE.FrontSide),
      t: 0,
      ghost: 0,
      touchOn: 0,
      warmed: false,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(
    () => () => {
      S.tex.dispose()
      S.strip.dispose()
      S.spot.dispose()
      for (const m of [S.arcMat, S.spotMat, S.glassMat]) m.dispose()
    },
    [S],
  )

  const step = (dt: number) => {
    S.t += dt
    const { touch } = ctl
    // nobody around: an invisible fingertip visits now and then
    let on = touch.on
    if (!on && (POSTER || performance.now() - ctl.lastUser > 5000)) {
      S.ghost += dt
      const c = POSTER ? 3 : S.ghost % 11
      if (c > 2 && c < 7.5) {
        on = true
        const a = POSTER ? 0.75 : S.ghost * 0.42 + 0.4
        _a.set(Math.sin(a) * 0.8, 0.28 + 0.42 * Math.sin(S.ghost * 0.53), Math.abs(Math.cos(a)) * 0.8 + 0.25).normalize()
        touch.p.lerp(_a, 1 - Math.exp(-dt * 5)).normalize()
      }
    } else if (touch.on) S.ghost = 0
    S.touchOn += ((on ? 1 : 0) - S.touchOn) * (1 - Math.exp(-dt * 7))

    const n = ctl.count
    // the arcs nearest the finger answer it; a few always stay free
    const gather = Math.round(n * 0.62)
    const order = S.arcs.map((_, i) => i).slice(0, n)
    if (on) order.sort((p, q) => S.arcs[q].d.dot(touch.p) + S.arcs[q].pull * 0.6 - S.arcs[p].d.dot(touch.p) - S.arcs[p].pull * 0.6)
    const chosen = new Uint8Array(MAX)
    if (on) for (let k = 0; k < gather; k++) chosen[order[k]] = 1

    for (let i = 0; i < MAX; i++) {
      const a = S.arcs[i]
      const pulled = chosen[i] === 1
      a.pull += ((pulled ? 1 : 0) - a.pull) * (1 - Math.exp(-dt * (pulled ? 5 : 2.4)))
      a.life -= dt
      // forces on the landing point, along the glass
      _a.set(0, 0, 0)
      for (let j = 0; j < n; j++) {
        if (j === i) continue
        _b.subVectors(a.d, S.arcs[j].d)
        const l2 = _b.lengthSq() + 0.004
        _a.addScaledVector(_b, (0.055 * (1 - 0.97 * Math.min(a.pull, S.arcs[j].pull))) / l2)
      }
      const w = S.t * 0.35 + a.seed * 40
      _a.x += Math.sin(w * 1.3 + a.seed * 9) * 0.55
      _a.y += Math.sin(w * 1.1 + 2) * 0.4 + 0.24
      _a.z += Math.cos(w * 0.9 + a.seed * 5) * 0.55
      if (a.pull > 0.01) {
        // gather into a loose ring under the fingertip
        const g = i * 2.4 + S.t * 1.4
        const s = 0.05 + 0.055 * ((i * 7) % 5) * 0.4
        _b.set(Math.cos(g) * s, Math.sin(g) * s, Math.sin(g * 1.7) * s).add(touch.p).sub(a.d)
        _a.multiplyScalar(1 - a.pull * 0.9).addScaledVector(_b, 46 * a.pull)
      }
      a.v.addScaledVector(_a, dt)
      a.v.multiplyScalar(Math.exp(-dt * (2.2 + 8 * a.pull)))
      a.d.addScaledVector(a.v, dt).normalize()
      // free arcs that climbed to the top, or are simply old, die and strike again lower down
      if (a.pull < 0.1 && ((a.d.y > 0.93 && a.life < 3) || a.life < 0)) {
        a.life = 4 + Math.random() * 7
        const y = Math.random() * 1.5 - 0.95
        const th = Math.random() * Math.PI * 2
        const r = Math.sqrt(Math.max(0, 1 - y * y))
        a.d.set(Math.cos(th) * r, y, Math.sin(th) * r)
        a.v.set(0, 0, 0)
        a.i = 0
      }
      const want = i < n ? (on ? (pulled ? 0.62 : 0.42) : 0.85) * (0.75 + 0.5 * a.seed) : 0
      a.i += (want - a.i) * (1 - Math.exp(-dt * 6))
      const k = i * 4
      S.data[k] = a.d.x
      S.data[k + 1] = a.d.y
      S.data[k + 2] = a.d.z
      S.data[k + 3] = a.i
      const k2 = (MAX + i) * 4
      S.data[k2] = a.seed
      S.data[k2 + 1] = a.pull
    }
    S.tex.needsUpdate = true
  }

  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    if (!S.warmed) {
      S.warmed = true
      for (let i = 0; i < 90; i++) step(1 / 30)
    }
    step(dt)
    const u = S.shared
    const k = 1 - Math.exp(-dt * 3.5)
    u.uInner.value.lerp(_c.set(ctl.gas.inner), k)
    u.uOuter.value.lerp(_c.set(ctl.gas.outer), k)
    u.uHaze.value.lerp(_c.set(ctl.gas.haze), k)
    u.uTime.value = S.t
    const p = ctl.power.get()
    u.uPower.value = p
    S.glassMat.uniforms.uTouch.value.copy(ctl.touch.p)
    S.glassMat.uniforms.uTouchOn.value = S.touchOn
    const flick = 0.9 + 0.1 * Math.sin(S.t * 31) * Math.sin(S.t * 17)
    if (light.current) {
      light.current.color.copy(u.uInner.value).lerp(u.uOuter.value, 0.45)
      light.current.intensity = 15 * p * flick
      // the light leans towards wherever the arcs are going
      light.current.position.copy(ctl.touch.p).multiplyScalar(0.7 * S.touchOn)
    }
    if (core.current) (core.current.material as THREE.MeshBasicMaterial).color.copy(u.uInner.value).lerp(_c.set('#ffffff'), 0.35).multiplyScalar(0.9 * p * flick)
  })

  const move = (e: ThreeEvent<PointerEvent>) => {
    ctl.lastUser = performance.now()
    ctl.touch.on = true
    ctl.touch.p.copy(e.object.worldToLocal(_a.copy(e.point))).normalize()
  }
  const leave = () => {
    ctl.touch.on = false
    animate(ctl.power, 1, { type: 'spring', stiffness: 90, damping: 16 })
  }

  return (
    <group>
      <pointLight ref={light} decay={1.6} distance={16} />
      <mesh ref={core}>
        <sphereGeometry args={[0.21, 40, 28]} />
        <meshBasicMaterial toneMapped={false} />
      </mesh>
      <mesh position-y={-0.92}>
        <cylinderGeometry args={[0.085, 0.13, 1.45, 24]} />
        <meshStandardMaterial color="#1b1726" roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh geometry={S.strip} material={S.arcMat} frustumCulled={false} renderOrder={1} />
      <mesh geometry={S.spot} material={S.spotMat} frustumCulled={false} renderOrder={2} />
      <mesh
        material={S.glassMat}
        renderOrder={3}
        onPointerMove={move}
        onPointerDown={(e) => {
          move(e)
          animate(ctl.power, 1.5, { type: 'spring', stiffness: 240, damping: 15 })
        }}
        onPointerUp={(e) => {
          animate(ctl.power, 1, { type: 'spring', stiffness: 90, damping: 16 })
          if (e.pointerType !== 'mouse') leave()
        }}
        onPointerOut={leave}
      >
        <sphereGeometry args={[R, 96, 64]} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ stand + table */

function Stand() {
  const G = useMemo(() => {
    const v = (a: [number, number][]) => a.map(([x, y]) => new THREE.Vector2(x, y))
    return {
      body: new THREE.LatheGeometry(
        v([
          [0, -1.33],
          [0.6, -1.34],
          [0.66, -1.36],
          [0.7, -1.43],
          [0.7, -1.52],
          [0.78, -1.66],
          [0.98, -1.95],
          [1.06, -2.12],
          [1.08, -2.24],
          [1.04, -2.3],
          [0, -2.3],
        ]),
        96,
      ),
    }
  }, [])
  return (
    <group>
      <mesh geometry={G.body}>
        <meshStandardMaterial color="#15121d" roughness={0.34} metalness={0.25} side={THREE.DoubleSide} />
      </mesh>
      <mesh position-y={-1.47} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.705, 0.028, 16, 120]} />
        <meshStandardMaterial color="#cdbfe6" roughness={0.22} metalness={0.85} />
      </mesh>
      <mesh position={[0, -2.02, 1.01]} rotation-x={-0.55}>
        <cylinderGeometry args={[0.1, 0.1, 0.05, 32]} />
        <meshStandardMaterial color="#2a2438" roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position-y={-2.3} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[14, 96]} />
        <meshStandardMaterial color="#2a2433" roughness={0.42} metalness={0.1} />
      </mesh>
    </group>
  )
}

function Rig() {
  const px = useRef(0)
  const py = useRef(0)
  const { width, height } = useThree((s) => s.size)
  useFrame(({ camera, pointer }, dt) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = width < 760
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 3)
    px.current += ((POSTER ? 0 : pointer.x) - px.current) * k
    py.current += ((POSTER ? 0 : pointer.y) - py.current) * k
    const d = 9 * Math.max(1, (mobile ? 0.62 : 1.15) / (width / height))
    const a = px.current * 0.16
    cam.position.set(Math.sin(a) * d, 0.75 + py.current * 0.35, Math.cos(a) * d)
    cam.lookAt(0, -0.42, 0)
    cam.setViewOffset(width, height, mobile || POSTER ? 0 : -0.19 * width, (POSTER ? 0 : mobile ? 0.15 : 0.02) * height, width, height)
  })
  return null
}

/* ------------------------------------------------------------------ page */

export default function PlasmaGlobe() {
  const [gas, setGas] = useState<GasId>('xenon')
  const [count, setCount] = useState(22)
  const ctl = useMemo<Ctl>(
    () => ({ touch: { on: false, p: new THREE.Vector3(0.6, 0.35, 0.72).normalize() }, power: motionValue(1), count: 22, gas: GASES[0], lastUser: -3500 }),
    [],
  )
  const g = GASES.find((x) => x.id === gas)!
  useEffect(() => {
    ctl.gas = g
    // re-strike: a short surge when the gas changes
    ctl.power.set(0.35)
    const a = animate(ctl.power, 1, { type: 'spring', stiffness: 130, damping: 11 })
    return () => a.stop()
  }, [ctl, g])
  useEffect(() => void (ctl.count = count), [ctl, count])

  return (
    <div className="stage plg" style={{ background: BG }}>
      <style>{css}</style>
      <Canvas dpr={[1, 2]} camera={{ fov: 32, near: 0.5, far: 60 }} gl={{ antialias: false, alpha: false }} onCreated={({ scene }) => {
        scene.background = new THREE.Color(BG)
        scene.fog = new THREE.Fog(BG, 9, 20)
      }}>
        <Rig />
        <directionalLight position={[-5, 5, 5]} intensity={0.5} color="#b8c4ff" />
        <directionalLight position={[5, 1, -4]} intensity={0.55} color="#ffb7d4" />
        <Globe ctl={ctl} />
        <Stand />
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.62} luminanceThreshold={0.34} luminanceSmoothing={0.35} radius={0.72} />
        </EffectComposer>
      </Canvas>

      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <p className="kicker">
            <i style={{ background: g.outer, boxShadow: `0 0 12px ${g.outer}` }} />
            Plasma globe
          </p>
          <h1>
            手贴上来，
            <br />
            电弧就找过来
          </h1>
          <p>球里是低压稀有气体。高频高压把它击穿成一根根电弧，热气托着它们往上飘；手指让玻璃那一侧更容易导电，电弧便聚成一束。按住会更亮。</p>
          <div className="plg-note">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={gas}
                initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }}
                transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
              >
                <i style={{ background: `linear-gradient(90deg, ${g.inner}, ${g.outer})` }} />
                {g.note}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="dock">
          <Seg items={GASES.map((x) => ({ value: x.id, label: x.label }))} value={gas} onChange={setGas} />
          <span className="dock-sep" />
          <span className="plg-lbl">电弧</span>
          <Seg items={COUNTS} value={count} onChange={setCount} />
        </div>
        <p className="hint">指向玻璃球 · 按住加压</p>
      </div>
    </div>
  )
}

const css = `
.plg canvas { display: block; touch-action: none; }
.plg .hero-copy { pointer-events: none; }
.plg .scrim { --soft-bg: ${BG}; }
.plg-note { min-height: 24px; }
.plg-note p { display: flex; align-items: center; gap: 12px; margin-top: 22px; font-size: 13.5px; color: var(--fg); }
.plg-note i { flex: none; width: 44px; height: 3px; border-radius: 2px; }
.plg-lbl { font: 500 12px/1 var(--sans); color: var(--fg-2); margin: 0 2px 0 8px; white-space: nowrap; }
@media (max-width: 760px) {
  .plg .hero-copy h1 { font-size: 32px; }
  .plg .hero-copy > p:not(.kicker) { display: none; }
  .plg-note p { margin-top: 14px; }
  .plg .dock .seg { padding: 0 11px; }
}
`
