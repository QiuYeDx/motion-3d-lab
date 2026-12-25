import { Canvas, useFrame } from '@react-three/fiber'
import { AnimatePresence, animate, motion, useMotionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'
import { PAGE_D, PAGE_W, boatParts, buildSpreads, type Part, type Spread } from './popupPages'

/*
 * 立体书 — a 90° pop-up book. Leaf j swings from standing (90°) to lying (0°) as `turn` goes from j − 1 to j. Between two
 * leaves every part is glued through strips parallel to the pages, i.e. a chain of parallelograms: a point at height a
 * and distance b sits at a·U + b·V, with U along the standing leaf and V along the lying one. That is all a pop-up does,
 * so one sheared matrix folds a whole spread flat without bending a single sheet.
 */

const LEAF = 0.05
const rad = Math.PI / 2
type Ctl = { turn: MotionValue<number>; yaw: MotionValue<number> }

const leafAngle = (j: number, turn: number) => rad * Math.min(1, Math.max(0, j - turn))

/** the printed face of a leaf */
function face(kind: 'sky' | 'floor', a: string, b: string) {
  const c = document.createElement('canvas')
  c.width = 540
  c.height = 350
  const g = c.getContext('2d', { willReadFrequently: true })!
  const l = g.createLinearGradient(0, 0, 0, 350)
  l.addColorStop(0, a)
  l.addColorStop(1, b)
  g.fillStyle = '#fbf4e6'
  g.fillRect(0, 0, 540, 350)
  g.fillStyle = l
  g.fillRect(12, 12, 516, 326)
  g.globalAlpha = 0.05
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = i % 2 ? '#fff' : '#000'
    g.fillRect(Math.random() * 540, Math.random() * 350, 2, 1)
  }
  g.globalAlpha = kind === 'floor' ? 0.16 : 0
  g.strokeStyle = '#fff'
  g.lineWidth = 2
  for (let y = 40; y < 340; y += 24) {
    g.beginPath()
    for (let x = 20; x <= 520; x += 8) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 3)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function Piece({ part, clock }: { part: Part; clock: { t: number } }) {
  const g = useRef<THREE.Mesh>(null)
  const m = part.move
  useFrame(() => {
    if (!m || !g.current) return
    const a = clock.t * m.speed + (m.phase ?? 0)
    const o = g.current
    if (m.kind === 'spin') o.rotation.z = m.amp === 1 ? a : Math.sin(a) * m.amp
    else if (m.kind === 'bob' || m.kind === 'rise') o.position.y = (part.y ?? 0) + Math.sin(a) * m.amp
    else o.position.x = (part.x ?? 0) + Math.sin(a) * m.amp
  })
  return (
    <>
      <mesh ref={g} geometry={part.geo} position={[part.x ?? 0, part.y ?? 0, part.z]} castShadow receiveShadow>
        <meshLambertMaterial color={part.color} />
      </mesh>
      {part.strut?.map(([y, x], i) => (
        <mesh key={i} position={[x, y, part.z / 2]}>
          <boxGeometry args={[0.16, 0.012, part.z]} />
          <meshLambertMaterial color="#efe3cc" />
        </mesh>
      ))}
    </>
  )
}

function Boat({ spread, clock, k, turn }: { spread: Spread; clock: { t: number }; k: number; turn: MotionValue<number> }) {
  const g = useRef<THREE.Group>(null)
  const G = useMemo(boatParts, [])
  const b = spread.boat
  useFrame(() => {
    // sails across while the spread is open, on its way from the last page to the next
    const u = Math.min(1, Math.max(0, turn.get() - k + 0.5))
    const drift = Math.sin(clock.t * 0.35 + k) * 0.35
    g.current!.position.set(b.from + (b.to - b.from) * u + drift, b.y + Math.sin(clock.t * 1.5 + k) * 0.045, b.z)
    g.current!.rotation.z = b.tilt * 0.4 + Math.sin(clock.t * 1.2 + k * 2) * b.tilt * 0.55
  })
  return (
    <group ref={g} scale={[1.15, 1.15, 1]}>
      <mesh geometry={G.sail} castShadow receiveShadow>
        <meshLambertMaterial color="#e8573f" />
      </mesh>
      <mesh geometry={G.fold} position-z={0.031}>
        <meshLambertMaterial color="#b93a28" />
      </mesh>
      <mesh geometry={G.hull} position-z={0.02} castShadow receiveShadow>
        <meshLambertMaterial color="#f06a4e" />
      </mesh>
    </group>
  )
}

function Book({ ctl }: { ctl: Ctl }) {
  useScreenWarmup()
  const root = useRef<THREE.Group>(null)
  const leaves = useRef<(THREE.Group | null)[]>([])
  const folds = useRef<(THREE.Group | null)[]>([])
  const clock = useMemo(() => ({ t: 1.2 }), [])
  const S = useMemo(() => {
    const spreads = buildSpreads()
    const n = spreads.length
    // leaf j: its front is the back wall of spread j − 1, its back the floor of spread j
    const mats = Array.from({ length: n + 1 }, (_, j) => {
      const edge = new THREE.MeshLambertMaterial({ color: '#f7eedd' })
      const cover = new THREE.MeshLambertMaterial({ color: '#c8452f' })
      const wall = j > 0 ? new THREE.MeshLambertMaterial({ map: face('sky', ...spreads[j - 1].sky) }) : cover
      const floor = j < n ? new THREE.MeshLambertMaterial({ map: face('floor', spreads[j].floor, spreads[j].floor) }) : cover
      return [edge, edge, edge, edge, wall, floor]
    })
    return { spreads, n, mats, X: new THREE.Vector3(1, 0, 0), U: new THREE.Vector3(), V: new THREE.Vector3() }
  }, [])
  useFrame((_, raw) => {
    if (!POSTER) clock.t += Math.min(raw, 1 / 30)
    const t = ctl.turn.get()
    root.current!.rotation.y = ctl.yaw.get()
    const ang = (j: number) => leafAngle(j, t)
    // where leaf j hinges: the pile grows upwards when lying and backwards when standing
    const y = (j: number) => LEAF * j * (1 - ang(j) / rad)
    const z = (j: number) => -LEAF * j * (ang(j) / rad)
    leaves.current.forEach((g, j) => {
      if (!g) return
      g.position.set(0, y(j), z(j))
      g.rotation.x = -ang(j)
    })
    folds.current.forEach((g, k) => {
      if (!g) return
      const a = ang(k)
      const b = ang(k + 1)
      g.visible = b - a > 0.035
      if (!g.visible) return
      S.U.set(0, Math.sin(b), Math.cos(b))
      S.V.set(0, Math.sin(a), Math.cos(a))
      g.matrix.makeBasis(S.X, S.U, S.V)
      g.matrix.setPosition(0, y(k) + (LEAF / 2) * Math.cos(a), z(k) + LEAF / 2)
      g.matrixWorldNeedsUpdate = true
    })
  })
  return (
    <group ref={root}>
      {S.mats.map((m, j) => (
        <group key={j} ref={(g) => void (leaves.current[j] = g)}>
          {/* built lying down, spine at z = 0, reaching towards the reader; +y is the back of the leaf */}
          <mesh position={[0, 0, PAGE_D / 2]} rotation-x={Math.PI / 2} material={m} castShadow receiveShadow>
            <boxGeometry args={[PAGE_W, PAGE_D, LEAF * 0.82]} />
          </mesh>
          {(j === 0 || j === S.n) && (
            <mesh position={[0, j ? 0.055 : -0.055, PAGE_D / 2]} castShadow receiveShadow>
              <boxGeometry args={[PAGE_W + 0.26, 0.07, PAGE_D + 0.16]} />
              <meshLambertMaterial color="#c8452f" />
            </mesh>
          )}
        </group>
      ))}
      {S.spreads.map((s, k) => (
        <group key={k} ref={(g) => void (folds.current[k] = g)} matrixAutoUpdate={false}>
          {s.parts.map((p, i) => (
            <Piece key={i} part={p} clock={clock} />
          ))}
          <Boat spread={s} clock={clock} k={k} turn={ctl.turn} />
        </group>
      ))}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.092} receiveShadow>
        <circleGeometry args={[24, 64]} />
        <shadowMaterial transparent opacity={0.2} color="#6b3f22" />
      </mesh>
    </group>
  )
}

