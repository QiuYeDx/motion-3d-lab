import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'
import { FEN, LAYERS, NAMES, buildDougong, type Kind, type Piece } from './dougongParts'

/*
 * 斗拱 — the slider opens the joints from the top down, so closing it again lays the timbers in the order a carpenter
 * would. In a quake every joint may slip a little and is pulled back by its seat: a chain of damped springs, one per
 * layer, driven by the shaking column.
 */

type Finish = 'wood' | 'paint'
const LOOK: Record<Finish, Record<Piece['tone'], [string, string]>> = {
  // [body, inset panel]
  wood: { arm: ['#e3b780', '#e6bc87'], dou: ['#c9935c', '#c9935c'], beam: ['#eccb9a', '#eecf9f'] },
  paint: { arm: ['#fbf5e6', '#4a88b8'], dou: ['#56a582', '#56a582'], beam: ['#fbf5e6', '#cf5f43'] },
}
type Ctl = { open: MotionValue<number>; spin: MotionValue<number>; quake: number; pick: Kind | null; hover: Kind | null; finish: Finish }

function grain() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 150; i++) {
    const y = Math.random() * 256
    g.strokeStyle = `rgba(110,60,20,${0.05 + Math.random() * 0.13})`
    g.lineWidth = 0.6 + Math.random() * 2.2
    g.beginPath()
    const a = Math.random() * 6
    for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin((x / 512) * Math.PI * 2 + a) * 3)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(0.45, 0.9)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** how far joint j (0 … 10) has opened when the slider is at e */
const gap = (e: number, j: number) => {
  const k = Math.min(1, Math.max(0, (e * (LAYERS + 3) - (LAYERS - 1 - j)) / 4))
  return k * k * (3 - 2 * k)
}

function Set({ ctl, onPick }: { ctl: Ctl; onPick: (k: Kind | null) => void }) {
  useScreenWarmup()
  const groups = useRef<(THREE.Group | null)[]>([])
  const column = useRef<THREE.Group>(null)
  const turn = useRef<THREE.Group>(null)
  const S = useMemo(() => {
    const map = grain()
    const pieces = buildDougong()
    const kinds = Object.keys(NAMES) as Kind[]
    // one pair of materials per kind, so a kind can light up on its own
    const mats = Object.fromEntries(
      kinds.map((k) => {
        const tone = pieces.find((p) => p.kind === k)!.tone
        const mk = (i: 0 | 1) => new THREE.MeshStandardMaterial({ color: LOOK.wood[tone][i], map, roughness: 0.78 })
        return [k, { tone, body: mk(0), trim: mk(1) }]
      }),
    ) as Record<Kind, { tone: Piece['tone']; body: THREE.MeshStandardMaterial; trim: THREE.MeshStandardMaterial }>
    return { map, pieces, kinds, mats, slip: Array.from({ length: LAYERS }, () => ({ x: 0, z: 0, vx: 0, vz: 0, a: 0, va: 0 })), t: 0, bx: 0, bz: 0, c: new THREE.Color(), glow: new THREE.Color('#ff9a3c') }
  }, [])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    turn.current!.rotation.y = ctl.spin.get()
    // the ground
    S.t += dt
    ctl.quake = Math.max(0, ctl.quake - dt / 4.2)
    const q = ctl.quake
    const amp = 0.13 * Math.min(1, q * 1.7) * Math.min(1, (1 - q) * 9)
    const t = S.t
    const n = 4
    const h = dt / n
    let bx = S.bx
    let bz = S.bz
    for (let s = 0; s < n; s++) {
      const tt = t - dt + h * (s + 1)
      const nx = amp * (Math.sin(tt * 11.3) * 0.7 + Math.sin(tt * 17.9 + 1) * 0.35)
      const nz = amp * (Math.sin(tt * 9.1 + 2) * 0.6 + Math.sin(tt * 21.3) * 0.3)
      let dx = nx - bx
      let dz = nz - bz
      bx = nx
      bz = nz
      // each seat hands on only part of the movement and lets the rest slip; the pull back is much slower than the
      // shaking (stiffer and the stack would resonate), so the top ends up moving about a third as far as the ground
      for (let j = 0; j < LAYERS; j++) {
        const o = S.slip[j]
        o.x -= dx * 0.24
        o.z -= dz * 0.24
        dx *= 0.76
        dz *= 0.76
        o.vx += (-o.x * 36 - o.vx * 6) * h
        o.vz += (-o.z * 36 - o.vz * 6) * h
        o.va += (dx * 95 - o.a * 160 - o.va * 9) * h * 6
        o.x += o.vx * h
        o.z += o.vz * h
        o.a += o.va * h
      }
    }
    S.bx = bx
    S.bz = bz
    column.current!.position.set(bx, 0, bz)
    const e = ctl.open.get()
    let y = 0
    let x = bx
    let z = bz
    let a = 0
    const L: [number, number, number, number, number][] = []
    for (let j = 0; j < LAYERS; j++) {
      const g = gap(e, j)
      y += g * (j === 0 ? 0.3 : 0.44)
      x += S.slip[j].x
      z += S.slip[j].z
      a += S.slip[j].a * 0.12
      L.push([x, y, z, a, g])
    }
    S.pieces.forEach((p, i) => {
      const [ox, oy, oz, oa, g] = L[p.order]
      const out = p.tone === 'dou' && p.order > 0 ? g * 0.24 : 0
      const o = groups.current[i]!
      o.position.set(p.pos[0] * (1 + out) + ox, p.pos[1] + oy, p.pos[2] * (1 + out) + oz)
      o.rotation.set(oa * 0.3, oa * 0.6, -oa * 0.3)
    })
    const k = 1 - Math.exp(-dt * 5)
    const on = ctl.hover ?? ctl.pick
    for (const kind of S.kinds) {
      const m = S.mats[kind]
      const c = LOOK[ctl.finish][m.tone]
      m.body.color.lerp(S.c.set(c[0]), k)
      m.trim.color.lerp(S.c.set(c[1]), k)
      const lit = on === kind ? 0.42 : 0
      for (const x of [m.body, m.trim]) {
        x.emissive.copy(S.glow)
        x.emissiveIntensity += (lit - x.emissiveIntensity) * k * 1.6
      }
    }
  })
  const over = (k: Kind) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    ctl.hover = k
    document.body.style.cursor = 'pointer'
  }
  return (
    <group ref={turn} position-y={0.85}>
      {S.pieces.map((p, i) => (
        <group
          key={i}
          ref={(g) => void (groups.current[i] = g)}
          onPointerOver={over(p.kind)}
          onPointerOut={() => {
            ctl.hover = null
            document.body.style.cursor = ''
          }}
          onClick={(e) => {
            if (e.delta > 5) return
            e.stopPropagation()
            onPick(p.kind)
          }}
        >
          <group rotation-y={p.turn ? Math.PI / 2 : 0}>
            <mesh geometry={p.geo} material={S.mats[p.kind].body} castShadow receiveShadow />
            {p.trim && <mesh geometry={p.trim} material={S.mats[p.kind].trim} receiveShadow />}
          </group>
        </group>
      ))}
      <group ref={column}>
        {/* the column head and the tie beam it carries */}
        <mesh position-y={-0.15} castShadow receiveShadow>
          <boxGeometry args={[158 * FEN, 0.3, 21 * FEN]} />
          <meshStandardMaterial color="#8f5533" map={S.map} roughness={0.8} />
        </mesh>
        <mesh position-y={-0.9} castShadow receiveShadow>
          <cylinderGeometry args={[0.52, 0.56, 1.2, 48]} />
          <meshStandardMaterial color="#a4452f" roughness={0.7} />
        </mesh>
      </group>
    </group>
  )
}

