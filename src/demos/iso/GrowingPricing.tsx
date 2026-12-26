import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { animate, AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from './isoWarmup'

/*
 * 会长高的价格 — a pricing section where the head count is a building. One floor seats sixteen; people come in from the street,
 * take the lift on the left and walk along the front of their floor to a free desk. What a plan includes is something
 * you can point at: hovering a line in the list drops a marker on the matching object.
 */

const MAX = 160
const PER = 16
const FLOORS = MAX / PER
const FH = 1.5 // floor height
const W = 8.8
const D = 3.2

type PlanId = 'hut' | 'house' | 'tower'
type FeatId = 'board' | 'books' | 'gate' | 'vault' | 'bench' | 'booth' | 'camera' | 'dish'
const PLANS: { id: PlanId; name: string; upTo: number; price: number; jump: number; feats: [FeatId, string][] }[] = [
  { id: 'hut', name: '小屋', upTo: 5, price: 0, jump: 4, feats: [['board', '一块共用白板'], ['books', '三个月历史记录']] },
  { id: 'house', name: '小楼', upTo: 60, price: 39, jump: 28, feats: [['gate', '一个账号进门'], ['vault', '每小时自动备份'], ['bench', '邀请外部伙伴']] },
  { id: 'tower', name: '大楼', upTo: MAX, price: 69, jump: 120, feats: [['booth', '专属顾问'], ['camera', '操作全程可查'], ['dish', '独立机房']] },
]
const tierOf = (n: number) => PLANS.findIndex((p) => n <= p.upTo)
const floorsOf = (n: number) => Math.max(1, Math.ceil(n / PER))

/** things the building reads every frame */
type Live = { n: number; tier: number; point: FeatId | null }

const C = {
  slab: '#f7f5f0', wall: '#e4e8f2', side: '#d5dbea', glass: '#a9c4ea', desk: '#e9c79b', screen: '#39415c', grass: '#bfd9a8', path: '#efe9dc', road: '#c9cedb', blue: '#4f6bed', roof: '#e8795a', trunk: '#8c6a4f', leaf: '#7fb27a', dark: '#3a4058', white: '#ffffff',
}
const SHIRTS = ['#4f6bed', '#ff8a5c', '#f4b740', '#3fa38a', '#c65f8d', '#7a5af0', '#e8573f', '#5aa9d6']
const lam = (color: string) => new THREE.MeshLambertMaterial({ color })
const unit = new THREE.BoxGeometry(1, 1, 1)
const m4 = new THREE.Matrix4()
const v3 = new THREE.Vector3()
const s3 = new THREE.Vector3()
const q0 = new THREE.Quaternion()
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
const hash = (n: number) => {
  const s = Math.sin(n * 91.7 + 1.3) * 43758.5453
  return s - Math.floor(s)
}

const seatOf = (i: number) => {
  const f = Math.floor(i / PER)
  // the front row fills first, starting from the lift; both rows sit close to the open side, or the floor above hides them
  const k = i % PER
  const row = k < 8 ? 0 : 1
  return { f, x: -3.55 + (k % 8) * 1.0, z: row ? 0.02 : 1.22 }
}
const LIFT_X = -5.15
const LIFT_Z = 1.0
const AISLE = 0.55

function Building({ live }: { live: RefObject<Live> }) {
  const slabs = useRef<THREE.InstancedMesh>(null)
  const backs = useRef<THREE.InstancedMesh>(null)
  const sides = useRef<THREE.InstancedMesh>(null)
  const panes = useRef<THREE.InstancedMesh>(null)
  const posts = useRef<THREE.InstancedMesh>(null)
  const desks = useRef<THREE.InstancedMesh>(null)
  const screens = useRef<THREE.InstancedMesh>(null)
  const bodies = useRef<THREE.InstancedMesh>(null)
  const heads = useRef<THREE.InstancedMesh>(null)
  const flat = useRef<THREE.Group>(null)
  const gable = useRef<THREE.Group>(null)
  const shaft = useRef<THREE.Mesh>(null)
  const cabin = useRef<THREE.Mesh>(null)
  const dish = useRef<THREE.Group>(null)
  const s = useRef({ k: new Float32Array(FLOORS), v: new Float32Array(FLOORS), p: new Float32Array(MAX), top: FH, lift: 0, hut: 1, dish: 0, first: true })
  const M = useMemo(() => {
    const roof = new THREE.Shape()
    roof.moveTo(-D / 2 - 0.35, 0)
    roof.lineTo(0, 1.75)
    roof.lineTo(D / 2 + 0.35, 0)
    roof.closePath()
    return {
      slab: lam(C.slab), wall: lam(C.wall), side: lam(C.side), pane: lam(C.glass), post: lam('#ffffff'), desk: lam(C.desk), screen: lam(C.screen), skin: lam('#f1cda9'), shirt: lam('#ffffff'), roof: lam(C.roof), blue: lam(C.blue), leaf: lam(C.leaf), dark: lam(C.dark),
      shaft: new THREE.MeshLambertMaterial({ color: '#9fbdf0', transparent: true, opacity: 0.38, depthWrite: false }),
      gable: new THREE.ExtrudeGeometry(roof, { depth: W + 0.5, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-W / 2 - 0.25, 0, 0),
      body: new THREE.CapsuleGeometry(0.17, 0.26, 4, 12),
      head: new THREE.SphereGeometry(0.155, 16, 12),
    }
  }, [])
  useEffect(() => {
    const c = new THREE.Color()
    for (let i = 0; i < MAX; i++) bodies.current!.setColorAt(i, c.set(SHIRTS[Math.floor(hash(i) * SHIRTS.length)]))
    for (let i = 0; i < MAX; i++) heads.current!.setColorAt(i, c.set(['#f1cda9', '#e2b188', '#c98f66', '#8a5f45'][Math.floor(hash(i + 400) * 4)]))
    bodies.current!.instanceColor!.needsUpdate = true
    heads.current!.instanceColor!.needsUpdate = true
  }, [])

  useFrame((state, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const st = s.current
    const { n, tier } = live.current
    const want = floorsOf(n)
    const t = state.clock.elapsedTime
    const jump = POSTER && st.first
    let here = 0
    for (let i = 0; i < MAX; i++) if (st.p[i] > 0) here = i + 1

    // floors land one after another, and only leave once the last person is out
    for (let f = 0; f < FLOORS; f++) {
      const on = f < want || here > f * PER
      const ok = f === 0 || (on ? st.k[f - 1] > 0.75 : true)
      if (jump) st.k[f] = f < want ? 1 : 0
      else if (on && ok) {
        st.v[f] += ((1 - st.k[f]) * 210 - st.v[f] * 19) * dt
        st.k[f] += st.v[f] * dt
      } else if (!on && (f === FLOORS - 1 || st.k[f + 1] < 0.4)) {
        st.v[f] = 0
        st.k[f] = Math.max(0, st.k[f] - dt * 5)
      }
    }
    let top = 0
    for (let f = 0; f < FLOORS; f++) top += clamp01(st.k[f]) * FH
    st.top = top

    let d = 0
    for (let f = 0; f < FLOORS; f++) {
      const k = st.k[f]
      const seen = k > 0.02 ? 1 : 0.0001
      const y = f * FH + (1 - k) * 2.6
      const g = seen * Math.min(1, 0.55 + k * 0.45)
      const put = (r: RefObject<THREE.InstancedMesh | null>, i: number, x: number, yy: number, z: number, sx: number, sy: number, sz: number) => {
        m4.compose(v3.set(x * g, y + yy, z * g), q0, s3.set(sx * g, sy * g, sz * g))
        r.current!.setMatrixAt(i, m4)
      }
      put(slabs, f, 0, 0.06, 0, W, 0.12, D)
      put(backs, f, 0, FH / 2 + 0.06, -D / 2 + 0.06, W, FH - 0.12, 0.12)
      put(sides, f, -W / 2 + 0.06, FH / 2 + 0.06, 0, 0.12, FH - 0.12, D)
      for (let w = 0; w < 5; w++) put(panes, f * 5 + w, -3.5 + w * 1.75, FH / 2 + 0.16, -D / 2 + 0.135, 1.15, 0.62, 0.04)
      put(posts, f * 3, W / 2 - 0.07, FH / 2 + 0.06, D / 2 - 0.07, 0.12, FH - 0.12, 0.12)
      put(posts, f * 3 + 1, W / 2 - 0.07, FH / 2 + 0.06, -D / 2 + 0.07, 0.12, FH - 0.12, 0.12)
      put(posts, f * 3 + 2, 0, FH / 2 + 0.06, D / 2 - 0.07, 0.12, FH - 0.12, 0.12)
      for (let i = 0; i < PER; i++, d++) {
        const seat = seatOf(d)
        put(desks, d, seat.x, 0.4, seat.z - 0.36, 0.78, 0.07, 0.42)
        put(screens, d, seat.x, 0.58, seat.z - 0.46, 0.4, 0.27, 0.045)
      }
    }
    for (const r of [slabs, backs, sides, panes, posts, desks, screens]) r.current!.instanceMatrix.needsUpdate = true

    // people
    let queue = 0
    for (let i = 0; i < MAX; i++) if (i < n ? st.p[i] < 1 : st.p[i] > 0) queue++
    const pace = dt * (0.42 + Math.min(1.5, queue * 0.014))
    let liftY = 0
    let riders = 0
    for (let i = 0; i < MAX; i++) {
      const seat = seatOf(i)
      let p = st.p[i]
      if (jump) p = i < n ? 1 : 0
      else if (i < n) {
        const free = i === 0 || st.p[i - 1] > 0.035
        if (p > 0 || (free && st.k[seat.f] > 0.9)) p = Math.min(1, p + pace)
      } else if (p > 0) p = Math.max(0, p - pace * 1.6)
      st.p[i] = p
      const y = seat.f * FH + 0.12
      // street → lift → up → along the front → desk
      let x = 0
      let yy = 0
      let z = 0
      let walk = 1
      if (p < 0.34) {
        const k = p / 0.34
        x = 7.4 + (LIFT_X - 7.4) * k
        z = k < 0.86 ? 5.0 : 5.0 + (LIFT_Z - 5.0) * ((k - 0.86) / 0.14)
      } else if (p < 0.5) {
        const k = (p - 0.34) / 0.16
        x = LIFT_X
        z = LIFT_Z
        yy = y * k * k * (3 - 2 * k)
        walk = 0
        liftY += yy
        riders++
      } else if (p < 0.92) {
        const k = (p - 0.5) / 0.42
        x = LIFT_X + (seat.x - LIFT_X) * k
        z = LIFT_Z + (AISLE - LIFT_Z) * Math.min(1, k * 5)
        yy = y
      } else {
        const k = (p - 0.92) / 0.08
        x = seat.x
        z = AISLE + (seat.z - AISLE) * k
        yy = y
        walk = 1 - k
      }
      const sit = p >= 1
      const hop = walk > 0 && !sit ? Math.abs(Math.sin(p * 70 + i)) * 0.09 * walk : 0
      const nod = sit ? Math.sin(t * (1.2 + hash(i) * 1.4) + i * 1.7) * 0.018 : 0
      const big = p <= 0 ? 0.0001 : Math.min(1, p * 30)
      const low = sit ? 0.26 : 0.32
      m4.compose(v3.set(x, yy + low + hop, z), q0, s3.setScalar(big))
      bodies.current!.setMatrixAt(i, m4)
      m4.compose(v3.set(x, yy + low + 0.42 + hop + nod, z), q0, s3.setScalar(big))
      heads.current!.setMatrixAt(i, m4)
    }
    bodies.current!.instanceMatrix.needsUpdate = true
    heads.current!.instanceMatrix.needsUpdate = true

    st.lift = damp(st.lift, riders ? liftY / riders : 0, riders ? 14 : 2, dt)
    cabin.current!.position.y = st.lift + 0.52
    shaft.current!.scale.y = top + 0.5
    shaft.current!.position.y = (top + 0.5) / 2
    // a pitched roof while it is still a hut
    st.hut = jump ? (tier === 0 ? 1 : 0) : damp(st.hut, tier === 0 ? 1 : 0, 9, dt)
    gable.current!.position.y = top + 0.02 + (1 - st.hut) * 1.6
    gable.current!.scale.setScalar(Math.max(0.0001, st.hut < 0.03 ? 0 : st.hut))
    flat.current!.position.y = top
    flat.current!.scale.setScalar(Math.max(0.0001, 1 - st.hut))
    st.dish = jump ? (tier > 1 ? 1 : 0) : damp(st.dish, tier > 1 ? 1 : 0, 7, dt)
    dish.current!.scale.setScalar(Math.max(0.0001, st.dish))
    dish.current!.children[1].rotation.y = t * 0.5
    st.first = false
  })
  const I = { frustumCulled: false, castShadow: true, receiveShadow: true } as const
  return (
    <>
      <instancedMesh ref={slabs} args={[unit, M.slab, FLOORS]} {...I} />
      <instancedMesh ref={backs} args={[unit, M.wall, FLOORS]} {...I} />
      <instancedMesh ref={sides} args={[unit, M.side, FLOORS]} {...I} />
      <instancedMesh ref={panes} args={[unit, M.pane, FLOORS * 5]} frustumCulled={false} />
      <instancedMesh ref={posts} args={[unit, M.post, FLOORS * 3]} {...I} />
      <instancedMesh ref={desks} args={[unit, M.desk, MAX]} {...I} />
      <instancedMesh ref={screens} args={[unit, M.screen, MAX]} frustumCulled={false} castShadow />
      <instancedMesh ref={bodies} args={[M.body, M.shirt, MAX]} {...I} />
      <instancedMesh ref={heads} args={[M.head, M.shirt, MAX]} {...I} />
      <mesh ref={cabin} geometry={unit} material={M.blue} position={[LIFT_X, 0.5, LIFT_Z - 0.32]} scale={[0.86, 0.96, 0.12]} />
      <mesh ref={shaft} geometry={unit} material={M.shaft} position={[LIFT_X, 1, LIFT_Z]} scale={[1.1, 1, 1.1]} renderOrder={5} />
      <group ref={gable}>
        <mesh geometry={M.gable} material={M.roof} castShadow />
        <mesh geometry={unit} material={M.slab} position={[2.6, 1.3, -0.7]} scale={[0.55, 1.5, 0.55]} castShadow />
      </group>
      <group ref={flat}>
        <mesh geometry={unit} material={M.slab} position-y={0.07} scale={[W + 0.24, 0.14, D + 0.24]} castShadow receiveShadow />
        {[
          [0, D / 2 + 0.06, W + 0.24, 0.12],
          [0, -D / 2 - 0.06, W + 0.24, 0.12],
        ].map(([x, z, w, dd]) => (
          <mesh key={z} geometry={unit} material={M.slab} position={[x, 0.24, z]} scale={[w, 0.24, dd]} castShadow />
        ))}
        {[-1, 1].map((k) => (
          <mesh key={k} geometry={unit} material={M.slab} position={[k * (W / 2 + 0.06), 0.24, 0]} scale={[0.12, 0.24, D + 0.24]} castShadow />
        ))}
        {[-3.4, -2.3, -1.2].map((x, i) => (
          <mesh key={x} material={M.leaf} position={[x, 0.42, i % 2 ? 0.5 : -0.5]} castShadow>
            <sphereGeometry args={[0.38 + (i % 2) * 0.1, 18, 12]} />
          </mesh>
        ))}
        <group ref={dish} position={[2.6, 0.14, 0]}>
          <mesh geometry={unit} material={M.dark} position={[-0.75, 0.42, -0.2]} scale={[1.1, 0.84, 1.5]} castShadow />
          <group position={[0.75, 0, 0]}>
            <mesh material={M.slab} position-y={0.45} castShadow>
              <cylinderGeometry args={[0.07, 0.1, 0.9, 10]} />
            </mesh>
            <mesh material={M.blue} position-y={1.05} rotation-x={0.9} castShadow>
              <sphereGeometry args={[0.56, 28, 12, 0, Math.PI * 2, 0, 1.15]} />
            </mesh>
          </group>
        </group>
      </group>
    </>
  )
}

const PLACE: Record<FeatId, [number, number, number]> = {
  board: [2.6, 0, 2.5],
  books: [-3.2, 0, 2.5],
  gate: [LIFT_X, 0, 2.75],
  vault: [6.1, 0, 0.2],
  bench: [2.9, 0, 3.35],
  booth: [-1.3, 0, 3.2],
  camera: [5.2, 0, 2.6],
  dish: [2.6, 0, 0],
}
const TALL: Record<FeatId, number> = { board: 1.75, books: 1.3, gate: 1.6, vault: 1.5, bench: 1.3, booth: 2.2, camera: 2.4, dish: 1.9 }
const TIER: Record<FeatId, number> = { board: 0, books: 0, gate: 1, vault: 1, bench: 1, booth: 2, camera: 2, dish: 2 }

function Person({ x = 0, z = 0, shirt, children }: { x?: number; z?: number; shirt: string; children?: React.ReactNode }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.32} castShadow>
        <capsuleGeometry args={[0.17, 0.26, 4, 12]} />
        <meshLambertMaterial color={shirt} />
      </mesh>
      <mesh position-y={0.74} castShadow>
        <sphereGeometry args={[0.155, 16, 12]} />
        <meshLambertMaterial color="#f1cda9" />
      </mesh>
      {children}
    </group>
  )
}

