import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { useScreenWarmup } from '../iso/isoWarmup'

/*
 * 会动的功能格 — an ordinary CSS grid with one transparent canvas on top. The camera is orthographic and one world unit is one
 * CSS pixel, so a group placed at the centre of a cell's rectangle simply sits on that cell; its shadow falls on an
 * invisible sheet at z = 0, which is the page. Things can lean out of their cell because nothing clips them.
 */

type Id = 'mail' | 'lock' | 'plane' | 'switch' | 'blocks' | 'dial'
type CellState = { hover: number; want: number; taps: number; x: number; y: number }
type Shared = Record<Id, CellState>
const IDS: Id[] = ['mail', 'lock', 'plane', 'switch', 'blocks', 'dial']

const box = (w: number, h: number, d: number, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, r)
const std = (color: string, roughness = 0.55, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
const smooth = (k: number) => k * k * (3 - 2 * k)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** out and a little past, then back */
const back = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2

/** the inside of a cell is drawn in units; `fit` of them span the cell's art area */
function Cell({ id, cells, fit, tilt, at = [0.5, 0.5], children }: { id: Id; cells: RefObject<Record<Id, HTMLElement | null>>; fit: [number, number]; tilt: [number, number]; at?: [number, number]; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const size = useThree((s) => s.size)
  const canvas = useThree((s) => s.gl.domElement)
  useFrame((_, dt) => {
    const el = cells.current[id]
    if (!el || !g.current || !inner.current) return
    const r = el.getBoundingClientRect()
    const c = canvas.getBoundingClientRect()
    g.current.visible = r.bottom > c.top - 80 && r.top < c.bottom + 80
    const s = Math.min(r.width / fit[0], r.height / fit[1])
    g.current.position.set(r.left - c.left + r.width * at[0] - size.width / 2, size.height / 2 - (r.top - c.top + r.height * at[1]), 0)
    g.current.scale.setScalar(s)
    const st = shared[id]
    st.hover = damp(st.hover, st.want, 7, dt)
    inner.current.rotation.x = tilt[0] - st.y * 0.16 * st.hover
    inner.current.rotation.y = tilt[1] + st.x * 0.22 * st.hover
  })
  return (
    <group ref={g}>
      <group ref={inner}>{children}</group>
    </group>
  )
}

const shared: Shared = Object.fromEntries(IDS.map((i) => [i, { hover: 0, want: 0, taps: 0, x: 0, y: 0 }])) as Shared
const m4 = new THREE.Matrix4()
const v3 = new THREE.Vector3()
const v3b = new THREE.Vector3()
const eu = new THREE.Euler()
const qu = new THREE.Quaternion()

/* ------------------------------------------------------------------ 1 · letters sort themselves */

const TRAY = ['#ff7d5c', '#f4b740', '#4f86e8']
const SHEETS = 15
function Mail() {
  const env = useRef<THREE.InstancedMesh>(null)
  const flap = useRef<THREE.InstancedMesh>(null)
  const seal = useRef<THREE.InstancedMesh>(null)
  const trays = useRef<(THREE.Group | null)[]>([])
  const clock = useRef(0)
  const hurry = useRef({ seen: 0, k: 0 })
  const M = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-0.62, 0.4)
    shape.lineTo(0, -0.08)
    shape.lineTo(0.62, 0.4)
    shape.closePath()
    return {
      body: box(1.3, 0.86, 0.07, 0.03),
      flap: new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }),
      seal: new THREE.CylinderGeometry(0.115, 0.115, 0.04, 28).rotateX(Math.PI / 2),
      paper: std('#fffaf0', 0.8),
      flapM: std('#efe4d0', 0.85),
      sealM: std('#ffffff', 0.5),
      tray: TRAY.map((c) => std(c, 0.5)),
      base: box(1.62, 0.12, 1.14, 0.05),
      wall: box(1.62, 0.66, 0.1, 0.045),
      side: box(0.1, 0.66, 1.14, 0.045),
    }
  }, [])
  useEffect(() => {
    for (let i = 0; i < SHEETS; i++) seal.current!.setColorAt(i, new THREE.Color(TRAY[(i * 2 + (i >> 2)) % 3]))
    seal.current!.instanceColor!.needsUpdate = true
  }, [])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const st = shared.mail
    if (st.taps !== hurry.current.seen) hurry.current = { seen: st.taps, k: 1 }
    hurry.current.k *= Math.exp(-dt * 1.1)
    clock.current += dt * (0.5 + st.hover * 0.5 + hurry.current.k * 3.2)
    const t = clock.current + 7
    for (let i = 0; i < SHEETS; i++) {
      // each sheet's life: in from the left, a pause while it is read, a hop into its tray, sinking as others land on it
      const u = (((t - i * 0.62) % (SHEETS * 0.62)) + SHEETS * 0.62) % (SHEETS * 0.62)
      const k = (i * 2 + (i >> 2)) % 3
      const tx = -0.35 + k * 1.86
      const fly = smooth(clamp01((u - 0.9) / 0.85))
      const come = smooth(clamp01(u / 0.9))
      const old = Math.max(0, u - 1.9)
      const fade = clamp01(1 - (u - (SHEETS * 0.62 - 1.2)) / 0.5)
      v3.set(-5.4 + come * 2.7 + (tx + 2.7) * fly, 1.0 * (1 - fly) + Math.sin(come * 9 + i) * 0.05 * (1 - fly) + Math.sin(fly * Math.PI) * 1.05 + fly * (-0.62 - Math.min(old * 0.075, 0.36)), 0.75 + Math.sin(fly * Math.PI) * 0.5 - fly * 0.35)
      eu.set(-fly * 1.42 - Math.sin(fly * Math.PI) * 0.7, (1 - come) * 0.8, (1 - come) * 0.5 + (hash(i) - 0.5) * 0.22 * fly)
      qu.setFromEuler(eu)
      v3b.setScalar(clamp01(u * 4) * fade * (1 - fly * 0.1))
      m4.compose(v3, qu, v3b)
      env.current!.setMatrixAt(i, m4)
      flap.current!.setMatrixAt(i, m4)
      seal.current!.setMatrixAt(i, m4)
    }
    for (const r of [env, flap, seal]) r.current!.instanceMatrix.needsUpdate = true
    trays.current.forEach((g, k) => {
      if (!g) return
      const near = ((t - 1.6) / 0.62) % 1
      g.position.y = -1.05 - (k === Math.floor((t - 1.6) / 0.62 + 300) % 3 ? Math.exp(-near * 6) * 0.05 : 0)
    })
  })
  return (
    <group position={[0.42, 0.12, 0.9]}>
      <instancedMesh ref={env} args={[M.body, M.paper, SHEETS]} castShadow receiveShadow frustumCulled={false} />
      <group>
        <instancedMesh ref={flap} args={[useMemo(() => M.flap.clone().translate(0, 0, 0.036), [M]), M.flapM, SHEETS]} frustumCulled={false} />
        <instancedMesh ref={seal} args={[useMemo(() => M.seal.clone().translate(0, 0, 0.055), [M]), M.sealM, SHEETS]} frustumCulled={false} />
      </group>
      {TRAY.map((_, k) => (
        <group key={k} ref={(g) => void (trays.current[k] = g)} position={[-0.35 + k * 1.86, -1.05, 0.35]}>
          <mesh geometry={M.base} material={M.tray[k]} castShadow receiveShadow />
          <mesh geometry={M.wall} material={M.tray[k]} position={[0, 0.3, -0.55]} castShadow receiveShadow />
          <mesh geometry={M.wall} material={M.tray[k]} position={[0, 0.14, 0.55]} scale={[1, 0.6, 1]} castShadow />
          <mesh geometry={M.side} material={M.tray[k]} position={[-0.78, 0.24, 0]} scale={[1, 0.86, 1]} castShadow receiveShadow />
          <mesh geometry={M.side} material={M.tray[k]} position={[0.78, 0.24, 0]} scale={[1, 0.86, 1]} castShadow receiveShadow />
        </group>
      ))}
    </group>
  )
}
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 3.7) * 43758.5453
  return s - Math.floor(s)
}

