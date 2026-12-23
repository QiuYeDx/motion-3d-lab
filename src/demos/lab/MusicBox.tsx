import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { NOTES, STEPS, createSynth, makeScore, type Score, type Synth, type TuneId } from './musicBoxCore'
import { STUDIO, useStudioStart, type Softbox } from './studioEnv'

/*
 * 八音盒 — a pinned drum, a steel comb and a crank. One number, `pos` (in steps), drives everything: the drum's angle,
 * the crank, the governor, which teeth are being pushed down and which have just been let go. The roll at the bottom
 * is the drum's surface unrolled; both show the same score, so a pin drawn there appears in the brass.
 */

const BG = '#efe6d8'
const R = 0.82
const PIN = 0.075
const TX = 0.218 // tooth pitch
const DRUM_Y = 1.32
const TEMPO = 5
const CRANK = 12 // steps per turn of the crank
const TAU = Math.PI * 2
const toothX = (n: number) => (n - (NOTES - 1) / 2) * TX
const toothLen = (n: number) => 1.12 - (n / (NOTES - 1)) * 0.46

const TUNES: { value: TuneId; label: string }[] = [
  { value: 'star', label: '小星星' },
  { value: 'joy', label: '欢乐颂' },
  { value: 'jasmine', label: '茉莉花' },
  { value: 'blank', label: '空白' },
]

type Ctl = {
  score: Score
  pos: number
  speed: number
  playing: boolean
  /** the crank is in somebody's hand */
  held: boolean
  /** steps the hand has asked for since the last frame */
  pull: number
  synth: Synth | null
  sound: boolean
  queued: number
  vib: Float32Array
  hit: Float32Array
  scale: Float32Array
  hover: { step: number; note: number } | null
}

const mod = (a: number, n: number) => ((a % n) + n) % n

/* ------------------------------------------------------------------ textures */

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', { willReadFrequently: true })!)
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function woodTex(base: string, dark: string) {
  return canvasTex(1024, 512, (g) => {
    g.fillStyle = base
    g.fillRect(0, 0, 1024, 512)
    g.strokeStyle = dark
    for (let i = 0; i < 190; i++) {
      const y = Math.random() * 540 - 14
      g.globalAlpha = 0.05 + Math.random() * 0.16
      g.lineWidth = 0.6 + Math.random() * 2.6
      g.beginPath()
      g.moveTo(-10, y)
      const k = Math.sin(y * 0.02) * 16
      g.bezierCurveTo(260, y + k, 620, y - k * 0.7 + Math.random() * 8, 1034, y + Math.random() * 10)
      g.stroke()
    }
    g.globalAlpha = 1
  })
}

/** faint engraved rings and bar lines on the drum */
const drumTex = () =>
  canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 1024, 1024)
    const len = NOTES * TX + 0.2
    for (let n = 0; n < NOTES; n++) {
      const v = (toothX(n) + len / 2) / len
      g.fillStyle = 'rgba(80,50,10,.10)'
      g.fillRect(0, v * 1024 - 1, 1024, 2)
    }
    for (let b = 0; b < 12; b++) {
      g.fillStyle = 'rgba(80,50,10,.20)'
      g.fillRect((b / 12) * 1024 - 1, 0, 2, 1024)
    }
  })

function gearGeometry(r: number, teeth: number, depth: number, hole: number, tooth = 0.07) {
  const s = new THREE.Shape()
  for (let i = 0; i < teeth; i++) {
    for (const [f, k] of [
      [0, 0],
      [0.22, 1],
      [0.5, 1],
      [0.72, 0],
    ]) {
      const a = ((i + f) / teeth) * TAU
      const q = r + k * tooth
      if (i === 0 && f === 0) s.moveTo(Math.cos(a) * q, Math.sin(a) * q)
      else s.lineTo(Math.cos(a) * q, Math.sin(a) * q)
    }
  }
  s.closePath()
  const spokes = 5
  for (let i = 0; i < spokes; i++) {
    const h = new THREE.Path()
    h.absarc(Math.cos((i / spokes) * TAU) * r * 0.58, Math.sin((i / spokes) * TAU) * r * 0.58, r * 0.2, 0, TAU, true)
    s.holes.push(h)
  }
  const c = new THREE.Path()
  c.absarc(0, 0, hole, 0, TAU, true)
  s.holes.push(c)
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, -depth / 2).rotateY(Math.PI / 2)
}