function Yard({ live }: { live: RefObject<Live> }) {
  const items = useRef<Partial<Record<FeatId, THREE.Group | null>>>({})
  const size = useRef<Record<string, number>>({})
  const mark = useRef<THREE.Group>(null)
  const eye = useRef<THREE.Group>(null)
  const lamp = useRef<THREE.MeshBasicMaterial>(null)
  const top = useRef(FH)
  const m = useRef({ k: 0, at: new THREE.Vector3(), id: null as FeatId | null })
  const M = useMemo(() => Object.fromEntries(Object.entries(C).map(([k, v]) => [k, lam(v)])) as Record<keyof typeof C, THREE.MeshLambertMaterial>, [])
  const ground = useMemo(() => new RoundedBoxGeometry(14.6, 0.5, 9.4, 4, 0.25), [])
  useFrame((state, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const { tier, point, n } = live.current
    const t = state.clock.elapsedTime
    for (const id of Object.keys(PLACE) as FeatId[]) {
      const g = items.current[id]
      if (!g) continue
      const k = (size.current[id] = POSTER ? (tier >= TIER[id] ? 1 : 0) : damp(size.current[id] ?? 0, tier >= TIER[id] ? 1 : 0, 8, dt))
      const pulse = point === id ? 1 + Math.sin(t * 7) * 0.05 : 1
      g.scale.setScalar(Math.max(0.0001, k * pulse))
    }
    if (eye.current) eye.current.rotation.y = Math.sin(t * 0.8) * 0.9 - 0.4
    if (lamp.current) lamp.current.color.set(Math.sin(t * 4) > 0 ? '#5ff0a0' : '#1f7a58')
    top.current = damp(top.current, floorsOf(n) * FH, 6, dt)
    const s = m.current
    if (point) {
      if (s.id !== point && s.k < 0.05) s.at.set(...PLACE[point])
      s.id = point
      v3.set(...PLACE[point])
      v3.y = TALL[point] + (point === 'dish' ? top.current : 0)
      s.at.lerp(v3, 1 - Math.exp(-dt * 12))
    }
    s.k = damp(s.k, point ? 1 : 0, 12, dt)
    mark.current!.position.copy(s.at)
    mark.current!.position.y += 0.35 + Math.abs(Math.sin(t * 3.4)) * 0.28
    mark.current!.scale.setScalar(Math.max(0.0001, s.k))
  })
  const it = (id: FeatId) => ({ ref: (g: THREE.Group | null) => void (items.current[id] = g), position: PLACE[id] })
  const B = ({ m: mat, p, s }: { m: keyof typeof C; p: [number, number, number]; s: [number, number, number] }) => <mesh geometry={unit} material={M[mat]} position={p} scale={s} castShadow receiveShadow />
  return (
    <>
      <mesh geometry={ground} material={M.grass} position={[0.4, -0.26, 1.2]} receiveShadow />
      <B m="path" p={[0.4, -0.005, 5.0]} s={[14.1, 0.03, 1.2]} />
      <B m="path" p={[LIFT_X, 0, 3.0]} s={[1.3, 0.03, 3]} />
      <B m="slab" p={[0, 0, 0]} s={[W + 0.5, 0.05, D + 0.5]} />
      {([[6.5, -2.3, 1], [-6.2, -2.4, 0.85], [6.6, 3.3, 0.75], [-6.35, 3.6, 0.6], [0.6, 3.5, 0.5]] as const).map(([x, z, k]) => (
        <group key={x} position={[x, 0, z]} scale={k}>
          <mesh material={M.trunk} position-y={0.45} castShadow>
            <cylinderGeometry args={[0.11, 0.14, 0.9, 8]} />
          </mesh>
          <mesh material={M.leaf} position-y={1.55} castShadow>
            <sphereGeometry args={[0.86, 20, 14]} />
          </mesh>
          <mesh material={M.leaf} position={[0.2, 2.25, 0.1]} castShadow>
            <sphereGeometry args={[0.55, 18, 12]} />
          </mesh>
        </group>
      ))}
      <group {...it('board')}>
        <B m="white" p={[0, 0.95, 0]} s={[1.7, 1.05, 0.08]} />
        <B m="dark" p={[-0.7, 0.3, 0]} s={[0.07, 0.6, 0.07]} />
        <B m="dark" p={[0.7, 0.3, 0]} s={[0.07, 0.6, 0.07]} />
        <B m="blue" p={[-0.42, 1.1, 0.05]} s={[0.5, 0.36, 0.03]} />
        <B m="roof" p={[0.32, 1.18, 0.05]} s={[0.62, 0.08, 0.03]} />
        <B m="road" p={[0.32, 0.98, 0.05]} s={[0.62, 0.06, 0.03]} />
        <B m="road" p={[0.2, 0.8, 0.05]} s={[0.38, 0.06, 0.03]} />
      </group>
      <group {...it('books')}>
        <B m="desk" p={[0, 0.5, -0.1]} s={[1.5, 1.0, 0.3]} />
        {(['blue', 'roof', 'leaf', 'white', 'dark', 'blue', 'white', 'roof'] as const).map((c, i) => (
          <B key={i} m={c} p={[-0.55 + (i % 4) * 0.34, i < 4 ? 0.74 : 0.28, 0.05]} s={[0.24, 0.34, 0.1]} />
        ))}
      </group>
      <group {...it('gate')}>
        <B m="blue" p={[-0.62, 0.62, 0]} s={[0.16, 1.24, 0.2]} />
        <B m="blue" p={[0.62, 0.62, 0]} s={[0.16, 1.24, 0.2]} />
        <B m="blue" p={[0, 1.24, 0]} s={[1.4, 0.18, 0.2]} />
      </group>
      <group {...it('vault')}>
        <B m="dark" p={[0, 0.55, 0]} s={[1.0, 1.1, 1.2]} />
        <mesh position={[0, 0.8, 0.62]}>
          <boxGeometry args={[0.6, 0.09, 0.03]} />
          <meshBasicMaterial ref={lamp} color="#5ff0a0" />
        </mesh>
        <B m="road" p={[0, 0.45, 0.61]} s={[0.72, 0.3, 0.04]} />
      </group>
      <group {...it('bench')}>
        <B m="desk" p={[0, 0.3, 0]} s={[1.7, 0.09, 0.5]} />
        <B m="dark" p={[-0.65, 0.13, 0]} s={[0.08, 0.26, 0.4]} />
        <B m="dark" p={[0.65, 0.13, 0]} s={[0.08, 0.26, 0.4]} />
        <group position-y={0.16}>
          <Person x={-0.4} shirt="#f4b740" />
          <Person x={0.35} shirt="#3fa38a" />
        </group>
      </group>
      <group {...it('booth')}>
        <B m="white" p={[0, 0.36, 0.25]} s={[1.3, 0.72, 0.4]} />
        <B m="blue" p={[0, 0.76, 0.25]} s={[1.44, 0.09, 0.54]} />
        <mesh material={M.trunk} position={[0, 0.95, -0.3]}>
          <cylinderGeometry args={[0.035, 0.035, 1.9, 8]} />
        </mesh>
        <mesh material={M.roof} position={[0, 1.85, -0.1]} castShadow>
          <coneGeometry args={[1.0, 0.48, 8]} />
        </mesh>
        <group position={[0.1, 0.16, -0.15]}>
          <Person shirt="#ffffff" />
        </group>
      </group>
      <group {...it('camera')}>
        <mesh material={M.white} position-y={1.0} castShadow>
          <cylinderGeometry args={[0.05, 0.07, 2.0, 10]} />
        </mesh>
        <group ref={eye} position-y={2.05}>
          <B m="white" p={[0, 0, 0.12]} s={[0.26, 0.26, 0.6]} />
          <B m="dark" p={[0, 0, 0.44]} s={[0.18, 0.18, 0.06]} />
        </group>
      </group>
      <group ref={mark}>
        <mesh rotation-x={Math.PI}>
          <coneGeometry args={[0.24, 0.5, 20]} />
          <meshBasicMaterial color="#ff6b4a" />
        </mesh>
      </group>
    </>
  )
}