function Rig() {
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const d = (POSTER ? 11.6 : 14.4) * Math.max(1, (mobile ? 0.95 : 1.42) / (size.width / size.height))
    const el = 0.4
    cam.position.set(0, Math.sin(el) * d + 0.9, Math.cos(el) * d + 1)
    cam.lookAt(0, 1.25, 1)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.18 * size.width, (POSTER ? 0 : mobile ? 0.16 : 0.02) * size.height, size.width, size.height)
  }, -1)
  return null
}

const TITLES = [
  { title: '出发', lines: '雪化了，溪水涨起来。有人折了只红纸船，放进水里。' },
  { title: '入海', lines: '溪水一路往低处走，最后都到了海里。浪比纸船高，鲸鱼比浪还大。' },
  { title: '进城', lines: '潮水把它推进一座运河上的城。天快黑了，窗子一层层亮着。' },
  { title: '上天', lines: '夜里起了风，水面和天空连成一片。纸船没有回头，顺着星星一直漂。' },
]
const SKIES = [
  ['#fdf0df', '#f6dcc2'],
  ['#eef7f4', '#cfe7e4'],
  ['#fdeeda', '#f3d0bd'],
  ['#e9e8f7', '#c9c9ea'],
]

export default function PopupBook() {
  const turn = useMotionValue(POSTER ? 1 : -1)
  const yaw = useMotionValue(POSTER ? 0.22 : 0.16)
  const ctl = useMemo<Ctl>(() => ({ turn, yaw }), [turn, yaw])
  const [page, setPage] = useState(0)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const auto = useRef(true)
  const go = (p: number, velocity = 0) => {
    const to = Math.min(TITLES.length - 1, Math.max(0, p))
    setPage(to)
    run.current?.stop()
    const far = Math.abs(to - turn.get())
    run.current = far > 1.6 ? animate(turn, to, { duration: 0.6 + far * 0.35, ease: [0.45, 0, 0.2, 1] }) : animate(turn, to, { type: 'spring', stiffness: 46, damping: 10.5, velocity })
  }
  useEffect(() => {
    if (POSTER) return
    // the cover falls open, then the book turns itself until someone takes over
    const a = setTimeout(() => go(0), 500)
    let p = 0
    const id = setInterval(() => {
      if (!auto.current) return
      p = (p + 1) % TITLES.length
      go(p)
    }, 7000)
    return () => {
      clearTimeout(a)
      clearInterval(id)
      run.current?.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
      if (!d) return
      auto.current = false
      go(Math.round(turn.get()) + d)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const drag = useRef<{ id: number; x: number; y: number; axis: 0 | 1 | 2; from: number } | null>(null)
  const wheel = useRef(0)
  const end = () => {
    const d = drag.current
    drag.current = null
    if (d?.axis !== 1) return
    const v = turn.getVelocity()
    const moved = turn.get() - d.from
    go(Math.round(d.from) + (Math.abs(moved) > 0.22 || Math.abs(v) > 1.2 ? Math.sign(moved || v) : 0), v)
  }
  return (
    <div
      className="stage pop"
      onWheel={(e) => {
        const now = performance.now()
        if (now < wheel.current || Math.abs(e.deltaY) < 8) return
        wheel.current = now + 750
        auto.current = false
        go(page + Math.sign(e.deltaY))
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: 0, from: Math.round(turn.get()) }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d?.id !== e.pointerId) return
        const dx = e.clientX - d.x
        const dy = e.clientY - d.y
        if (!d.axis) {
          if (Math.hypot(dx, dy) < 6) return
          d.axis = Math.abs(dy) > Math.abs(dx) ? 1 : 2
          if (d.axis === 1) {
            auto.current = false
            run.current?.stop()
          }
          d.x = e.clientX
          d.y = e.clientY
          return
        }
        // pulling the standing page down towards you turns it
        if (d.axis === 1) turn.set(Math.min(TITLES.length - 0.75, Math.max(-0.85, d.from + dy / 260)))
        else {
          yaw.set(Math.min(0.75, Math.max(-0.75, yaw.get() + dx * 0.004)))
          d.x = e.clientX
        }
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <style>{css}</style>
      <AnimatePresence initial={false}>
        <motion.div key={page} className="pop-bg" style={{ background: `radial-gradient(100% 90% at 66% 44%, ${SKIES[page][0]} 0%, ${SKIES[page][1]} 100%)` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.1 }} />
      </AnimatePresence>
      <Canvas flat shadows="percentage" dpr={[1, 2]} camera={{ fov: 30, near: 1, far: 80 }} gl={{ antialias: true, alpha: true }}>
        <Rig />
        <hemisphereLight args={['#ffffff', '#e3c4a8', 1.75]} />
        <directionalLight position={[-5, 9, 8]} intensity={1.75} color="#fff2dd" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-5} shadow-bias={-0.0006} shadow-normalBias={0.012} shadow-radius={4} />
        <Book ctl={ctl} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" style={{ '--soft-bg': SKIES[page][0] } as React.CSSProperties} />
          <p className="kicker">
            <i />
            小纸船 · 第 {page + 1} 页
          </p>
          <div className="pop-text">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={page} initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -12, filter: 'blur(6px)' }} transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}>
                <h1>{TITLES[page].title}</h1>
                <p>{TITLES[page].lines}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="dock">
          <button
            className="seg"
            disabled={page === 0}
            onClick={() => {
              auto.current = false
              go(page - 1)
            }}
          >
            <span>上一页</span>
          </button>
          <span className="dock-sep" />
          {TITLES.map((t, i) => (
            <button
              key={t.title}
              className="seg"
              aria-pressed={i === page}
              onClick={() => {
                auto.current = false
                go(i)
              }}
            >
              {i === page && <motion.span layoutId="pop-page" className="seg-bg" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
              <span>{t.title}</span>
            </button>
          ))}
          <span className="dock-sep" />
          <button
            className="seg"
            onClick={() => {
              auto.current = false
              go(page === TITLES.length - 1 ? 0 : page + 1)
            }}
          >
            <span>{page === TITLES.length - 1 ? '从头翻' : '下一页'}</span>
          </button>
        </div>
        <p className="hint">上下拖动翻页 · 左右拖动转动</p>
      </div>
    </div>
  )
}

const css = `
.pop { background: #f6dcc2; cursor: grab; touch-action: none; }
.pop:active { cursor: grabbing; }
.pop-bg { position: absolute; inset: 0; }
.pop canvas { display: block; }
.pop .hero-copy { width: min(370px, calc(100% - 48px)); pointer-events: none; }
.pop .hero-copy h1 { font-size: clamp(56px, 6.4vw, 96px); }
.pop .hero-copy .kicker i { background: #e8573f; }
.pop-text { position: relative; min-height: 220px; }
.pop .dock .seg:disabled { opacity: .35; }
@media (max-width: 760px) {
  .pop .hero-copy h1 { font-size: 44px; }
  .pop .hero-copy .kicker { margin-bottom: 8px; }
  .pop-text { min-height: 128px; }
  .pop-text p { margin-top: 10px; font-size: 14px; line-height: 1.6; }
  .pop .dock .seg { padding: 0 9px; flex: none; }
}
`
