import { RoundedBox } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { POSTER } from '../../lib/iso'
import { useStagedStudio } from './stagedStudio'
import type { Softbox } from './studioEnv'

/*
 * 滚进屏幕里 — the web page on the laptop is a real element. Each frame the four corners of the 3D screen are projected and
 * the element is pinned to them with a matrix3d. It is laid out at exactly the size it will have once the camera has
 * arrived, so at the end the matrix becomes the identity: no cross-fade, no swap, and from there on it simply scrolls.
 */

const SW = 3.04 // screen
const SH = SW / 1.6
const BW = 3.26 // body
const BD = 2.2
const T = { open: [0.25, 1.35], dive: [1.45, 3.25], page: 3.4 } // in viewport heights of scroll
const PAGE = 2 // how far the page inside goes on
const END = T.page + PAGE

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10)
const span = (v: number, [a, b]: number[]) => clamp01((v - a) / (b - a))

const LIGHTS: Softbox[] = [
  { pos: [0, 7, 1], size: [12, 9], intensity: 1.5, color: '#fff9ef' },
  { pos: [-7, 3, 3], size: [4, 8], intensity: 1.5, color: '#eef4ff' },
  { pos: [7, 3, 2], size: [4, 8], intensity: 1.1, color: '#ffeeda' },
  { pos: [0, 3, 8], size: [12, 5], intensity: 0.75 },
  { pos: [0, -6, 0], size: [16, 16], intensity: 0.55, color: '#e6dfd2' },
  { pos: [0, 2, -8], size: [14, 6], intensity: 0.8 },
]

/** the matrix3d that carries a w × h box onto four points (tl, tr, br, bl) */
function pin(w: number, h: number, q: number[]) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const sx = x0 - x1 + x2 - x3
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const sy = y0 - y1 + y2 - y3
  const det = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / det
  const k = (dx1 * sy - sx * dy1) / det
  const a = x1 - x0 + g * x1
  const b = x3 - x0 + k * x3
  const d = y1 - y0 + g * y1
  const e = y3 - y0 + k * y3
  return `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map((n) => +n.toFixed(9)).join(',')})`
}