/** a flatter and more frontal view than true isometric, to look in under the ceilings; backs away as the building grows, and keeps its foot on the same line of the screen */
const YAW = 0.54
const PITCH = 0.45
function Rig({ live }: { live: RefObject<Live> }) {
  const h = useRef(-1)
  useFrame(({ camera, size }, dt) => {
    const cam = camera as THREE.OrthographicCamera
    const goal = floorsOf(live.current.n) * FH
    h.current = h.current < 0 || POSTER ? goal : damp(h.current, goal, 2.6, Math.min(dt, 1 / 30))
    const H = h.current
    const { width: w, height: vh } = size
    const small = w < 760
    // screen extents of the plot and the tower, in world units
    const wide = 18.2
    const tall = Math.max(9.6, 5.4 + H * 0.9 + 2.2)
    const room = small ? { x: 0, y: 64, w, h: vh * 0.45 } : POSTER ? { x: 0, y: 30, w, h: vh - 60 } : { x: w * 0.39, y: 76, w: w * 0.6, h: vh - 110 }
    cam.zoom = Math.min(room.w / wide, room.h / tall)
    const foot = 3.9 // the plot's nearest corner, below its centre
    cam.position.set(0.4 + 60 * Math.sin(YAW), 60 * Math.tan(PITCH), 1.2 + 60 * Math.cos(YAW))
    cam.lookAt(0.4, 0, 1.2)
    const cx = room.x + room.w / 2
    const cy = room.y + room.h - foot * cam.zoom - (room.h - tall * cam.zoom) * 0.42
    cam.setViewOffset(w, vh, w / 2 - cx, vh / 2 - cy, w, vh)
    cam.updateProjectionMatrix()
  })
  return null
}