/* ------------------------------------------------------------------ mechanism */

const _m = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3()
const _e = new THREE.Euler()
const _c = new THREE.Color()
const STEEL = new THREE.Color('#c3c8d0')
const HOT = new THREE.Color(2.4, 1.15, 0.28) // brighter than white: polished steel mirrors mostly dark room

const ENV: Softbox[] = [
  ...STUDIO,
  { pos: [0, 1, 10], size: [26, 12], intensity: 0.42, color: '#f3e8d8' },
  { pos: [0, 1, -10], size: [26, 12], intensity: 0.34, color: '#f3e8d8' },
  { pos: [10, 1, 0], size: [26, 12], intensity: 0.32, color: '#f3e8d8' },
  { pos: [-10, 1, 0], size: [26, 12], intensity: 0.36, color: '#f3e8d8' },
  { pos: [0, 9, 0], size: [20, 20], intensity: 0.45, color: '#fff6e8' },
]

function Mechanism({ ctl, onReady }: { ctl: Ctl; onReady: () => void }) {
  const root = useRef<THREE.Group>(null)
  const drum = useRef<THREE.Group>(null)
  const pins = useRef<THREE.InstancedMesh>(null)
  const teeth = useRef<THREE.InstancedMesh>(null)
  const crank = useRef<THREE.Group>(null)
  const pinion = useRef<THREE.Mesh>(null)
  const fan = useRef<THREE.Group>(null)
  const grab = useRef<number | null>(null)
  const [hot, setHot] = useState(false)
  useStudioStart(root, onReady, ENV)

  const S = useMemo(() => {
    const brass = new THREE.MeshStandardMaterial({ color: '#d9ad5e', metalness: 1, roughness: 0.3 })
    const steel = new THREE.MeshStandardMaterial({ color: '#dfe4ec', metalness: 0.9, roughness: 0.42 })
    const wood = woodTex('#8c5a3a', '#4a2a18')
    const len = NOTES * TX + 0.2
    // the comb's back plate follows the slant of the tooth roots
    const plate = new THREE.Shape()
    const x0 = toothX(0) - 0.16
    const x1 = toothX(NOTES - 1) + 0.16
    const tip = R + PIN * 0.55
    plate.moveTo(x0, -(tip + toothLen(0) - 0.02))
    plate.lineTo(x1, -(tip + toothLen(NOTES - 1) - 0.02))
    plate.lineTo(x1, -2.72)
    plate.lineTo(x0, -2.72)
    const tooth = new THREE.BoxGeometry(TX * 0.74, 0.045, 1).translate(0, 0, -0.5)
    return {
      brass,
      steel,
      drumMat: new THREE.MeshStandardMaterial({ color: '#dcb066', map: drumTex(), metalness: 1, roughness: 0.36 }),
      pinMat: new THREE.MeshStandardMaterial({ color: '#8a5f22', metalness: 0.9, roughness: 0.32 }),
      enamel: new THREE.MeshStandardMaterial({ color: '#23443e', roughness: 0.38, metalness: 0.1 }),
      woodMat: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }),
      knobMat: new THREE.MeshStandardMaterial({ map: woodTex('#6d3b26', '#36190e'), roughness: 0.38 }),
      toothMat: new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.28 }),
      drumGeo: new THREE.CylinderGeometry(R, R, len, 128, 1).rotateZ(-Math.PI / 2),
      pinGeo: new THREE.CylinderGeometry(0.014, 0.019, PIN, 8).translate(0, PIN / 2, 0).rotateX(Math.PI / 2),
      plateGeo: new THREE.ExtrudeGeometry(plate, { depth: 0.1, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, -0.05, 0),
      tooth,
      gear: gearGeometry(0.86, 48, 0.09, 0.09),
      small: gearGeometry(0.22, 13, 0.12, 0.05),
      tip,
      len,
      dirty: true,
      last: null as Score | null,
    }
  }, [])

  // instance colours exist from the start so the tooth program is compiled with them
  useEffect(() => {
    for (let n = 0; n < NOTES; n++) teeth.current!.setColorAt(n, STEEL)
  }, [])

  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const before = ctl.pos

    /* ---- drive: the hand if there is one, otherwise the spring, which gets up to speed gently */
    if (ctl.held) {
      const want = Math.min(ctl.pull, 40 * dt)
      ctl.pull -= want
      ctl.pos += want
      ctl.speed += (want / dt - ctl.speed) * (1 - Math.exp(-dt * 14))
    } else {
      const want = ctl.playing && !POSTER ? TEMPO : 0
      ctl.speed += (want - ctl.speed) * (1 - Math.exp(-dt * (ctl.speed > want ? 2.2 : 3)))
      if (ctl.speed < 0.01) ctl.speed = 0
      ctl.pos += ctl.speed * dt
    }

    /* ---- sound is queued a little ahead, so notes land on time whatever the frame rate */
    const syn = ctl.synth
    if (ctl.queued < before) ctl.queued = before
    const v = Math.max(ctl.speed, 0.2)
    const horizon = ctl.held ? ctl.pos : ctl.pos + v * 0.07
    for (let k = Math.floor(ctl.queued) + 1; k <= horizon; k++) {
      if (syn && ctl.sound) {
        const row = mod(k, STEPS) * NOTES
        for (let n = 0; n < NOTES; n++) if (ctl.score[row + n]) syn.pluck(n, syn.ctx.currentTime + Math.max(0, (k - ctl.pos) / v), 0.75 + 0.25 * Math.min(1, v / TEMPO))
      }
      ctl.queued = k
    }
    if (horizon > ctl.queued) ctl.queued = Math.max(ctl.queued, Math.floor(horizon))

    /* ---- teeth: pushed down by an approaching pin, then let go */
    for (let k = Math.floor(before) + 1; k <= ctl.pos; k++) {
      const row = mod(k, STEPS) * NOTES
      for (let n = 0; n < NOTES; n++)
        if (ctl.score[row + n]) {
          ctl.vib[n] = 0
          ctl.hit[n] = 1
        }
    }
    const next = Math.floor(ctl.pos) + 1
    const near = 1 - (next - ctl.pos) / 0.5
    const row = mod(next, STEPS) * NOTES
    const T = teeth.current!
    for (let n = 0; n < NOTES; n++) {
      ctl.vib[n] += dt
      ctl.hit[n] = Math.max(0, ctl.hit[n] - dt * 1.9)
      const L = toothLen(n)
      const push = near > 0 && ctl.score[row + n] ? near * near * 0.06 : 0
      const ring = ctl.vib[n] < 1.4 ? 0.06 * Math.exp(-ctl.vib[n] * 4.5) * Math.cos(ctl.vib[n] * (62 + n * 3)) : 0
      _e.set(-(push - ring) / L, 0, 0)
      _m.compose(_p.set(toothX(n), DRUM_Y, S.tip + L), _q.setFromEuler(_e), _s.set(1, 1, L))
      T.setMatrixAt(n, _m)
      T.setColorAt(n, _c.copy(STEEL).lerp(HOT, ctl.hit[n] ** 1.5 * 0.85))
    }
    T.instanceMatrix.needsUpdate = true
    T.instanceColor!.needsUpdate = true

    /* ---- pins grow out of the drum when they are added, and sink back when removed */
    const P = pins.current!
    let moved = false
    for (let i = 0; i < ctl.scale.length; i++) {
      const to = ctl.score[i]
      const cur = ctl.scale[i]
      if (cur === to && S.last) continue
      let nx = cur + (to - cur) * (1 - Math.exp(-dt * 11))
      if (Math.abs(nx - to) < 0.01 || !S.last) nx = to
      ctl.scale[i] = nx
      const step = Math.floor(i / NOTES)
      const a = (step / STEPS) * TAU
      const k = Math.max(nx, 1e-4)
      _e.set(-a, 0, 0)
      _m.compose(_p.set(toothX(i % NOTES), Math.sin(a) * (R - 0.004), Math.cos(a) * (R - 0.004)), _q.setFromEuler(_e), _s.set(k, k, k))
      P.setMatrixAt(i, _m)
      moved = true
    }
    S.last = ctl.score
    if (moved) P.instanceMatrix.needsUpdate = true

    const phase = (ctl.pos / STEPS) * TAU
    drum.current!.rotation.x = phase
    crank.current!.rotation.x = (ctl.pos / CRANK) * TAU + 0.6
    pinion.current!.rotation.x = -phase * (48 / 13)
    fan.current!.rotation.y = phase * 42
  })

  /* ---- turning the crank by hand: the pointer's angle round the shaft, forwards only (there is a ratchet) */
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(1, 0, 0), -3.05), [])
  const angleAt = (e: ThreeEvent<PointerEvent>) => {
    const hit = e.ray.intersectPlane(plane, _p)
    return hit ? Math.atan2(hit.y - DRUM_Y, hit.z) : null
  }
  const down = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    ;(e.target as Element).setPointerCapture(e.pointerId)
    grab.current = angleAt(e)
    ctl.held = true
    ctl.pull = 0
    document.body.style.cursor = 'grabbing'
  }
  const move = (e: ThreeEvent<PointerEvent>) => {
    if (!ctl.held) return
    const a = angleAt(e)
    if (a === null || grab.current === null) return
    let d = grab.current - a // the drum's top comes towards the viewer: y → z is forwards
    d -= TAU * Math.round(d / TAU)
    grab.current = a
    if (d > 0) ctl.pull = Math.min(ctl.pull + (d / TAU) * CRANK, 6)
  }
  const up = (e: ThreeEvent<PointerEvent>) => {
    if (!ctl.held) return
    ;(e.target as Element).releasePointerCapture(e.pointerId)
    ctl.held = false
    document.body.style.cursor = hot ? 'grab' : ''
  }

  const bracket = (x: number) => (
    <group key={x} position={[x, 0, 0]}>
      <mesh material={S.brass} position={[0, 0.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.1, 1.1, 0.62]} />
      </mesh>
      <mesh material={S.brass} position={[0, DRUM_Y, 0]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.31, 0.31, 0.1, 40]} />
      </mesh>
      <mesh material={S.brass} position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.08, 0.9]} />
      </mesh>
      <mesh material={S.steel} position={[0, DRUM_Y, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.12, 0.12, 0.16, 24]} />
      </mesh>
    </group>
  )

  return (
    <group ref={root}>
      {/* the wooden bed */}
      <mesh material={S.woodMat} position={[0.05, 0.13, 0.55]} castShadow receiveShadow>
        <boxGeometry args={[6.3, 0.26, 5]} />
      </mesh>
      {[-1, 1].map((sx) => [-1, 1].map((sz) => (
        <mesh key={`${sx}${sz}`} material={S.brass} position={[0.05 + sx * 2.95, 0.27, 0.55 + sz * 2.3]}>
          <cylinderGeometry args={[0.07, 0.07, 0.03, 24]} />
        </mesh>
      )))}

      {/* drum */}
      <group ref={drum} position-y={DRUM_Y}>
        <mesh geometry={S.drumGeo} material={S.drumMat} castShadow receiveShadow />
        <instancedMesh ref={pins} args={[S.pinGeo, S.pinMat, STEPS * NOTES]} frustumCulled={false} castShadow />
        <mesh geometry={S.gear} material={S.brass} position-x={-S.len / 2 - 0.1} castShadow />
      </group>
      <mesh material={S.steel} position-y={DRUM_Y} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.055, 0.055, 6, 20]} />
      </mesh>
      {bracket(-2.5)}
      {bracket(2.42)}

      {/* governor: a pinion on the big gear, driving a little fan that brakes against the air */}
      <mesh ref={pinion} geometry={S.small} material={S.steel} position={[-S.len / 2 - 0.1, DRUM_Y - 0.4, -1.09]} castShadow />
      <group position={[-1.72, 0, -1.28]}>
        <mesh material={S.brass} position-y={0.34} castShadow>
          <cylinderGeometry args={[0.2, 0.24, 0.16, 28]} />
        </mesh>
        <mesh material={S.steel} position-y={0.9} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 1.2, 12]} />
        </mesh>
        <group ref={fan} position-y={1.42}>
          {[0, Math.PI].map((a) => (
            <mesh key={a} material={S.brass} rotation-y={a} position={[Math.cos(a) * 0.17, 0, 0]} castShadow>
              <boxGeometry args={[0.26, 0.24, 0.014]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* comb */}
      <mesh geometry={S.plateGeo} material={S.steel} position-y={DRUM_Y} castShadow receiveShadow />
      <instancedMesh ref={teeth} args={[S.tooth, S.toothMat, NOTES]} frustumCulled={false} castShadow receiveShadow />
      <mesh material={S.enamel} position={[0, 0.76, 2.42]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 0.98, 0.46]} />
      </mesh>
      {[-1.6, -0.55, 0.55, 1.6].map((x) => (
        <group key={x} position={[x, DRUM_Y + 0.08, 2.45]}>
          <mesh material={S.brass} castShadow>
            <cylinderGeometry args={[0.13, 0.13, 0.08, 28]} />
          </mesh>
          <mesh position-y={0.041} rotation-y={x}>
            <boxGeometry args={[0.2, 0.006, 0.03]} />
            <meshStandardMaterial color="#4a3512" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* crank */}
      <group ref={crank} position={[2.98, DRUM_Y, 0]}>
        <mesh material={S.steel} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 0.14, 28]} />
        </mesh>
        <mesh material={S.steel} position={[0.04, 0.42, 0]} castShadow>
          <boxGeometry args={[0.07, 0.92, 0.15]} />
        </mesh>
        <mesh
          material={S.knobMat}
          position={[0.34, 0.84, 0]}
          rotation-z={-Math.PI / 2}
          scale={hot ? 1.1 : 1}
          castShadow
        >
          <capsuleGeometry args={[0.13, 0.32, 10, 24]} />
        </mesh>
        <mesh
          position={[0.3, 0.8, 0]}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerOver={() => {
            setHot(true)
            if (!ctl.held) document.body.style.cursor = 'grab'
          }}
          onPointerOut={() => {
            setHot(false)
            if (!ctl.held) document.body.style.cursor = ''
          }}
        >
          <sphereGeometry args={[0.5, 12, 8]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} transparent />
        </mesh>
      </group>
    </group>
  )
}