const KEYS: [number, number, number][] = (() => {
  const rows = [
    [1.4, ...Array(12).fill(1), 1.4],
    [...Array(13).fill(1), 1.8],
    [1.6, ...Array(12).fill(1), 1.2],
    [1.9, ...Array(11).fill(1), 1.9],
    [2.4, ...Array(10).fill(1), 2.4],
    [1, 1, 1, 1.3, 5.4, 1.3, 1, 1, 1, 1],
  ]
  const W = 2.72
  const gap = 0.032
  const out: [number, number, number][] = []
  rows.forEach((r, j) => {
    const sum = r.reduce((a, b) => a + b, 0)
    const u = (W - gap * (r.length - 1)) / sum
    let x = -W / 2
    for (const k of r) {
      out.push([x + (k * u) / 2, -0.76 + j * 0.177, k * u])
      x += k * u + gap
    }
  })
  return out
})()

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', { willReadFrequently: true })!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Laptop({ at, screen, shade, onReady }: { at: MotionValue<number>; screen: RefObject<HTMLDivElement | null>; shade: RefObject<HTMLDivElement | null>; onReady: () => void }) {
  const root = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const keys = useRef<THREE.InstancedMesh>(null)
  const size = useThree((s) => s.size)
  const ready = useRef(false)
  useStagedStudio(root, () => ((ready.current = true), onReady()), LIGHTS)

  const M = useMemo(() => {
    const glow = canvasTex(256, 192, (g) => {
      const r = g.createRadialGradient(128, 0, 0, 128, 0, 190)
      r.addColorStop(0, 'rgba(160,226,232,.9)')
      r.addColorStop(0.5, 'rgba(90,180,196,.32)')
      r.addColorStop(1, 'rgba(60,150,170,0)')
      g.fillStyle = r
      g.fillRect(0, 0, 256, 192)
    })
    const blob = canvasTex(256, 192, (g) => {
      g.filter = 'blur(20px)'
      g.fillStyle = 'rgba(58,46,30,.85)'
      g.fillRect(46, 42, 164, 108)
    })
    const mark = canvasTex(256, 256, (g) => {
      g.strokeStyle = '#8d9296'
      g.lineWidth = 17
      g.lineCap = 'round'
      for (const y of [92, 134, 176]) {
        g.beginPath()
        for (let x = 40; x <= 216; x += 4) g.lineTo(x, y + Math.sin(((x - 40) / 176) * Math.PI * 4) * 13)
        g.stroke()
      }
    })
    return {
      shell: new THREE.MeshStandardMaterial({ color: '#d3d6d9', roughness: 0.38, metalness: 0.75 }),
      deck: new THREE.MeshStandardMaterial({ color: '#cfd2d5', roughness: 0.46, metalness: 0.6 }),
      well: new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: 0.8 }),
      key: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.55 }),
      glass: new THREE.MeshStandardMaterial({ color: '#08090a', roughness: 0.2, metalness: 0.2 }),
      pad: new THREE.MeshStandardMaterial({ color: '#c4c8cb', roughness: 0.32, metalness: 0.6 }),
      glow: new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }),
      blob: new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, toneMapped: false }),
      mark: new THREE.MeshBasicMaterial({ map: mark, transparent: true, depthWrite: false, toneMapped: false }),
      keyGeo: new RoundedBoxGeometry(1, 1, 1, 2, 0.12),
    }
  }, [])
  useEffect(() => {
    const m = new THREE.Matrix4()
    KEYS.forEach(([x, z, w], i) => keys.current!.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.052, z), new THREE.Quaternion(), new THREE.Vector3(w, 0.026, 0.146))))
    keys.current!.instanceMatrix.needsUpdate = true
  }, [])

  const V = useMemo(() => ({ c: new THREE.Vector3(), n: new THREE.Vector3(), up: new THREE.Vector3(), from: new THREE.Vector3(), dir: new THREE.Vector3(), p: new THREE.Vector3(), look: new THREE.Vector3(), q: new Float64Array(8) as unknown as number[] }), [])

  useFrame((state) => {
    if (!lid.current || !root.current) return
    const cam = state.camera as THREE.PerspectiveCamera
    const v = at.get()
    const open = ease(span(v, T.open))
    const dive = ease(span(v, T.dive))
    const angle = (open * 112 - dive * 4) * (Math.PI / 180)
    lid.current.rotation.x = -angle
    root.current.updateMatrixWorld(true)
    const { width: vw, height: vh } = size
    const aspect = vw / vh

    // the seat in front of the screen from which it exactly covers the viewport
    const L = lid.current.matrixWorld
    V.c.set(0, -0.041, BD / 2 + 0.0).applyMatrix4(L)
    V.n.set(0, -1, 0).transformDirection(L)
    V.up.set(0, 0, 1).transformDirection(L)
    const half = Math.tan(((cam.fov / 2) * Math.PI) / 180)
    const seat = aspect < 1.6 ? SH / 2 / half : SW / 2 / (half * aspect)

    // where it is watched from before that
    const wide = 1 / Math.min(1, aspect / 1.02)
    const turn = -0.52 + open * 0.52 + Math.sin(state.clock.elapsedTime * 0.35) * 0.04 * (1 - dive)
    const high = 0.62 - open * 0.36
    const far = (9.6 - open * 0.9) * wide
    V.from.set(Math.sin(turn) * Math.cos(high), Math.sin(high), Math.cos(turn) * Math.cos(high)).multiplyScalar(far)
    V.look.set(0, 0.1 + open * 0.62, 0).lerp(V.c, dive)
    V.from.add(V.p.set(0, 0.1 + open * 0.62, 0))
    V.dir.copy(V.from).sub(V.c)
    const d0 = V.dir.length()
    V.dir.divideScalar(d0).lerp(V.n, dive).normalize()
    cam.position.copy(V.c).addScaledVector(V.dir, d0 * Math.pow(seat / d0, dive))
    cam.up.set(0, 1, 0).lerp(V.up, dive * dive).normalize()
    cam.lookAt(V.look)
    const drop = POSTER ? 0.0 : (vw < 760 ? 0.03 : 0.135) * (1 - dive)
    cam.setViewOffset(vw, vh, 0, -drop * vh, vw, vh)
    cam.updateMatrixWorld()

    // pin the page
    const el = screen.current
    if (el) {
      const W = Math.max(vw, vh * 1.6)
      const H = W / 1.6
      const q = V.q
      ;[
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].forEach(([sx, sy], i) => {
        V.p.set((sx * SW) / 2, -0.041, BD / 2 + (sy * SH) / 2).applyMatrix4(L).project(cam)
        q[i * 2] = (V.p.x * 0.5 + 0.5) * vw
        q[i * 2 + 1] = (0.5 - V.p.y * 0.5) * vh
      })
      const area = (q[2] - q[0]) * (q[7] - q[1]) - (q[3] - q[1]) * (q[6] - q[0])
      const vis = ready.current && area > 40
      el.style.visibility = vis ? 'visible' : 'hidden'
      if (vis) el.style.transform = dive >= 0.99999 ? `translate(${(vw - W) / 2}px,${(vh - H) / 2}px)` : pin(W, H, q)
      el.style.pointerEvents = dive > 0.99 ? 'auto' : 'none'
      const on = clamp01((open - 0.22) / 0.4)
      if (shade.current) shade.current.style.opacity = String(1 - on)
      M.glow.opacity = on * 0.55 * (1 - dive)
    }
  })

  return (
    <group ref={root}>
      <mesh material={M.blob} rotation-x={-Math.PI / 2} position={[0, -0.066, 0.1]} scale={[5.1, 4.2, 1]}>
        <planeGeometry />
      </mesh>
      <RoundedBox args={[BW, 0.11, BD]} radius={0.045} smoothness={4} position-y={-0.02} material={M.shell} />
      <mesh material={M.deck} rotation-x={-Math.PI / 2} position-y={0.0365}>
        <planeGeometry args={[BW - 0.14, BD - 0.12]} />
      </mesh>
      <mesh material={M.well} rotation-x={-Math.PI / 2} position={[0, 0.038, -0.318]}>
        <planeGeometry args={[2.79, 1.1]} />
      </mesh>
      <instancedMesh ref={keys} args={[M.keyGeo, M.key, KEYS.length]} frustumCulled={false} />
      <mesh material={M.pad} rotation-x={-Math.PI / 2} position={[0, 0.0385, 0.68]}>
        <planeGeometry args={[1.18, 0.7]} />
      </mesh>
      <mesh material={M.glow} rotation-x={-Math.PI / 2} position={[0, 0.07, -0.1]}>
        <planeGeometry args={[BW - 0.16, BD - 0.2]} />
      </mesh>
      {/* the hinge is the origin of the lid; closed, it reaches forward over the keys */}
      <group position={[0, 0.082, -BD / 2]} ref={lid}>
        <RoundedBox args={[BW, 0.062, BD]} radius={0.028} smoothness={4} position={[0, 0, BD / 2]} material={M.shell} />
        <RoundedBox args={[BW - 0.05, 0.02, BD - 0.05]} radius={0.009} smoothness={3} position={[0, -0.028, BD / 2]} material={M.glass} />
        <mesh material={M.mark} rotation-x={-Math.PI / 2} position={[0, 0.0325, BD / 2]} rotation-z={Math.PI}>
          <planeGeometry args={[0.42, 0.42]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ the page in the screen */

const wave = (seed: number, amp: number) => {
  // four humps on 1600, twice, so that sliding by one width is seamless
  let d = 'M0 60'
  for (let i = 0; i < 8; i++) {
    const a = amp * (0.7 + 0.6 * Math.abs(Math.sin((i % 4) * 2.3 + seed)))
    d += ` q100 ${-a} 200 0 t200 0`
  }
  return d + ' V900 H0Z'
}
const SEA = [
  { c: '#8fc3bf', y: 56, a: 14, s: 46 },
  { c: '#5fa6a8', y: 62, a: 20, s: 34 },
  { c: '#3b868f', y: 69, a: 26, s: 25 },
  { c: '#236773', y: 77, a: 32, s: 18 },
  { c: '#154c5b', y: 87, a: 38, s: 13 },
]

/** left %, depth, width, seconds, swims right */
const FISH: [number, number, number, number, number][] = [
  [38, 120, 54, 26, 0], [42, 125, 40, 26, 0], [40, 130, 46, 27, 0], [45, 121, 34, 25, 0], [61, 172, 44, 31, 1], [58, 177, 58, 31, 1], [55, 170, 36, 30, 1], [47, 200, 30, 38, 0], [49, 203, 24, 38, 0],
]

function useSea() {
  const [on, setOn] = useState(false)
  const ctx = useRef<AudioContext | null>(null)
  useEffect(() => () => void ctx.current?.close(), [])
  const toggle = () => {
    if (ctx.current) {
      void ctx.current.close()
      ctx.current = null
      return setOn(false)
    }
    const a = new AudioContext()
    ctx.current = a
    const buf = a.createBuffer(2, a.sampleRate * 6, a.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      let b = 0
      for (let i = 0; i < d.length; i++) d[i] = b = b * 0.965 + (Math.random() * 2 - 1) * 0.12
    }
    const master = a.createGain()
    master.gain.setValueAtTime(0, a.currentTime)
    master.gain.linearRampToValueAtTime(0.5, a.currentTime + 1.5)
    master.connect(a.destination)
    // two swells of different length, never quite together
    for (const [period, freq] of [[9, 620], [13.7, 380]]) {
      const src = a.createBufferSource()
      src.buffer = buf
      src.loop = true
      const f = a.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = freq
      const g = a.createGain()
      g.gain.value = 0.42
      const lfo = a.createOscillator()
      lfo.frequency.value = 1 / period
      const d1 = a.createGain()
      d1.gain.value = 0.3
      const d2 = a.createGain()
      d2.gain.value = freq * 0.6
      lfo.connect(d1).connect(g.gain)
      lfo.connect(d2).connect(f.frequency)
      src.connect(f).connect(g).connect(master)
      src.start()
      lfo.start()
    }
    setOn(true)
  }
  return { on, toggle }
}

function Site({ inner, onTop }: { inner: MotionValue<number>; onTop: () => void }) {
  const sea = useSea()
  const y = useTransform(inner, (v) => `${-v * 100}dvh`)
  const sun = useTransform(inner, (v) => `${v * 34}dvh`)
  return (
    <motion.div className="its-site" style={{ y }}>
      <div className="its-sky">
        <motion.i className="its-sun" style={{ y: sun }} />
        {SEA.map((w, i) => (
          <div key={w.c} className="its-wave" style={{ top: `${w.y}dvh`, animationDuration: `${w.s}s`, animationDirection: i % 2 ? 'reverse' : 'normal' }}>
            <svg viewBox="0 0 3200 900" preserveAspectRatio="none" aria-hidden style={{ animationDuration: `${5 + i * 0.7}s` }}>
              <path d={wave(i * 1.7, w.a)} fill={w.c} />
            </svg>
          </div>
        ))}
        <div className="its-boat">
          <svg viewBox="0 0 90 90" width="90" height="90" aria-hidden>
            <path d="M44 8 V62 H14Z" fill="#fffaf0" />
            <path d="M49 20 L74 62 H49Z" fill="#f3b48a" />
            <path d="M8 66 H82 L70 82 H20Z" fill="#7b3f35" />
          </svg>
        </div>
        <div className="its-deep" />
        <div className="its-rays" />
        {FISH.map(([x, y, w, t, flip], i) => (
          <div key={i} className="its-fish" style={{ left: `${x}%`, top: `calc(60vw + ${y}dvh)`, width: w, animationDuration: `${t}s`, animationDelay: `${-t * (i * 0.37 % 1)}s`, animationDirection: flip ? 'alternate-reverse' : 'alternate' }}>
            <svg viewBox="0 0 60 28" aria-hidden style={{ transform: flip ? 'scaleX(-1)' : undefined }}>
              <path d="M4 14 C14 1 34 1 45 13 L57 4 C54 11 54 17 57 24 L45 15 C34 27 14 27 4 14Z" fill="currentColor" />
            </svg>
          </div>
        ))}
        <div className="its-whale">
          <svg viewBox="0 0 520 190" width="100%" aria-hidden>
            <path d="M20 112 C44 52 128 26 226 40 C320 53 376 92 440 84 C448 60 462 40 490 30 C492 52 488 66 476 80 C492 84 504 94 512 108 C486 112 462 108 444 102 C392 132 330 150 262 158 C250 172 226 182 198 184 C206 176 210 168 210 160 C110 160 36 150 20 112Z" fill="#174b5e" />
            <path d="M24 118 C80 134 150 138 214 132 C200 150 150 158 100 152 C60 148 34 136 24 118Z" fill="#2a6a7c" />
            <circle cx="82" cy="104" r="4.5" fill="#d9efec" />
          </svg>
        </div>
      </div>
      <div className="its-view">
        <section>
          <nav>
            <b>潮间</b>
            <span>声音</span>
            <span>专注</span>
            <span>睡前</span>
          </nav>
          <h2>听一会儿海</h2>
          <p>一块屏幕那么大的海边，工作累了就打开它。</p>
          <button onClick={sea.toggle}>{sea.on ? '停下' : '听听看'}</button>
        </section>
        <section className="its-feats">
          {[
            ['声音是活的', '浪有大有小，间隔也不一样，听一下午不会重样。'],
            ['跟着你的节奏', '专注二十五分钟，潮水就退五分钟，提醒你站起来。'],
            ['睡前慢慢退远', '定好时间，浪会一点点走远，屏幕跟着暗下来。'],
          ].map(([t, d]) => (
            <div key={t}>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </section>
        <section className="its-last">
          <h2>海就在屏幕里</h2>
          <p>你已经进来了。想出去，往回滚就行。</p>
          <button onClick={onTop}>回到岸上</button>
        </section>
      </div>
    </motion.div>
  )
}

export default function IntoScreen() {
  const scroller = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const raw = useMotionValue(POSTER ? 1.42 : 0)
  const soft = useSpring(raw, { stiffness: 120, damping: 26, mass: 0.5 })
  const at = POSTER ? raw : soft
  // once inside, the page follows the wheel directly, like any other page
  const inner = useTransform(raw, (v) => Math.min(PAGE, Math.max(0, v - T.page)))
  const a = useTransform(at, [0, 0.3, 0.55], [1, 1, 0])
  const b = useTransform(at, [0.75, 1.05, 1.5, 1.95], [0, 1, 1, 0])
  const ay = useTransform(at, [0, 0.55], [0, -40])
  const by = useTransform(at, [0.75, 1.05, 1.5, 1.95], [36, 0, 0, -50])
  const [ready, setReady] = useState(false)

  return (
    <div
      ref={scroller}
      className="stage its"
      onScroll={(e) => raw.set(e.currentTarget.scrollTop / e.currentTarget.clientHeight)}
    >
      <style>{css}</style>
      <div className="its-stick">
        <Canvas dpr={[1, 2]} camera={{ fov: 28, near: 0.05, far: 60 }} gl={{ antialias: true, alpha: true }}>
          <Laptop at={at} screen={screen} shade={shade} onReady={() => setReady(true)} />
        </Canvas>
        <div ref={screen} className="its-screen" data-ready={ready || undefined}>
          <Site inner={inner} onTop={() => scroller.current!.scrollTo({ top: 0, behavior: 'smooth' })} />
          <div ref={shade} className="its-off" />
        </div>
        <div className="overlay its-copy">
          <motion.h1 style={{ opacity: a, y: ay }}>合着，是一台电脑</motion.h1>
          <motion.h1 style={{ opacity: b, y: by }}>掀开，是一片海</motion.h1>
          <motion.p style={{ opacity: a }}>往下滚</motion.p>
        </div>
      </div>
      <div style={{ height: `${END * 100}dvh` }} />
    </div>
  )
}

const css = `
.its { overflow: hidden auto; background: #e8e4dc; }
.its-stick { position: sticky; top: 0; height: 100dvh; overflow: hidden; background: radial-gradient(80% 70% at 50% 62%, #f5f2ec, #e3ddd2 78%, #d8d1c3); }
.its-screen { position: absolute; left: 0; top: 0; width: max(100vw, 160dvh); height: max(62.5vw, 100dvh); overflow: hidden; transform-origin: 0 0; visibility: hidden; background: #bfe0dc; }
.its-off { position: absolute; inset: 0; background: #08090a; pointer-events: none; }
.its-site { position: absolute; left: 0; top: calc((max(62.5vw, 100dvh) - 100dvh) / 2); width: 100%; height: 300dvh; }
.its-sky { position: absolute; inset: -60vw 0 -60vw; background: linear-gradient(#f3d9b8, #f3d9b8 60vw, #f6e3c8 calc(60vw + 26dvh), #cfe3da calc(60vw + 58dvh)); }
.its-sky > * { position: absolute; }
.its-sun { left: 50%; top: calc(60vw + 30dvh); width: 34dvh; height: 34dvh; margin-left: -17dvh; border-radius: 50%; background: #fff6e4; }
.its-wave { left: 0; margin-top: 60vw; width: 200%; height: 60dvh; animation: its-slide linear infinite; will-change: transform; }
.its-wave svg { display: block; width: 100%; height: 100%; animation: its-swell ease-in-out infinite alternate; }
.its-boat { left: calc(50% + clamp(84px, 14vw, 240px)); top: calc(60vw + 63.5dvh); animation: its-bob 5s ease-in-out infinite alternate; }
.its-rays { left: 0; right: 0; top: calc(60vw + 100dvh); height: 110dvh; background: repeating-linear-gradient(104deg, rgba(190,236,232,.13) 0 4vw, transparent 7vw 13vw, rgba(190,236,232,.07) 16vw 18vw, transparent 21vw 27vw); mask: linear-gradient(transparent, #000 24%, transparent 92%); }
.its-fish { color: #6fb3b5; opacity: .5; animation: its-swim ease-in-out infinite; }
.its-fish svg { display: block; }
.its-whale { left: calc(50% + 6vw); top: calc(60vw + 206dvh); width: clamp(260px, 36vw, 560px); animation: its-swim 34s ease-in-out infinite alternate; }
@keyframes its-swim { from { transform: translate(9vw, 6px); } to { transform: translate(-13vw, -8px); } }
@keyframes its-slide { to { transform: translateX(-50%); } }
@keyframes its-swell { from { transform: translateY(-5px); } to { transform: translateY(8px); } }
@keyframes its-bob { from { transform: translateY(-4px) rotate(-4deg); } to { transform: translateY(6px) rotate(5deg); } }
.its-deep { left: 0; right: 0; top: calc(60vw + 128dvh); bottom: 0; background: linear-gradient(rgba(21,76,91,0), #154c5b 0, #0c3040 90dvh, #071d2a 170dvh); }
.its-view { position: absolute; left: 50%; top: 0; width: 100vw; margin-left: -50vw; color: #14323a; text-align: center; font-family: var(--sans); }
.its-view section { position: relative; display: flex; flex-direction: column; align-items: center; height: 100dvh; padding: 0 24px; }
.its-view nav { display: flex; align-items: center; gap: 26px; margin-top: 78px; font-size: 14px; }
.its-view nav b { font-size: 17px; }
.its-view h2 { margin: clamp(20px, 5dvh, 60px) 0 0; font: 600 clamp(46px, 7.2vw, 108px)/1.05 var(--display); letter-spacing: -.04em; }
.its-view section > p { margin: 18px 0 0; font-size: 17px; line-height: 1.7; }
.its-view button { height: 46px; margin-top: 24px; padding: 0 24px; border: 0; border-radius: 23px; background: #14323a; color: #fff; font: 500 15px/1 var(--sans); cursor: pointer; }
.its-view .its-feats { display: grid; grid-template-columns: repeat(3, minmax(0, 300px)); align-content: center; justify-content: center; gap: 56px; color: #eaf5f3; text-align: left; }
.its-feats h3 { margin: 0; font: 600 30px/1.25 var(--display); letter-spacing: -.02em; }
.its-feats p { margin: 12px 0 0; font-size: 16px; line-height: 1.75; color: rgba(234,245,243,.82); }
.its-last { justify-content: center; color: #eaf5f3; }
.its-last h2 { margin-top: 0; font-size: clamp(38px, 5.4vw, 80px); }
.its-last button { background: #f3d9b8; color: #14323a; }
.its-copy { pointer-events: none; text-align: center; }
.its-copy > * { position: absolute; left: 24px; right: 24px; pointer-events: none; }
.its-copy h1 { top: clamp(92px, 13vh, 150px); margin: 0; font: 600 clamp(38px, 5.6vw, 84px)/1.05 var(--display); letter-spacing: -.04em; color: #23211d; }
.its-copy p { bottom: 34px; margin: 0; font-size: 15px; color: #57534c; }
.its-copy p::after { content: ''; display: block; width: 1px; height: 26px; margin: 10px auto 0; background: #57534c; animation: its-drip 1.8s var(--ease-out) infinite; transform-origin: top; }
@keyframes its-drip { from { transform: scaleY(0); } to { transform: scaleY(1); opacity: 0; } }
@media (max-width: 760px) {
  .its-view .its-feats { grid-template-columns: 1fr; gap: 34px; padding: 0 32px; }
  .its-feats h3 { font-size: 22px; }
  .its-feats p { margin-top: 6px; font-size: 15px; }
  .its-view nav { gap: 18px; }
  .its-copy h1 { top: 118px; }
}
@media (prefers-reduced-motion: reduce) { .its-wave, .its-wave svg, .its-boat, .its-fish, .its-whale, .its-copy p::after { animation: none; } }
`