function Scene({ live, onReady }: { live: RefObject<Live>; onReady: () => void }) {
  const size = useThree((s) => s.size)
  useScreenWarmup(onReady)
  void size
  return (
    <>
      <hemisphereLight args={['#ffffff', '#b9c3d8', 2.1]} />
      <directionalLight position={[-9, 22, 15]} intensity={2.1} color="#fff2df" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={17} shadow-camera-bottom={-12} shadow-camera-far={60} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-radius={3} />
      <Rig live={live} />
      <Building live={live} />
      <Yard live={live} />
    </>
  )
}

/* ------------------------------------------------------------------ the numbers */

function Roll({ value }: { value: number }) {
  const text = value.toLocaleString('en-US')
  return (
    <span className="gpr-roll" aria-label={text}>
      <AnimatePresence initial={false} mode="popLayout">
        {[...text].map((c, i) => {
          const key = text.length - i // digits keep their identity from the right
          return (
            <motion.span key={key} aria-hidden layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              {/\d/.test(c) ? (
                <motion.i initial={false} animate={{ y: `${-c * 10}%` }} transition={{ type: 'spring', stiffness: 170, damping: 22, delay: (text.length - i) * 0.012 }}>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                    <b key={d}>{d}</b>
                  ))}
                </motion.i>
              ) : (
                <b>{c}</b>
              )}
            </motion.span>
          )
        })}
      </AnimatePresence>
    </span>
  )
}

