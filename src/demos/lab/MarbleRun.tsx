import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { BALL, BELLS, LIFT_TOP, LIFT_X, createTrack, railGeometry, sample, stepBalls, type Ball, type Gate, type Leg, type LegId, type Track } from './marbleTrack'
import { createSynth, type Synth } from './musicBoxCore'
import { STUDIO, useStudioStart, type Softbox } from './studioEnv'

/*
 * 滚珠轨道 — marbleTrack holds the curve and the physics; here it becomes wire. The rails, ties and posts are generated
 * from the same samples the balls roll on, and each hanging bar rings when a ball passes it.
 */

const BG = '#e7ecef'
const MAX = 16
const RAIL: Record<LegId, string> = { main: '#f2f4f6', loop: '#ff5f3d', bells: '#2d6cdf', tail: '#f2f4f6' }
const BELL_HEX = ['#ff5f3d', '#ff8b34', '#f7b52c', '#8dbb45', '#2fae8f', '#2d9bd8', '#3f6be0', '#8156d8']
const SCALE = [5, 7, 8, 10, 12, 14, 15, 17] // teeth of the music box: a pentatonic climb
const BALL_HEX = ['#ff5f3d', '#ffffff', '#ffffff', '#2d6cdf', '#ffffff', '#f7b52c', '#ffffff', '#ffffff', '#2fae8f', '#ffffff', '#ffffff', '#8156d8', '#ffffff', '#ffffff', '#ff8b34', '#ffffff']

type View = 'all' | 'follow'
type Ctl = {
  track: Track
  balls: Ball[]
  gate: { mode: Gate; to: 'loop' | 'bells' }
  view: MotionValue<number>
  spin: MotionValue<number>
  slow: MotionValue<number>
  ring: Float32Array
  synth: Synth | null
  sound: boolean
}

const ENV: Softbox[] = [
  ...STUDIO,
  { pos: [0, 1, 10], size: [26, 12], intensity: 0.45, color: '#eef3f6' },
  { pos: [0, 1, -10], size: [26, 12], intensity: 0.4, color: '#e4ebf0' },
  { pos: [10, 1, 0], size: [26, 12], intensity: 0.36, color: '#eef3f6' },
  { pos: [-10, 1, 0], size: [26, 12], intensity: 0.4, color: '#e4ebf0' },
  { pos: [0, 9, 0], size: [20, 20], intensity: 0.5, color: '#ffffff' },
]

const _p = new THREE.Vector3()
const _t = new THREE.Vector3()
const _u = new THREE.Vector3()
const _b = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3(1, 1, 1)
const _c = new THREE.Color()
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const _r = new THREE.Quaternion()
const _w = new THREE.Vector3()

/** two caps and a band, so a rolling ball can be seen rolling */
function ballTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 256, 128)
  g.fillStyle = '#5b6672'
  for (const x of [0, 128]) {
    g.beginPath()
    g.ellipse(x + 32, 64, 13, 15, 0, 0, Math.PI * 2)
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

type Bar = { m: THREE.Matrix4 }

/** ties under the rails, and posts wherever there is free air down to the base */
function framework(track: Track) {
  const ties: Bar[] = []
  const posts: Bar[] = []
  const arms: Bar[] = []
  const legs = Object.values(track.legs)
  const bar = (a: THREE.Vector3, b: THREE.Vector3, r: number): Bar => {
    const d = b.clone().sub(a)
    const len = d.length()
    return { m: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.divideScalar(len)), new THREE.Vector3(r, len, r)) }
  }
  const blocked = (p: THREE.Vector3) =>
    legs.some((l) => {
      for (let i = 0; i < l.n; i += 4) if (l.p[i * 3 + 1] < p.y - 0.3 && Math.hypot(l.p[i * 3] - p.x, l.p[i * 3 + 2] - p.z) < 0.2) return true
      return false
    })
  for (const l of legs) {
    for (let s = l.lift + 0.12; s < l.len; s += 0.34) {
      sample(l, s, _p, _t, _u)
      _b.crossVectors(_t, _u)
      const c = _p.clone().addScaledVector(_u, -0.128)
      ties.push(bar(c.clone().addScaledVector(_b, -0.09), c.clone().addScaledVector(_b, 0.09), 0.011))
    }
    let last = -9
    for (let s = l.lift + 0.25; s < l.len - 0.1; s += 0.06) {
      sample(l, s, _p, _t, _u)
      const spiral = l.id === 'main' && _p.x > 0.55
      if (spiral || s - last < 1.05 || _u.y < 0.86 || blocked(_p)) continue
      last = s
      const top = _p.clone().addScaledVector(_u, -0.13)
      posts.push(bar(new THREE.Vector3(top.x, 0.1, top.z), top, 0.018))
    }
  }
  // the spiral hangs on arms from one mast
  const main = track.legs.main
  let k = 0
  for (let i = 0; i < main.n; i++) {
    const x = main.p[i * 3] - 1.6
    const z = main.p[i * 3 + 2]
    if (main.p[i * 3 + 1] > 4.21 || main.p[i * 3] < 0.55) continue
    const a = Math.atan2(z, x)
    if (Math.floor((a + Math.PI) / (Math.PI / 2)) !== k) {
      k = Math.floor((a + Math.PI) / (Math.PI / 2))
      _p.fromArray(main.p, i * 3)
      _u.fromArray(main.u, i * 3)
      const e = _p.clone().addScaledVector(_u, -0.135)
      arms.push(bar(new THREE.Vector3(1.6, e.y - 0.12, 0), e, 0.016))
    }
  }
  return { ties, posts, arms }
}