function Rig() {
  const p = useRef({ x: 0, y: 0 })
  useFrame(({ camera, size, pointer }, dt) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 3)
    p.current.x += ((POSTER || mobile ? 0 : pointer.x) - p.current.x) * k
    p.current.y += ((POSTER || mobile ? 0 : pointer.y) - p.current.y) * k
    const aspect = size.width / size.height
    const d = (POSTER ? 14.4 : 18.4) * Math.max(1, (mobile ? 0.92 : 1.5) / aspect)
    const az = 0.5 + p.current.x * 0.12
    const el = 0.62 + p.current.y * 0.06
    cam.position.set(Math.sin(az) * Math.cos(el) * d, 0.75 + Math.sin(el) * d, 0.5 + Math.cos(az) * Math.cos(el) * d)
    cam.lookAt(0.1, 0.75, 0.55)
    const ox = mobile || POSTER ? 0 : 0.18
    const oy = POSTER ? 0 : mobile ? 0.19 : 0.145
    cam.setViewOffset(size.width, size.height, -ox * size.width, oy * size.height, size.width, size.height)
  })
  return null
}

/* ------------------------------------------------------------------ the roll: the drum's surface, unrolled */

function Roll({ ctl, onEdit }: { ctl: Ctl; onEdit: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const paint = useRef<{ value: 0 | 1; last: string } | null>(null)
  const geo = useRef({ w: 1, h: 1, cw: 20, head: 100 })

  useEffect(() => {
    const el = cv.current!
    const g = el.getContext('2d')!
    let raf = 0
    const fit = () => {
      const r = el.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      el.width = Math.round(r.width * dpr)
      el.height = Math.round(r.height * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      geo.current = { w: r.width, h: r.height, cw: r.width < 500 ? 16 : 20, head: r.width * 0.2 }
    }
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    fit()
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const { w, h, cw, head } = geo.current
      const rh = h / NOTES
      g.clearRect(0, 0, w, h)
      const k0 = Math.floor(ctl.pos - head / cw) - 1
      const k1 = Math.ceil(ctl.pos + (w - head) / cw) + 1
      for (let n = 0; n < NOTES; n++) {
        // C rows a touch stronger, so octaves can be found by eye
        g.fillStyle = (n - 3) % 7 === 0 ? 'rgba(120,80,30,.20)' : 'rgba(120,80,30,.075)'
        g.fillRect(0, h - (n + 0.5) * rh - 0.5, w, 1)
      }
      for (let k = k0; k <= k1; k++) {
        if (mod(k, 8) !== 0) continue
        g.fillStyle = mod(k, STEPS) === 0 ? 'rgba(120,80,30,.5)' : 'rgba(120,80,30,.16)'
        g.fillRect(head + (k - ctl.pos) * cw - cw / 2, 0, 1, h)
      }
      const hv = ctl.hover
      if (hv) {
        g.fillStyle = 'rgba(192,138,62,.22)'
        g.beginPath()
        g.arc(head + (hv.step - ctl.pos) * cw, h - (hv.note + 0.5) * rh, 7, 0, TAU)
        g.fill()
      }
      const r0 = Math.min(rh * 0.42, 4)
      for (let k = k0; k <= k1; k++) {
        const row = mod(k, STEPS) * NOTES
        for (let n = 0; n < NOTES; n++) {
          const s = ctl.scale[row + n]
          if (s < 0.02) continue
          const since = ctl.pos - k
          const on = since >= 0 && since < 2.5 ? 1 - since / 2.5 : 0
          g.fillStyle = since >= 0 ? `rgba(${Math.round(150 + 90 * on)},${Math.round(104 + 40 * on)},${Math.round(46 - 10 * on)},${0.5 + 0.5 * on})` : '#7a4d1c'
          g.beginPath()
          g.arc(head + (k - ctl.pos) * cw, h - (n + 0.5) * rh, r0 * s * (1 + on * 0.7), 0, TAU)
          g.fill()
        }
      }
      g.fillStyle = '#c4502e'
      g.fillRect(head - 0.75, 0, 1.5, h)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [ctl])

  const cell = (e: React.PointerEvent) => {
    const r = cv.current!.getBoundingClientRect()
    const { cw, head, h } = geo.current
    const step = Math.round((e.clientX - r.left - head) / cw + ctl.pos)
    const note = Math.min(NOTES - 1, Math.max(0, Math.floor(((h - (e.clientY - r.top)) / h) * NOTES)))
    return { step, note }
  }
  const put = (e: React.PointerEvent) => {
    const { step, note } = cell(e)
    const key = `${step}:${note}`
    const p = paint.current!
    if (p.last === key) return
    p.last = key
    const i = mod(step, STEPS) * NOTES + note
    if (ctl.score[i] === p.value) return
    ctl.score[i] = p.value
    if (p.value && ctl.sound) ctl.synth?.pluck(note, 0, 0.7)
    onEdit()
  }
  return (
    <div className="mbx-roll">
      <canvas
        ref={cv}
        aria-label="谱面：点格子加上或去掉一颗铜钉"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          const { step, note } = cell(e)
          paint.current = { value: ctl.score[mod(step, STEPS) * NOTES + note] ? 0 : 1, last: '' }
          put(e)
        }}
        onPointerMove={(e) => {
          ctl.hover = cell(e)
          if (paint.current) put(e)
        }}
        onPointerUp={() => (paint.current = null)}
        onPointerCancel={() => (paint.current = null)}
        onPointerLeave={() => (ctl.hover = null)}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ page */

export default function MusicBox() {
  const ctl = useMemo<Ctl>(
    () => ({
      score: makeScore('star'),
      pos: POSTER ? 13.7 : -3,
      speed: 0,
      playing: false,
      held: false,
      pull: 0,
      synth: null,
      sound: false,
      queued: -1e9,
      vib: new Float32Array(NOTES).fill(9),
      hit: new Float32Array(NOTES),
      scale: new Float32Array(STEPS * NOTES),
      hover: null,
    }),
    [],
  )
  const [tune, setTune] = useState<TuneId | 'own'>('star')
  const [playing, setPlaying] = useState(true)
  const [sound, setSound] = useState(false)

  const pickTune = (id: TuneId | 'own') => {
    if (id === 'own') return
    setTune(id)
    ctl.score = makeScore(id)
    // start from the top of the drum's next turn, just before the first pin
    ctl.pos = Math.ceil(ctl.pos / STEPS) * STEPS - 2
    ctl.queued = ctl.pos
  }
  const togglePlay = () => {
    ctl.playing = !ctl.playing
    setPlaying(ctl.playing)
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
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== ' ' || (e.target as HTMLElement).closest?.('button, input')) return
      e.preventDefault()
      togglePlay()
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      void ctl.synth?.ctx.close()
      ctl.synth = null
      document.body.style.cursor = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctl])

  const own = tune === 'own'
  return (
    <div className="stage mbx">
      <style>{css}</style>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 26, near: 0.5, far: 80 }} gl={{ antialias: true, alpha: true }} onCreated={({ gl }) => void (gl.toneMapping = THREE.NeutralToneMapping)}>
        <Rig />
        <hemisphereLight args={['#fffaf0', '#d8c3a4', 0.55]} />
        <directionalLight
          position={[-4.5, 9, 4.5]}
          intensity={2.2}
          color="#fff0d8"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
          shadow-camera-far={24}
          shadow-bias={-0.0004}
          shadow-normalBias={0.015}
          shadow-radius={4}
        />
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <shadowMaterial transparent opacity={0.2} color="#4a2f18" />
        </mesh>
        <Mechanism ctl={ctl} onReady={() => void (ctl.playing = true)} />
      </Canvas>

      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <p className="kicker">
            <i />
            Music box · 18 音
          </p>
          <h1>
            一圈铜钉，
            <br />
            一支曲子
          </h1>
          <p>滚筒转过来，铜钉压下钢齿再松开，就是一个音。拖住摇把可以自己摇，快慢由你；想改曲子，就在下面展开的筒面上点格子。</p>
          <div className="hero-actions">
            <button className="btn primary" onClick={toggleSound}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={String(sound)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                  {sound ? '关闭声音' : '打开声音'}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </motion.div>

        <Roll ctl={ctl} onEdit={() => setTune('own')} />

        <div className="dock">
          <button className="seg mbx-icon" aria-label={playing ? '停下' : '转动'} onClick={togglePlay}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
              {playing ? <path d="M3 2h2.8v10H3zM8.2 2H11v10H8.2z" fill="currentColor" /> : <path d="M3.5 1.8v10.4L12 7z" fill="currentColor" />}
            </svg>
          </button>
          <span className="dock-sep" />
          <Seg<TuneId | 'own'> items={own ? [...TUNES, { value: 'own', label: '自己写的' }] : TUNES} value={tune} onChange={pickTune} />
        </div>
        <p className="hint">拖摇把手动演奏</p>
      </div>
    </div>
  )
}