// the slider spends half its length on the first forty people
const toN = (v: number) => Math.max(1, Math.round(1 + (MAX - 1) * Math.pow(v / 1000, 1.9)))
const toV = (n: number) => 1000 * Math.pow((n - 1) / (MAX - 1), 1 / 1.9)

export default function GrowingPricing() {
  const [v, setV] = useState(toV(POSTER ? 76 : 3))
  const [yearly, setYearly] = useState<'m' | 'y'>('m')
  const [point, setPoint] = useState<FeatId | null>(null)
  const n = toN(v)
  const tier = tierOf(n)
  const plan = PLANS[tier]
  const live = useRef<Live>({ n, tier, point })
  live.current.n = n
  live.current.tier = tier
  live.current.point = point
  const move = useRef<{ stop: () => void } | null>(null)
  const slide = (to: number, duration: number, delay = 0) => {
    move.current?.stop()
    move.current = animate(vRef.current, toV(to), { duration, delay, ease: [0.4, 0, 0.2, 1], onUpdate: setV })
  }
  const vRef = useRef(v)
  vRef.current = v
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (POSTER || !ready) return
    slide(22, 2.6, 0.9)
    return () => move.current?.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const each = yearly === 'y' ? Math.round(plan.price * 0.8) : plan.price
  const total = each * n
  const list = PLANS.slice(0, tier + 1).flatMap((p) => p.feats)
  return (
    <div className="stage gpr">
      <style>{css}</style>
      <Canvas flat orthographic shadows="percentage" dpr={[1, 2]} camera={{ near: 1, far: 220 }} gl={{ antialias: true, alpha: true }}>
        <Scene live={live} onReady={() => setReady(true)} />
      </Canvas>
      <div className="overlay">
        <div className="gpr-copy">
          <h1>来几个人，付几个人的钱</h1>
          <div className="gpr-count">
            <label htmlFor="gpr-n">一起用的人</label>
            <b>
              {n}
              {n === MAX && '+'}
            </b>
          </div>
          <input id="gpr-n" type="range" min={0} max={1000} value={v} style={{ '--v': `${v / 10}%` } as React.CSSProperties} aria-valuetext={`${n} 人`} onChange={(e) => (move.current?.stop(), setV(+e.target.value))} />
          <div className="gpr-price">
            <span>¥</span>
            <Roll value={total} />
            <em>
              每月
              <br />
              {plan.price ? `每人 ¥${each}` : '五人以内免费'}
            </em>
          </div>
          <ul onPointerLeave={() => setPoint(null)}>
            <AnimatePresence initial={false}>
              {list.map(([id, t]) => (
                <motion.li key={id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                  <button data-on={point === id || undefined} onPointerEnter={(e) => e.pointerType === 'mouse' && setPoint(id)} onFocus={() => setPoint(id)} onBlur={() => setPoint(null)} onClick={() => setPoint(id)}>
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                      <path d="m2.5 7.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {t}
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
        <div className="dock">
          <Seg<PlanId> value={plan.id} onChange={(id) => slide(PLANS.find((p) => p.id === id)!.jump, 1.6)} items={PLANS.map((p) => ({ value: p.id, label: p.name }))} />
          <span className="dock-sep" />
          <Seg<'m' | 'y'> value={yearly} onChange={setYearly} items={[{ value: 'm', label: '按月付' }, { value: 'y', label: '按年付省两成' }]} />
        </div>
      </div>
    </div>
  )
}

const css = `
.gpr { background: linear-gradient(180deg, #eef1f7, #dfe4ee); }
.gpr-copy { position: absolute; left: clamp(24px, 6vw, 96px); top: 50%; width: min(400px, 34vw); transform: translateY(-54%); }
.gpr-copy h1 { margin: 0 0 34px; font: 600 clamp(34px, 3.7vw, 52px)/1.14 var(--display); letter-spacing: -.035em; color: #1f2438; text-wrap: balance; }
.gpr-count { display: flex; align-items: baseline; justify-content: space-between; color: #525a75; font-size: 15px; }
.gpr-count b { font: 600 22px/1 var(--display); color: #1f2438; font-variant-numeric: tabular-nums; }
.gpr-copy input { appearance: none; -webkit-appearance: none; display: block; width: 100%; height: 32px; margin: 4px 0 0; background: none; cursor: grab; }
.gpr-copy input:active { cursor: grabbing; }
.gpr-copy input::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: linear-gradient(90deg, #4f6bed var(--v), #c5ccdc var(--v)); }
.gpr-copy input::-moz-range-track { height: 6px; border-radius: 3px; background: linear-gradient(90deg, #4f6bed var(--v), #c5ccdc var(--v)); }
.gpr-copy input::-webkit-slider-thumb { -webkit-appearance: none; width: 26px; height: 26px; margin-top: -10px; border: 0; border-radius: 50%; background: #fff; box-shadow: 0 0 0 2px #4f6bed, 0 4px 10px rgba(40,56,120,.25); }
.gpr-copy input::-moz-range-thumb { width: 26px; height: 26px; border: 0; border-radius: 50%; background: #fff; box-shadow: 0 0 0 2px #4f6bed, 0 4px 10px rgba(40,56,120,.25); }
.gpr-copy input:focus-visible { outline: none; }
.gpr-copy input:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 2px #fff, 0 0 0 5px #4f6bed; }
.gpr-price { display: flex; align-items: flex-end; margin-top: 22px; color: #1f2438; font: 600 64px/1 var(--display); letter-spacing: -.04em; }
.gpr-price > span:first-child { align-self: flex-start; margin: 7px 5px 0 0; font-size: 26px; }
.gpr-price em { margin: 0 0 6px 14px; font: 400 14px/1.5 var(--sans); letter-spacing: 0; color: #525a75; }
.gpr-roll { display: inline-flex; height: 1.16em; margin-bottom: -.16em; overflow: hidden; font-variant-numeric: tabular-nums; }
.gpr-roll > span { display: inline-block; height: 1em; }
.gpr-roll > span > b { margin: 0 .03em 0 -.05em; }
.gpr-roll > span:has(> i) { overflow: hidden; }
.gpr-roll i { display: block; font-style: normal; }
.gpr-roll b { display: block; height: 1em; font-weight: 600; }
.gpr-copy ul { display: grid; grid-template-columns: 1fr 1fr; align-content: start; gap: 2px 8px; min-height: 150px; margin: 24px 0 0 -10px; padding: 0; list-style: none; }
.gpr-copy li button { display: flex; align-items: center; gap: 9px; width: 100%; height: 36px; padding: 0 10px; border: 0; border-radius: 10px; background: none; color: #343b56; font: 400 15px/1 var(--sans); text-align: left; white-space: nowrap; cursor: pointer; transition: background .15s; }
.gpr-copy li button[data-on] { background: #fff; }
.gpr-copy li svg { flex: none; color: #4f6bed; }
.gpr-copy li button[data-on] svg { color: #ff6b4a; }
@media (max-width: 760px) {
  .gpr-copy { top: auto; bottom: 82px; left: 24px; width: calc(100% - 48px); transform: none; }
  .gpr-copy h1 { margin-bottom: 12px; font-size: 26px; }
  .gpr-price { margin-top: 8px; font-size: 48px; }
  .gpr-price > span:first-child { font-size: 20px; }
  .gpr-copy ul { min-height: 134px; margin-top: 10px; gap: 0 4px; }
  .gpr-copy li button { height: 33px; font-size: 14px; }
  .gpr .seg { padding: 0 11px; }
}
`