function Bars({ items, color }: { items: Bar[]; color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    items.forEach((b, i) => ref.current!.setMatrixAt(i, b.m))
    ref.current!.instanceMatrix.needsUpdate = true
  }, [items])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow frustumCulled={false}>
      <cylinderGeometry args={[1, 1, 1, 10]} />
      <meshStandardMaterial color={color} roughness={0.4} metalness={0.35} />
    </instancedMesh>
  )
}

function Run({ ctl, onReady, onGate }: { ctl: Ctl; onReady: () => void; onGate: () => void }) {
  const root = useRef<THREE.Group>(null)
  const balls = useRef<THREE.InstancedMesh>(null)
  const cups = useRef<THREE.InstancedMesh>(null)
  const cleats = useRef<THREE.InstancedMesh>(null)
  const bells = useRef<(THREE.Group | null)[]>([])
  const paddle = useRef<THREE.Group>(null)
  const arrow = useRef(ctl.gate.to === 'loop' ? 0 : 1)
  const cam = useRef({ p: new THREE.Vector3(), l: new THREE.Vector3(), init: false })
  const t = useRef(0)
  useStudioStart(root, onReady, ENV)

  const S = useMemo(() => {
    const { track } = ctl
    const rails = (Object.values(track.legs) as Leg[]).map((l) => ({
      id: l.id,
      geo: [-1, 1].map((s) => railGeometry(l, l.lift + (l.id === 'main' ? 0.02 : 0), l.len, s * 0.076, 0.105, 0.0175)),
      mat: new THREE.MeshStandardMaterial({ color: RAIL[l.id], roughness: 0.3, metalness: l.id === 'main' || l.id === 'tail' ? 0.85 : 0.25 }),
    }))
    const bars = track.bellAt.map((s, i) => {
      sample(track.legs.bells, s, _p, _t, _u)
      return { p: _p.clone(), len: 0.6 - i * 0.034 }
    })
    return {
      rails,
      bars,
      frame: framework(track),
      ballMat: new THREE.MeshStandardMaterial({ color: '#ffffff', map: ballTexture(), roughness: 0.16, metalness: 0.55 }),
      ballGeo: new THREE.SphereGeometry(BALL, 36, 24),
    }
  }, [ctl])

  useEffect(() => {
    for (let i = 0; i < MAX; i++) balls.current!.setColorAt(i, _c.set(BALL_HEX[i]))
    balls.current!.instanceColor!.needsUpdate = true
  }, [])

  useFrame(({ camera, size }, raw) => {
    const real = Math.min(raw, 1 / 30)
    const dt = POSTER ? 0 : real * ctl.slow.get()
    t.current += dt
    const { track } = ctl
    const n = 3
    for (let k = 0; k < n && dt > 0; k++)
      stepBalls(
        track,
        ctl.balls,
        ctl.gate,
        dt / n,
        (i, v) => {
          ctl.ring[i] = 1
          if (ctl.sound && ctl.synth) ctl.synth.pluck(SCALE[i], 0, Math.min(1, 0.35 + v * 0.18))
        },
        () => {},
      )

    /* ---- balls, rolling */
    const B = balls.current!
    const C = cups.current!
    B.count = ctl.balls.length
    let cup = 0
    ctl.balls.forEach((b, i) => {
      const l = track.legs[b.leg]
      sample(l, b.s, _p, _t, _u)
      _b.crossVectors(_t, _u)
      _q.setFromRotationMatrix(_m.makeBasis(_b, _u, _t.negate()))
      _r.setFromAxisAngle(X, -b.roll / BALL)
      B.setMatrixAt(i, _m.compose(_p, _q.multiply(_r), _s))
      if (b.leg === 'main' && b.s < l.lift + 0.02 && _p.y < LIFT_TOP - 0.06) C.setMatrixAt(cup++, _m.makeTranslation(_p.x, _p.y - BALL * 0.72, _p.z))
    })
    B.instanceMatrix.needsUpdate = true
    C.count = cup
    C.instanceMatrix.needsUpdate = true
    const K = cleats.current!
    for (let i = 0; i < 44; i++) {
      const up = i < 22
      const y = 0.32 + (((i % 22) * 0.195 + t.current * 0.85) % 4.29)
      K.setMatrixAt(i, _m.makeTranslation(LIFT_X, up ? y : 4.93 - y, up ? -0.15 : -0.3))
    }
    K.instanceMatrix.needsUpdate = true

    /* ---- bars swing out and settle */
    for (let i = 0; i < BELLS; i++) {
      ctl.ring[i] = Math.max(0, ctl.ring[i] - real * 0.9)
      const g = bells.current[i]
      if (!g) continue
      const r = ctl.ring[i]
      g.rotation.x = Math.sin((1 - r) * 26) * r * r * 0.2
      const m = (g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial
      m.emissiveIntensity = r * r * 0.7
    }

    arrow.current += ((ctl.gate.to === 'loop' ? 0 : 1) - arrow.current) * (1 - Math.exp(-real * 14))
    paddle.current!.rotation.y = THREE.MathUtils.lerp(-0.42, 0.62, arrow.current)

    /* ---- camera: a wide shot, or riding behind the red ball */
    const c = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const aspect = size.width / size.height
    const k = ctl.view.get()
    const az = 0.36 + ctl.spin.get() + (POSTER ? 0 : Math.sin(t.current * 0.16) * 0.1)
    const d = (POSTER ? 13 : 15) * Math.max(1, (mobile ? 0.94 : 1.42) / aspect)
    const el = 0.36
    const wide = _b.set(-0.2 + Math.sin(az) * Math.cos(el) * d, 2.15 + Math.sin(el) * d, 0.8 + Math.cos(az) * Math.cos(el) * d)
    const lead = ctl.balls[0]
    sample(track.legs[lead.leg], lead.s, _p, _t, _u)
    const R = cam.current
    // stay outside bends and look a little ahead; the lag smooths the loop into a sweep
    const flat = _t.setY(_t.y * 0.35)
    if (flat.lengthSq() < 0.05) flat.set(0, 0, -1)
    flat.normalize()
    const goalP = _u.copy(_p).addScaledVector(flat, -2.7)
    goalP.y += 1.15
    goalP.lerp(_w.copy(wide).sub(_p).normalize().multiplyScalar(2.9).add(_p), 0.4)
    goalP.y = Math.max(goalP.y, 0.5)
    const f = R.init ? 1 - Math.exp(-real * 3.2) : 1
    R.init = true
    R.p.lerp(goalP, f)
    R.l.lerp(_p.addScaledVector(flat, 0.35), R.l.lengthSq() ? 1 - Math.exp(-real * 7) : 1)
    c.position.lerpVectors(wide, R.p, k)
    _t.set(-0.2, 2.15, 0.8).lerp(R.l, k)
    c.lookAt(_t)
    const ox = mobile || POSTER ? 0 : 0.17 * (1 - k)
    const oy = POSTER ? 0 : (mobile ? 0.17 : 0.03) * (1 - k * 0.7)
    c.setViewOffset(size.width, size.height, -ox * size.width, oy * size.height, size.width, size.height)
  })

  const flip = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta < 6) onGate()
  }
  return (
    <group ref={root}>
      <mesh position={[-0.3, 0.05, 0.85]} receiveShadow>
        <boxGeometry args={[6.9, 0.1, 4.9]} />
        <meshStandardMaterial color="#fbfcfd" roughness={0.75} />
      </mesh>
      {S.rails.map((r) => r.geo.map((g, i) => <mesh key={`${r.id}${i}`} geometry={g} material={r.mat} castShadow />))}
      <Bars items={S.frame.ties} color="#c5ccd3" />
      <Bars items={S.frame.posts} color="#c5ccd3" />
      <Bars items={S.frame.arms} color="#c5ccd3" />
      <mesh position={[1.6, 2.15, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.055, 4.1, 20]} />
        <meshStandardMaterial color="#38424e" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[1.6, 4.24, 0]} castShadow>
        <sphereGeometry args={[0.1, 24, 16]} />
        <meshStandardMaterial color="#ff5f3d" roughness={0.35} />
      </mesh>

      {/* lift */}
      {[-0.17, 0.17].map((x) => (
        <mesh key={x} position={[LIFT_X + x, 2.45, -0.225]} castShadow>
          <boxGeometry args={[0.05, 4.8, 0.09]} />
          <meshStandardMaterial color="#38424e" roughness={0.45} metalness={0.25} />
        </mesh>
      ))}
      {[0.32, 4.62].map((y) => (
        <mesh key={y} position={[LIFT_X, y, -0.225]} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.085, 0.085, 0.29, 28]} />
          <meshStandardMaterial color="#ff5f3d" roughness={0.4} />
        </mesh>
      ))}
      <instancedMesh ref={cleats} args={[undefined, undefined, 44]} frustumCulled={false}>
        <boxGeometry args={[0.24, 0.1, 0.022]} />
        <meshStandardMaterial color="#59646f" roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={cups} args={[undefined, undefined, MAX]} frustumCulled={false} castShadow>
        <cylinderGeometry args={[0.105, 0.075, 0.075, 24]} />
        <meshStandardMaterial color="#ff5f3d" roughness={0.4} />
      </instancedMesh>

      {/* bars, hanging from a rail in front of the track */}
      <mesh position={[-0.05, 3.02, 3.02]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.028, 0.028, 3.5, 14]} />
        <meshStandardMaterial color="#38424e" roughness={0.4} metalness={0.3} />
      </mesh>
      {[-1.8, 1.7].map((x) => (
        <mesh key={x} position={[x, 1.56, 3.02]} castShadow>
          <cylinderGeometry args={[0.028, 0.034, 2.94, 14]} />
          <meshStandardMaterial color="#38424e" roughness={0.4} metalness={0.3} />
        </mesh>
      ))}
      {S.bars.map((b, i) => (
        <group key={i} ref={(g) => void (bells.current[i] = g)} position={[b.p.x, 3.02, 3.02]}>
          <mesh position={[0, b.p.y - 3.02 + 0.06, -0.1]} castShadow>
            <boxGeometry args={[0.2, b.len, 0.035]} />
            <meshStandardMaterial color={BELL_HEX[i]} emissive={BELL_HEX[i]} emissiveIntensity={0} roughness={0.3} metalness={0.3} />
          </mesh>
          {[-0.07, 0.07].map((x) => (
            <mesh key={x} position={[x, (b.p.y - 3.02 + 0.06 + b.len / 2) / 2, -0.05]}>
              <cylinderGeometry args={[0.005, 0.005, Math.max(0.05, -(b.p.y - 3.02 + 0.06 + b.len / 2)), 6]} />
              <meshStandardMaterial color="#59646f" />
            </mesh>
          ))}
        </group>
      ))}

      {/* the switch */}
      <group position={[1.12, 2.9, 1.02]} onClick={flip} onPointerOver={() => void (document.body.style.cursor = 'pointer')} onPointerOut={() => void (document.body.style.cursor = '')}>
        <mesh position-y={-0.2} castShadow>
          <cylinderGeometry args={[0.2, 0.2, 0.035, 40]} />
          <meshStandardMaterial color="#38424e" roughness={0.4} />
        </mesh>
        <group ref={paddle} position-y={0.24}>
          <mesh position-x={-0.2} castShadow>
            <boxGeometry args={[0.42, 0.13, 0.03]} />
            <meshStandardMaterial color="#f7b52c" roughness={0.35} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.045, 0.045, 0.2, 20]} />
            <meshStandardMaterial color="#38424e" roughness={0.4} />
          </mesh>
        </group>
        <mesh>
          <sphereGeometry args={[0.42, 12, 8]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} transparent />
        </mesh>
      </group>

      <instancedMesh ref={balls} args={[S.ballGeo, S.ballMat, MAX]} frustumCulled={false} castShadow />
    </group>
  )
}