const css = `
.mbx { background: radial-gradient(110% 90% at 66% 34%, #fbf6ec 0%, ${BG} 52%, #decfb8 100%); }
.mbx canvas { display: block; touch-action: none; }
.mbx .scrim { --soft-bg: ${BG}; }
.mbx .hero-copy { bottom: 268px; width: min(400px, calc(100% - 48px)); }
.mbx .hero-copy .kicker i { background: #c08a3e; }
.mbx .btn.primary { min-width: 116px; background: #3a2415; }
.mbx .btn span { display: inline-block; }
.mbx-roll {
  position: absolute; left: 50%; bottom: 82px; transform: translateX(-50%); width: min(980px, calc(100% - 32px)); height: 172px;
  padding: 10px 0; border-radius: 16px; overflow: hidden; background: rgba(255, 252, 244, .82);
  box-shadow: inset 0 0 0 1px rgba(90, 55, 20, .1), 0 14px 34px -18px rgba(70, 40, 10, .4);
}
.mbx-roll canvas { width: 100%; height: 100%; cursor: pointer; }
.mbx-icon { width: 34px; padding: 0; display: grid; place-items: center; }
@media (max-width: 760px) {
  .mbx .hero-copy { bottom: 240px; }
  .mbx .hero-copy h1 { font-size: 28px; }
  .mbx .hero-copy h1 br { display: none; }
  .mbx .hero-copy .kicker { margin-bottom: 10px; }
  .mbx .hero-copy > p:not(.kicker) { display: none; }
  .mbx .hero-actions { margin-top: 14px; }
  .mbx-roll { height: 146px; bottom: 76px; }
  .mbx .dock .seg:not(.mbx-icon) { padding: 0 11px; }
}
`