/* ------------------------------------------------------------------ 2 · a padlock */

function Lock() {
  const shackle = useRef<THREE.Group>(null)
  const all = useRef<THREE.Group>(null)
  const key = useRef<THREE.Group>(null)
  const s = useRef({ open: 0, turn: 0, shake: 0, seen: 0 })
  const M = useMemo(() => {
    const path = new THREE.CurvePath<THREE.Vector3>()
    path.add(new THREE.LineCurve3(new THREE.Vector3(-0.52, -0.5, 0), new THREE.Vector3(-0.52, 0.42, 0)))
    const arc = new THREE.EllipseCurve(0, 0.42, 0.52, 0.52, Math.PI, 0, true)
    path.add(new THREE.CatmullRomCurve3(arc.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, 0))))
    path.add(new THREE.LineCurve3(new THREE.Vector3(0.52, 0.42, 0), new THREE.Vector3(0.52, 0.02, 0)))
    return { tube: new THREE.TubeGeometry(path, 70, 0.135, 18), body: box(1.9, 1.5, 0.72, 0.26), gold: std('#f2b53c', 0.36, 0.1), steel: std('#e9e4da', 0.3, 0.15), dark: std('#4a3411', 0.7), key: std('#ffffff', 0.4) }
  }, [])
  useFrame((state, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const st = shared.lock
    const v = s.current
    if (st.taps !== v.seen) {
      v.seen = st.taps
      v.shake = 1
    }
    const locked = st.taps % 2 === 0
    v.open = damp(v.open, locked ? 0 : 1, locked ? 16 : 9, dt)
    v.turn = damp(v.turn, locked ? 0 : 1, 10, dt)
    v.shake = Math.max(0, v.shake - dt * 1.7)
    shackle.current!.position.y = 0.62 + v.open * 0.42
    shackle.current!.rotation.y = v.open * 0.5
    key.current!.rotation.z = -v.turn * Math.PI * 0.5
    all.current!.rotation.z = Math.sin(v.shake * 26) * v.shake * 0.1 + Math.sin(state.clock.elapsedTime * 0.9) * 0.025
    all.current!.position.y = -0.3 + Math.sin(state.clock.elapsedTime * 1.3) * 0.03
  })
  return (
    <group ref={all} position={[0, -0.3, 1]}>
      <group ref={shackle} position-y={0.62}>
        <mesh geometry={M.tube} material={M.steel} castShadow />
      </group>
      <mesh geometry={M.body} material={M.gold} castShadow receiveShadow />
      <group ref={key} position={[0, 0, 0.37]}>
        <mesh material={M.key} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.36, 0.36, 0.06, 40]} />
        </mesh>
        <mesh material={M.dark} position={[0, 0.07, 0.035]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.1, 0.1, 0.02, 24]} />
        </mesh>
        <mesh material={M.dark} position={[0, -0.08, 0.035]}>
          <boxGeometry args={[0.075, 0.26, 0.02]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ 3 · a paper plane that will not stay in */

const DASH = 26
function Plane() {
  const g = useRef<THREE.Group>(null)
  const tail = useRef<THREE.InstancedMesh>(null)
  const t = useRef(1.2)
  const push = useRef({ seen: 0, k: 0 })
  const M = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    // nose, two wing tips, tail of the keel, with the fold in the middle
    const n = [0, 0, -1.1]
    const l = [-0.82, 0.12, 0.72]
    const r = [0.82, 0.12, 0.72]
    const a = [-0.13, 0.08, 0.72]
    const b = [0.13, 0.08, 0.72]
    const k = [0, -0.4, 0.6]
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...n, ...l, ...a, ...n, ...a, ...k, ...n, ...k, ...b, ...n, ...b, ...r], 3))
    geo.computeVertexNormals()
    return {
      geo,
      paper: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide, flatShading: true }),
      dash: new THREE.CapsuleGeometry(0.028, 0.13, 4, 8),
      dashM: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }),
    }
  }, [])
  const P = useMemo(() => {
    const p = [new THREE.Vector3(), new THREE.Vector3()]
    const at = (u: number, o: THREE.Vector3) => o.set(Math.sin(u) * 1.75, Math.sin(u * 2 + 0.5) * 0.62 + 0.12, 0.85 + Math.cos(u) * 0.35)
    return { p, at }
  }, [])
  useFrame((_, raw) => {
    const st = shared.plane
    const dt = Math.min(raw, 1 / 30)
    if (st.taps !== push.current.seen) push.current = { seen: st.taps, k: 1 }
    push.current.k *= Math.exp(-dt * 1.4)
    t.current += dt * (0.85 + st.hover * 0.8 + push.current.k * 5)
    const u = t.current
    P.at(u, P.p[0])
    P.at(u + 0.05, P.p[1])
    g.current!.position.copy(P.p[0])
    m4.lookAt(P.p[0], P.p[1], v3.set(0, 1, 0))
    g.current!.quaternion.setFromRotationMatrix(m4)
    g.current!.rotateZ(-Math.cos(u) * 0.55 + 0.35)
    g.current!.rotateX(0.32)
    for (let i = 0; i < DASH; i++) {
      // dashes stay where they were dropped and thin out
      const step = 0.115
      const q = Math.floor(u / step) * step - i * step - 0.42
      P.at(q, P.p[0])
      P.at(q + 0.04, P.p[1])
      qu.setFromUnitVectors(v3.set(0, 1, 0), v3b.copy(P.p[1]).sub(P.p[0]).normalize())
      const life = 1 - (u - q) / (DASH * step + 0.42)
      m4.compose(P.p[0], qu, v3b.setScalar(Math.max(0.001, clamp01(life * 1.6))))
      tail.current!.setMatrixAt(i, m4)
    }
    tail.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <group ref={g}>
        <mesh geometry={M.geo} material={M.paper} castShadow scale={0.76} />
      </group>
      <instancedMesh ref={tail} args={[M.dash, M.dashM, DASH]} frustumCulled={false} />
    </>
  )
}