/* ------------------------------------------------------------------ page */

const GATES: { value: Gate; label: string }[] = [
  { value: 'both', label: '轮流' },
  { value: 'loop', label: '大圈' },
  { value: 'bells', label: '音条' },
]

export default function MarbleRun() {
  const ctl = useMemo<Ctl>(() => {
    const track = createTrack()
    const balls: Ball[] = Array.from({ length: 8 }, (_, i) => ({ leg: 'main', s: 21 - i * 2.4, v: 0.8, color: i, roll: 0 }))
    const gate = { mode: 'both' as Gate, to: 'loop' as const }
    // spread them out over the whole track before anybody looks
    for (let k = 0; k < (POSTER ? 60 * 11.4 : 60 * 9); k++) stepBalls(track, balls, gate, 1 / 60, () => {}, () => {})
    return { track, balls, gate, view: motionValue(0), spin: motionValue(0), slow: motionValue(1), ring: new Float32Array(BELLS), synth: null, sound: false }
  }, [])
  const [gate, setGate] = useState<Gate>('both')
  const [view, setView] = useState<View>('all')
  const [slow, setSlow] = useState(false)
  const [sound, setSound] = useState(false)
  const [count, setCount] = useState(8)

  const pickGate = (g: Gate) => {
    ctl.gate.mode = g
    if (g !== 'both') ctl.gate.to = g
    setGate(g)
  }
  const pickView = (v: View) => {
    setView(v)
    animate(ctl.view, v === 'follow' ? 1 : 0, { duration: 1.3, ease: [0.6, 0, 0.2, 1] })
  }
  useEffect(() => void animate(ctl.slow, slow ? 0.28 : 1, { duration: 0.5 }), [ctl, slow])
  const add = () => {
    if (ctl.balls.length >= MAX) return
    // drop it in at the top of the lift, in the largest gap there is
    const lift = ctl.track.legs.main.lift
    let best = lift + 0.4
    let room = 0
    for (let s = lift + 0.3; s < lift + 6; s += 0.1) {
      const r = Math.min(...ctl.balls.filter((b) => b.leg === 'main').map((b) => Math.abs(b.s - s)), 9)
      if (r > room + 0.3) {
        room = r
        best = s
      }
    }
    if (room < BALL * 2.5) return
    ctl.balls.push({ leg: 'main', s: best, v: 0.6, color: ctl.balls.length, roll: 0 })
    setCount(ctl.balls.length)
  }
  const toggleSound = () => {
    const on = !ctl.sound
    if (on) {
      ctl.synth ??= createSynth()
      void ctl.synth.ctx.resume()
    }
    ctl.sound = on
    setSound(on)
  }
  useEffect(
    () => () => {
      void ctl.synth?.ctx.close()
      ctl.synth = null
      document.body.style.cursor = ''
    },
    [ctl],
  )

  const drag = useRef<{ id: number; x: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)
  const up = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    glide.current = animate(ctl.spin, ctl.spin.get(), { type: 'inertia', velocity: ctl.spin.getVelocity(), power: 0.35, timeConstant: 450 })
  }
  return (
    <div
      className="stage mrb"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock, button')) return
        glide.current?.stop()
        drag.current = { id: e.pointerId, x: e.clientX }
      }}
      onPointerMove={(e) => {
        if (drag.current?.id !== e.pointerId) return
        ctl.spin.set(ctl.spin.get() - (e.clientX - drag.current.x) * 0.006)
        drag.current.x = e.clientX
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={up}
    >
      <style>{css}</style>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 28, near: 0.1, far: 80 }} gl={{ antialias: true, alpha: true }} onCreated={({ gl }) => void (gl.toneMapping = THREE.NeutralToneMapping)}>
        <hemisphereLight args={['#ffffff', '#cfd8de', 0.6]} />
        <directionalLight
          position={[-5, 10, 6]}
          intensity={2.1}
          color="#fffaf2"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-5.5}
          shadow-camera-right={5.5}
          shadow-camera-top={6}
          shadow-camera-bottom={-5}
          shadow-camera-far={26}
          shadow-bias={-0.0004}
          shadow-normalBias={0.012}
          shadow-radius={3}
        />
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[60, 60]} />
          <shadowMaterial transparent opacity={0.16} color="#22303c" />
        </mesh>
        <Run ctl={ctl} onReady={() => {}} onGate={() => pickGate(ctl.gate.to === 'loop' ? 'bells' : 'loop')} />
      </Canvas>
      <div className="overlay">
        <AnimatePresence>
          {view === 'all' && (
            <motion.div className="hero-copy" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.55, ease: [0.23, 1, 0.32, 1] }}>
              <div className="scrim" />
              <p className="kicker">
                <i />
                滚珠轨道 · Marble run
              </p>
              <h1>
                只要送上去，
                <br />
                剩下交给重力
              </h1>
              <p>提升机把球送到顶端，之后全靠高度差：转两圈半螺旋，然后翻大圈，或者去敲一排音条。铁轨的倾斜角按球在那里的真实速度算出来。</p>
              <div className="hero-actions">
                <button className="btn primary" onClick={() => pickView('follow')}>
                  跟着红球走
                </button>
                <button className="btn" onClick={toggleSound}>
                  {sound ? '关闭声音' : '打开声音'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="dock">
          <Seg
            items={[
              { value: 'all', label: '全景' },
              { value: 'follow', label: '跟随' },
            ]}
            value={view}
            onChange={pickView}
          />
          <span className="dock-sep" />
          <span className="mrb-lbl">道岔</span>
          <Seg items={GATES} value={gate} onChange={pickGate} />
          <span className="dock-sep" />
          <button className="seg" aria-pressed={slow} onClick={() => setSlow((v) => !v)}>
            {slow && <motion.span layoutId="mrb-slow" className="seg-bg" />}
            <span>慢动作</span>
          </button>
          <button className="seg" disabled={count >= MAX} onClick={add}>
            <span>
              加一颗 <b>{count}</b>
            </span>
          </button>
        </div>
        <p className="hint">拖动环视 · 点黄色拨片换道</p>
      </div>
    </div>
  )
}