function Rig({ ctl }: { ctl: Ctl }) {
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const e = ctl.open.get()
    const d = (POSTER ? 17 : 17.4 + e * 9.5) * Math.max(1, (mobile ? 0.99 : 1.4) / (size.width / size.height))
    const look = 1.7 + (POSTER ? 1.0 : e * 2.35)
    const el = 0.2
    const az = 0.62
    cam.position.set(Math.sin(az) * Math.cos(el) * d, look + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
    cam.lookAt(0, look, 0)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.2 * size.width, (POSTER ? 0 : mobile ? 0.16 : 0.03) * size.height, size.width, size.height)
  }, -1)
  return null
}

export default function Dougong() {
  const ctl = useMemo<Ctl>(() => ({ open: motionValue(POSTER ? 0.36 : 1), spin: motionValue(0), quake: 0, pick: null, hover: null, finish: 'wood' }), [])
  const [pick, setPick] = useState<Kind | null>(null)
  const [finish, setFinish] = useState<Finish>('wood')
  const [open, setOpen] = useState(1)
  const [shaking, setShaking] = useState(false)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const range = useRef<HTMLInputElement>(null)
  const to = (v: number, duration: number) => {
    run.current?.stop()
    run.current = animate(ctl.open, v, { duration, ease: [0.4, 0, 0.2, 1] })
  }
  useEffect(() => ctl.open.on('change', (v) => {
    setOpen(v)
    if (range.current) range.current.value = String(v)
  }), [ctl])
  useEffect(() => {
    if (POSTER) return
    const id = setTimeout(() => to(0, 5.2), 900)
    return () => {
      clearTimeout(id)
      run.current?.stop()
      document.body.style.cursor = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const choose = (k: Kind | null) => {
    ctl.pick = k === ctl.pick ? null : k
    setPick(ctl.pick)
  }
  const drag = useRef<{ id: number; x: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)
  const shut = open < 0.02
  return (
    <div
      className="stage dgn"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        glide.current?.stop()
        drag.current = { id: e.pointerId, x: e.clientX }
      }}
      onPointerMove={(e) => {
        if (drag.current?.id !== e.pointerId) return
        ctl.spin.set(ctl.spin.get() + (e.clientX - drag.current.x) * 0.007)
        drag.current.x = e.clientX
      }}
      onPointerUp={(e) => {
        if (drag.current?.id !== e.pointerId) return
        drag.current = null
        glide.current = animate(ctl.spin, ctl.spin.get(), { type: 'inertia', velocity: ctl.spin.getVelocity(), power: 0.4, timeConstant: 550 })
      }}
      onPointerLeave={() => (drag.current = null)}
    >
      <style>{css}</style>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 26, near: 1, far: 90 }} gl={{ antialias: true, alpha: true }} onCreated={({ gl }) => void (gl.toneMapping = THREE.NeutralToneMapping)}>
        <Rig ctl={ctl} />
        <hemisphereLight args={['#ffffff', '#d8c6a8', 2.3]} />
        <directionalLight position={[-3, 9, 7]} intensity={2.4} color="#fff1da" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={9} shadow-camera-bottom={-5} shadow-bias={-0.0005} shadow-normalBias={0.02} shadow-radius={3} />
        <directionalLight position={[8, 3, 2]} intensity={0.7} color="#dce9ff" />
        <Set ctl={ctl} onPick={choose} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <AnimatePresence mode="popLayout" initial={false}>
            {pick ? (
              <motion.div key={pick} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
                <h1>{NAMES[pick].zh}</h1>
                <p>{NAMES[pick].note}。</p>
              </motion.div>
            ) : (
              <motion.div key="intro" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
                <h1>
                  没有钉子，
                  <br />
                  一样托起屋檐
                </h1>
                <p>斗是方的垫块，拱是弯的短木，一层斗一层拱往外挑。每一处都是槽对着槽咬合，从下往上放进去就装好了。点一件，看看它叫什么。</p>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="dgn-line">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={shaking ? 's' : shut ? 'c' : 'o'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                {shaking ? '每一层都滑开一点点，传到顶上，晃动已经小了' : shut ? '四十九件，严丝合缝' : '从下往上，一层一层放进去'}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="dock">
          <label className="dgn-range">
            合
            <input
              ref={range}
              type="range"
              min={0}
              max={1}
              step={0.001}
              defaultValue={1}
              aria-label="拆开的程度"
              onChange={(e) => {
                run.current?.stop()
                ctl.open.set(Number(e.target.value))
              }}
            />
            拆
          </label>
          <span className="dock-sep" />
          <button
            className="seg"
            disabled={shaking}
            onClick={() => {
              const start = () => {
                ctl.quake = 1
                setShaking(true)
                setTimeout(() => setShaking(false), 4300)
              }
              if (ctl.open.get() > 0.02) {
                to(0, 1.6)
                setTimeout(start, 1700)
              } else start()
            }}
          >
            <span>摇一摇</span>
          </button>
          <span className="dock-sep" />
          <Seg
            items={[
              { value: 'wood' as Finish, label: '素木' },
              { value: 'paint' as Finish, label: '彩画' },
            ]}
            value={finish}
            onChange={(f) => {
              ctl.finish = f
              setFinish(f)
            }}
          />
        </div>
        <p className="hint">点构件看名字 · 拖动旋转</p>
      </div>
    </div>
  )
}

const css = `
.dgn { background: radial-gradient(100% 90% at 66% 42%, #f3f4ec 0%, #e1e6da 54%, #c8d0c2 100%); cursor: grab; touch-action: none; }
.dgn canvas { display: block; }
.dgn .hero-copy { width: min(390px, calc(100% - 48px)); pointer-events: none; }
.dgn .hero-copy h1 { font-size: clamp(36px, 4.1vw, 60px); }
.dgn .scrim { --soft-bg: #e8ebe1; }
.dgn-line { height: 26px; margin-top: 18px; }
.hero-copy .dgn-line p { margin: 0; font: 500 14px/26px var(--sans); color: #8a4f1f; white-space: nowrap; }
.dgn-range { display: inline-flex; align-items: center; gap: 10px; padding: 0 10px; font: 500 13px/1 var(--sans); color: var(--fg-2); }
.dgn-range input { width: 168px; height: 34px; margin: 0; accent-color: #b8743c; cursor: pointer; }
.dgn .dock .seg:disabled { opacity: .4; }
@media (max-width: 760px) {
  .dgn .hero-copy h1 { font-size: 30px; }
  .dgn .hero-copy h1 br { display: none; }
  .dgn .hero-copy p { margin-top: 10px; font-size: 14px; line-height: 1.6; }
  .dgn-line { margin-top: 8px; }
  .dgn-range input { width: 92px; }
  .dgn .dock .seg { padding: 0 10px; flex: none; }
}
`