/* ------------------------------------------------------------------ 4 · a switch */

const DAY = new THREE.Color('#ffd35c')
const NIGHT = new THREE.Color('#eef1ff')
const TRACK_DAY = new THREE.Color('#7cc4ee')
const TRACK_NIGHT = new THREE.Color('#3a3f78')
function Switch() {
  const knob = useRef<THREE.Group>(null)
  const pits = useRef<THREE.Group>(null)
  const k = useRef(0)
  const M = useMemo(() => {
    const cap = (r: number, l: number, d: number) => {
      const s = new THREE.Shape()
      s.absarc(l / 2, 0, r, -Math.PI / 2, Math.PI / 2, false)
      s.absarc(-l / 2, 0, r, Math.PI / 2, -Math.PI / 2, false)
      return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 5, curveSegments: 40 })
    }
    return { rim: cap(0.92, 1.7, 0.3), bed: cap(0.68, 1.7, 0.02), white: std('#ffffff', 0.45), track: std('#7cc4ee', 0.6), knob: std('#ffd35c', 0.4), pit: std('#cfd6f2', 0.7) }
  }, [])
  useFrame((state, raw) => {
    const on = shared.switch.taps % 2
    k.current = damp(k.current, on, 9, Math.min(raw, 1 / 30))
    const v = k.current
    knob.current!.position.x = -0.85 + v * 1.7
    knob.current!.rotation.z = -v * Math.PI * 1.2
    knob.current!.position.z = 0.78 + Math.sin(v * Math.PI) * 0.25 + Math.sin(state.clock.elapsedTime * 1.6) * 0.03
    M.knob.color.lerpColors(DAY, NIGHT, v)
    M.track.color.lerpColors(TRACK_DAY, TRACK_NIGHT, v)
    pits.current!.scale.setScalar(Math.max(0.001, v))
  })
  return (
    <group position-z={0.2}>
      <mesh geometry={M.rim} material={M.white} castShadow receiveShadow />
      <mesh geometry={M.bed} material={M.track} position-z={0.32} receiveShadow />
      <group ref={knob} position={[-0.85, 0, 0.78]}>
        <mesh material={M.knob} castShadow>
          <sphereGeometry args={[0.62, 48, 32]} />
        </mesh>
        <group ref={pits}>
          {[
            [0.18, 0.2, 0.13],
            [-0.22, 0.05, 0.17],
            [0.12, -0.26, 0.1],
          ].map(([x, y, r]) => (
            <mesh key={x} material={M.pit} position={[x, y, Math.sqrt(0.62 ** 2 - x * x - y * y) - r * 0.12]} rotation={[-y * 1.7, x * 1.7, 0]} scale={[1, 1, 0.22]}>
              <sphereGeometry args={[r, 24, 16]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ 5 · blocks that rearrange */

const LAYOUTS: [number, number, number][][] = [
  // x, y, size
  [[-0.95, 0.5, 2], [0.95, 0.95, 1], [1.9, 0.95, 1], [0.95, 0, 1], [1.9, 0, 1], [-1.42, -0.95, 1], [-0.47, -0.95, 1], [1.42, -0.95, 1]],
  [[1.42, 0.5, 2], [-1.42, 0.95, 1], [-0.47, 0.95, 1], [-1.42, 0, 1], [-0.47, 0, 1], [0.95, -0.95, 1], [1.9, -0.95, 1], [-0.95, -0.95, 1]],
  [[0.0, -0.45, 2], [-1.42, 0.95, 1], [-0.47, 0.95, 1], [0.47, 0.95, 1], [1.42, 0.95, 1], [1.42, 0, 1], [-1.42, -0.95, 1], [-1.42, 0, 1]],
]
const BCOL = ['#7a5af0', '#ffd35c', '#ff8a5c', '#fff6ea', '#5ac8a8', '#ff8a5c', '#fff6ea', '#ffd35c']
function Blocks() {
  const refs = useRef<(THREE.Group | null)[]>([])
  const s = useRef({ n: 0, from: 0, t: 1, seen: 0, wait: 0 })
  const M = useMemo(() => ({ big: box(1.82, 1.82, 0.62, 0.2), small: box(0.86, 0.86, 0.62, 0.18), mats: BCOL.map((c) => std(c, 0.5)) }), [])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const v = s.current
    v.wait += dt * (1 + shared.blocks.hover)
    if (v.t >= 1 && (shared.blocks.taps !== v.seen || v.wait > 3.4)) {
      v.seen = shared.blocks.taps
      v.from = v.n
      v.n = (v.n + 1) % LAYOUTS.length
      v.t = 0
      v.wait = 0
    }
    v.t = Math.min(1, v.t + dt / 1.05)
    LAYOUTS[0].forEach((_, i) => {
      const g = refs.current[i]
      if (!g) return
      const a = LAYOUTS[v.from][i]
      const b = LAYOUTS[v.n][i]
      const k = clamp01(v.t * 1.55 - i * 0.07)
      const e = k < 1 ? back(smooth(k)) : 1
      const far = Math.hypot(b[0] - a[0], b[1] - a[1])
      g.position.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, 0.36 + Math.sin(k * Math.PI) * (0.45 + (i % 4) * 0.28) * Math.min(1, far))
      g.rotation.z = Math.sin(k * Math.PI) * (i % 2 ? 0.25 : -0.25) * Math.min(1, far)
    })
  })
  return (
    <group position-x={-0.22}>
      {BCOL.map((_, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)}>
          <mesh geometry={i ? M.small : M.big} material={M.mats[i]} castShadow receiveShadow />
        </group>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ 6 · a dial and what it says */

const TICKS = 25
const WARM = new THREE.Color('#ff7d5c')
const COLD = new THREE.Color('#d8d2c4')
function Dial() {
  const knob = useRef<THREE.Group>(null)
  const ticks = useRef<THREE.InstancedMesh>(null)
  const v = useRef({ a: 0.3, t: 0 })
  const M = useMemo(() => {
    const pts = [
      [0, 0.62], [0.7, 0.62], [0.84, 0.56], [0.9, 0.42], [0.98, 0], [0, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    return { knob: new THREE.LatheGeometry(pts.reverse(), 72).rotateX(Math.PI / 2), white: std('#fffdf8', 0.4), dot: std('#ff7d5c', 0.5), tick: box(0.09, 0.3, 0.12, 0.04), tickM: std('#ffffff', 0.6), c: new THREE.Color() }
  }, [])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const st = shared.dial
    const s = v.current
    s.t += dt
    // follows the pointer round when it is over the cell, otherwise breathes
    const idle = 0.5 + 0.34 * Math.sin(s.t * 0.7)
    const aim = clamp01(0.5 + Math.atan2(st.x, Math.max(-0.99, -st.y + 0.25)) / 4.4)
    s.a = damp(s.a, st.want ? aim : idle, st.want ? 9 : 2.5, dt)
    knob.current!.rotation.z = -(s.a - 0.5) * 4.4
    for (let i = 0; i < TICKS; i++) {
      const u = i / (TICKS - 1)
      const a = (u - 0.5) * 4.4
      const near = Math.exp(-(((u - s.a) * 11) ** 2))
      const r = 1.36 + near * 0.09
      m4.compose(v3.set(Math.sin(a) * r, Math.cos(a) * r, 0.08), qu.setFromEuler(eu.set(0, 0, -a)), v3b.set(1, 1 + near * 0.6, 1 + near * 2))
      ticks.current!.setMatrixAt(i, m4)
      ticks.current!.setColorAt(i, M.c.lerpColors(COLD, WARM, u <= s.a + 0.01 ? 1 : 0))
    }
    ticks.current!.instanceMatrix.needsUpdate = true
    ticks.current!.instanceColor!.needsUpdate = true
    const out = document.getElementById('bnt-deg')
    if (out) out.textContent = `每天 ${Math.max(1, Math.round(s.a * 24))} 条`
  })
  return (
    <group position-y={-0.12}>
      <instancedMesh ref={ticks} args={[M.tick, M.tickM, TICKS]} castShadow frustumCulled={false} />
      <group ref={knob}>
        <mesh geometry={M.knob} material={M.white} castShadow receiveShadow />
        <mesh material={M.dot} position={[0, 0.56, 0.62]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.085, 0.085, 0.05, 28]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ scene */

function Scene({ cells, onReady }: { cells: RefObject<Record<Id, HTMLElement | null>>; onReady: () => void }) {
  const size = useThree((s) => s.size)
  const sun = useRef<THREE.DirectionalLight>(null)
  useScreenWarmup(onReady)
  // the light covers whatever the canvas covers; sizes are pixels
  useEffect(() => {
    const l = sun.current!
    const w = size.width / 2 + 60
    const h = size.height / 2 + 60
    const r = Math.max(w, h)
    Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 3000 })
    l.shadow.camera.updateProjectionMatrix()
  }, [size])
  return (
    <>
      <hemisphereLight args={['#ffffff', '#eadfce', 1.65]} />
      <directionalLight ref={sun} position={[-300, 520, 1250]} intensity={1.9} color="#fff4e4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0012} shadow-normalBias={0.6} shadow-radius={5} />
      <mesh receiveShadow>
        <planeGeometry args={[size.width, size.height]} />
        <shadowMaterial color="#5b3f22" opacity={0.17} />
      </mesh>
      <Cell id="mail" cells={cells} fit={[7.9, 4]} tilt={[0.42, -0.24]}>
        <Mail />
      </Cell>
      <Cell id="lock" cells={cells} fit={[3.4, 3.2]} tilt={[0.12, -0.42]}>
        <Lock />
      </Cell>
      <Cell id="plane" cells={cells} fit={[3.5, 2.5]} tilt={[0.1, 0]}>
        <Plane />
      </Cell>
      <Cell id="switch" cells={cells} fit={[4.4, 2.7]} tilt={[-0.3, 0.3]}>
        <Switch />
      </Cell>
      <Cell id="blocks" cells={cells} fit={[6, 3.5]} tilt={[-0.42, 0.4]}>
        <Blocks />
      </Cell>
      <Cell id="dial" cells={cells} fit={[4.2, 3.5]} tilt={[-0.36, 0.26]}>
        <Dial />
      </Cell>
    </>
  )
}

const COPY: Record<Id, { t: string; d: string }> = {
  mail: { t: '信自己会分类', d: '账单、朋友、订阅各进各的盒子，你只看该看的。' },
  lock: { t: '钥匙在你手里', d: '端到端加密，点一下试试锁。' },
  plane: { t: '发出去就到', d: '全球平均 0.3 秒。' },
  switch: { t: '晚上不打扰', d: '拨一下，消息等到早上。' },
  blocks: { t: '桌面随你拼', d: '大块小块换着放，点一下换一种摆法。' },
  dial: { t: '吵一点还是静一点', d: '提醒的多少，拧到你舒服为止。' },
}

export default function LivingBento() {
  const cells = useRef<Record<Id, HTMLElement | null>>({} as Record<Id, HTMLElement | null>)
  const [night, setNight] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    IDS.forEach((i) => Object.assign(shared[i], { hover: 0, want: 0, taps: 0, x: 0, y: 0 }))
  }, [])
  const move = (id: Id) => (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    shared[id].want = 1
    shared[id].x = ((e.clientX - r.left) / r.width) * 2 - 1
    shared[id].y = -(((e.clientY - r.top) / r.height) * 2 - 1)
    if (id === 'dial') shared[id].y = -shared[id].y
  }
  return (
    <div className="stage bnt">
      <style>{css}</style>
      <div className="bnt-page">
        <header>
          <h1>一个安静的收件箱</h1>
          <p>每一格都在做它说的事。指一指，点一点。</p>
        </header>
        <div className="bnt-grid">
          {IDS.map((id, i) => (
            <motion.button
              key={id}
              className="bnt-cell"
              data-id={id}
              data-night={(id === 'switch' && night) || undefined}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 18 }}
              transition={{ duration: 0.6, delay: i * 0.05, ease: [0.23, 1, 0.32, 1] }}
              onPointerMove={move(id)}
              onPointerLeave={() => (shared[id].want = 0)}
              onClick={() => {
                shared[id].taps++
                if (id === 'switch') setNight(shared.switch.taps % 2 === 1)
              }}
            >
              <span className="bnt-art" ref={(n) => void (cells.current[id] = n)} />
              <span className="bnt-text">
                <b>
                  {COPY[id].t}
                  {id === 'dial' && <i id="bnt-deg" />}
                </b>
                <em>{id === 'switch' && night ? '嘘，早上八点再说。' : COPY[id].d}</em>
              </span>
            </motion.button>
          ))}
        </div>
      </div>
      <Canvas className="bnt-gl" flat orthographic shadows="percentage" dpr={[1, 2]} camera={{ position: [0, 0, 1000], near: 1, far: 2400, zoom: 1 }} gl={{ antialias: true, alpha: true }}>
        <Scene cells={cells} onReady={() => setReady(true)} />
      </Canvas>
    </div>
  )
}

const css = `
.bnt { background: #f1efe9; overflow: hidden auto; }
.bnt-gl { position: sticky !important; left: 0; bottom: 0; height: 100dvh !important; margin-top: -100dvh; pointer-events: none !important; z-index: 2; }
.bnt-gl * { pointer-events: none !important; }
.bnt-page { display: flex; flex-direction: column; justify-content: center; min-height: 100dvh; width: min(1240px, 100% - 64px); margin: 0 auto; padding: 72px 0 36px; }
.bnt-page header { display: flex; align-items: flex-end; justify-content: space-between; gap: 32px; margin-bottom: 26px; }
.bnt-page h1 { margin: 0; font: 600 clamp(34px, 4vw, 56px)/1.08 var(--display); letter-spacing: -.035em; }
.bnt-page header p { margin: 0 0 6px; font-size: 16px; color: var(--ink-2); }
.bnt-grid { display: grid; grid-template-columns: repeat(12, 1fr); grid-auto-rows: clamp(250px, 34vh, 340px); gap: 14px; }
.bnt-cell { position: relative; display: flex; flex-direction: column; grid-column: span 3; padding: 0; border: 0; border-radius: 26px; background: var(--c, #fff); color: #2a2520; font: inherit; text-align: left; cursor: pointer; transition: background .6s, color .6s; }
.bnt-cell:focus-visible { outline: 2px solid #2a2520; outline-offset: 3px; }
.bnt-cell[data-id='mail'] { grid-column: span 6; --c: #fbe3d3; }
.bnt-cell[data-id='lock'] { --c: #e6e2f6; }
.bnt-cell[data-id='plane'] { --c: #8cc5ea; }
.bnt-cell[data-id='switch'] { --c: #d9ecf4; }
.bnt-cell[data-id='switch'][data-night] { --c: #24274d; color: #eef0ff; }
.bnt-cell[data-id='blocks'] { grid-column: span 5; --c: #dcefe6; }
.bnt-cell[data-id='dial'] { grid-column: span 4; --c: #fdf6e6; }
.bnt-art { flex: 1; min-height: 0; }
.bnt-text { position: relative; z-index: 3; display: block; padding: 0 22px 20px; }
.bnt-text b { display: flex; justify-content: space-between; font-size: 19px; font-weight: 600; letter-spacing: -.01em; }
.bnt-text i { font-style: normal; font-weight: 500; font-size: 15px; font-variant-numeric: tabular-nums; }
.bnt-text em { display: block; margin-top: 4px; font-size: 14px; line-height: 1.55; opacity: .78; }
body.poster .bnt-page header { display: none; }
body.poster .bnt-page { width: 1216px; padding: 0; }
body.poster .bnt-grid { grid-auto-rows: 360px; }
@media (max-width: 1000px) { .bnt-cell, .bnt-cell[data-id] { grid-column: span 6; } .bnt-cell[data-id='mail'] { grid-column: span 12; } .bnt-cell[data-id='dial'] { grid-column: span 12; } }
@media (max-width: 760px) {
  .bnt-page { width: calc(100% - 32px); padding: 84px 0 24px; justify-content: flex-start; }
  .bnt-page header { display: block; margin-bottom: 20px; }
  .bnt-page header p { margin-top: 8px; font-size: 15px; }
  .bnt-grid { grid-auto-rows: 232px; gap: 10px; }
  .bnt-cell { border-radius: 22px; }
  .bnt-text { padding: 0 16px 15px; }
  .bnt-text b { font-size: 17px; }
  .bnt-text em { font-size: 13px; }
}
`