const css = `
.mrb { background: radial-gradient(110% 90% at 64% 38%, #f8fafb 0%, ${BG} 56%, #d3dce2 100%); cursor: grab; touch-action: none; }
.mrb:active { cursor: grabbing; }
.mrb canvas { display: block; }
.mrb .hero-copy { width: min(400px, calc(100% - 48px)); }
.mrb .hero-copy h1 { font-size: clamp(34px, 3.8vw, 54px); }
.mrb .scrim { --soft-bg: #eef2f4; }
.mrb .btn.primary { background: #ff5f3d; color: #fff; }
.mrb-lbl { font: 500 12px/1 var(--sans); color: var(--fg-2); margin: 0 2px 0 8px; white-space: nowrap; }
.mrb .seg b { font-weight: 600; font-variant-numeric: tabular-nums; }
.mrb .seg:disabled { opacity: .45; cursor: default; }
@media (max-width: 760px) {
  .mrb .hero-copy h1 { font-size: 28px; }
  .mrb .hero-copy > p:not(.kicker) { display: none; }
  .mrb .hero-copy .kicker { margin-bottom: 10px; }
  .mrb .hero-actions { margin-top: 16px; }
  .mrb .dock { left: 16px; right: 16px; transform: none; }
  .mrb .dock .seg { padding: 0 10px; flex: none; }
}
`
