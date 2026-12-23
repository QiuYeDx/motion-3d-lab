import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { PLANETS, helio, moonPhase } from './ephemeris'
import { STUDIO, useStudioStart, type Softbox } from './studioEnv'

/*
 * 太阳系仪 — a brass orrery whose hands are set by an ephemeris instead of a gear train: every arm points along its
 * planet's true heliocentric longitude for the shown date (see ephemeris.ts). Distances and sizes are squeezed to fit a
 * table. The plate is engraved with the 24 solar terms, placed where the Earth stands when each one begins.
 */

const BG = '#14110f'
const DAY = 86400000
const PLANE = 1.72 // height the planets share
const ORBIT = [0.86, 1.22, 1.68, 2.14, 2.86, 3.56, 4.12, 4.62]
const SIZE = [0.085, 0.135, 0.145, 0.11, 0.3, 0.24, 0.185, 0.18]
const MIN = Date.UTC(1800, 0, 1)
const MAX = Date.UTC(2200, 11, 31)
const TERMS = ['春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰']
const rad = (d: number) => (d * Math.PI) / 180

type Speed = 1 | 30 | 365
const SPEEDS: { value: Speed; label: string }[] = [
  { value: 1, label: '1 天/秒' },
  { value: 30, label: '1 月/秒' },
  { value: 365, label: '1 年/秒' },
]
type Ctl = {
  time: MotionValue<number>
  speed: number
  playing: boolean
  held: boolean
  spin: MotionValue<number>
  focus: number // planet index or −1
  zoom: MotionValue<number>
}

/* ------------------------------------------------------------------ painted things */

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', { willReadFrequently: true })!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function seeded(n: number) {
  let s = n * 7919 + 13
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}
/** bands of colour with ragged edges; `spots` are blobs [hue colour, count, size] */
const planetTex = (seed: number, bands: string[], rough: number, spots: [string, number, number][] = []) =>
  tex(512, 256, (g, w, h) => {
    const rnd = seeded(seed)
    const n = bands.length
    bands.forEach((c, i) => {
      g.fillStyle = c
      const y = (i / n) * h
      g.beginPath()
      g.moveTo(0, h)
      const a = rnd() * 6
      for (let x = 0; x <= w; x += 8) {
        const u = (x / w) * Math.PI * 2 // whole waves only, so the seam closes
        g.lineTo(x, i ? y + (Math.sin(u * 3 + a) + 0.6 * Math.sin(u * 7 + a * 2)) * rough : 0)
      }
      g.lineTo(w, h)
      g.fill()
    })
    for (const [c, count, size] of spots) {
      g.fillStyle = c
      for (let i = 0; i < count; i++) {
        const x = rnd() * w
        const y = h * (0.12 + rnd() * 0.76)
        const k = size * (0.4 + rnd())
        for (const off of [0, -w, w]) {
          g.beginPath()
          for (let j = 0; j <= 14; j++) {
            const an = (j / 14) * Math.PI * 2
            const q = k * (0.75 + 0.35 * Math.sin(an * 3 + i))
            g.lineTo(x + off + Math.cos(an) * q * 1.5, y + Math.sin(an) * q)
          }
          g.fill()
        }
      }
    }
  })
const TEXTURES = () => [
  planetTex(1, ['#8f8880'], 0, [['#7a736c', 34, 9], ['#a59d93', 26, 7]]),
  planetTex(2, ['#e8cf9a', '#f2e0b4', '#e2c184', '#f0dcae', '#e5c78e'], 9),
  planetTex(3, ['#2a62b8'], 0, [['#4c9a5a', 9, 30], ['#c2a868', 5, 15], ['rgba(255,255,255,.8)', 22, 11]]),
  planetTex(4, ['#f3e4d8', '#c2542f', '#b2482a', '#c86037', '#b85030', '#c45a34', '#c45a34', '#c45a34', '#c45a34', '#e9d2c2'], 5, [['#8c3a24', 11, 15]]),
  planetTex(5, ['#b98a62', '#ecd9bb', '#c48a5c', '#f1e2c8', '#b9764a', '#e9d0a8', '#c9966a', '#e8d6bb', '#a97c5a'], 4, [['#c4553a', 1, 17]]),
  planetTex(6, ['#cdb27c', '#ead8a8', '#d9c08a', '#f0e2b8', '#d6bb84', '#e6d3a0', '#c7ab74'], 2),
  planetTex(7, ['#9fd8dc', '#aee2e4', '#a4dcdf'], 2),
  planetTex(8, ['#2f55c8', '#3c66d8', '#2b4cbc', '#4470de'], 5, [['#213c9c', 2, 13], ['rgba(255,255,255,.7)', 5, 5]]),
]

/** the engraved ring: solar terms at the Earth's heliocentric longitude, months of the sky every 30° */
const dialTex = () =>
  tex(2048, 2048, (g, w) => {
    g.translate(w / 2, w / 2)
    g.fillStyle = '#241812'
    g.fillRect(-w / 2, -w / 2, w, w)
    const R = w / 2
    const ring = (r: number, lw: number, a: number) => {
      g.strokeStyle = `rgba(232,188,104,${a})`
      g.lineWidth = lw
      g.beginPath()
      g.arc(0, 0, r * R, 0, Math.PI * 2)
      g.stroke()
    }
    ring(0.985, 6, 0.9)
    ring(0.955, 2, 0.6)
    ring(0.85, 3, 0.7)
    for (let d = 0; d < 360; d++) {
      const a = -rad(d)
      const l = d % 15 === 0 ? 0.03 : d % 5 === 0 ? 0.018 : 0.01
      g.strokeStyle = `rgba(232,188,104,${d % 5 === 0 ? 0.85 : 0.45})`
      g.lineWidth = d % 15 === 0 ? 4 : 2
      g.beginPath()
      g.moveTo(Math.cos(a) * R * 0.955, Math.sin(a) * R * 0.955)
      g.lineTo(Math.cos(a) * R * (0.955 - l), Math.sin(a) * R * (0.955 - l))
      g.stroke()
    }
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    TERMS.forEach((t, i) => {
      const a = -rad(i * 15 + 180)
      g.save()
      g.rotate(a + Math.PI / 2)
      g.translate(0, -R * 0.89)
      g.fillStyle = i % 6 === 0 ? '#ffdc94' : '#d9ae62'
      g.font = `${i % 6 === 0 ? 700 : 500} 45px "Songti SC", "STSong", "SimSun", serif`
      g.fillText(t, 0, 0)
      g.restore()
    })
    // faint star field inside, and rays under the arms
    const rnd = seeded(5)
    for (let i = 0; i < 520; i++) {
      const a = rnd() * Math.PI * 2
      const r = Math.sqrt(rnd()) * 0.83 * R
      g.fillStyle = `rgba(240,205,140,${0.15 + rnd() * 0.5})`
      g.beginPath()
      g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.8 + rnd() * 2, 0, Math.PI * 2)
      g.fill()
    }
    for (const o of ORBIT) ring((o / 5.75) * 1, 1.5, 0.22)
  })

function gear(r: number, teeth: number, depth: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < teeth; i++)
    for (const [f, k] of [
      [0, 0],
      [0.2, 1],
      [0.5, 1],
      [0.7, 0],
    ]) {
      const a = ((i + f) / teeth) * Math.PI * 2
      const q = r + k * 0.045
      if (!i && !f) s.moveTo(q, 0)
      else s.lineTo(Math.cos(a) * q, Math.sin(a) * q)
    }
  s.closePath()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const h = new THREE.Path()
    h.absarc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.2, 0, Math.PI * 2, true)
    s.holes.push(h)
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 16 }).rotateX(-Math.PI / 2)
}

/* ------------------------------------------------------------------ the machine */

const ENV: Softbox[] = [
  ...STUDIO,
  { pos: [0, 1, 10], size: [24, 10], intensity: 0.2, color: '#ffdcb0' },
  { pos: [0, 1, -10], size: [24, 10], intensity: 0.16, color: '#ffd2a0' },
  { pos: [10, 1, 0], size: [24, 10], intensity: 0.16, color: '#ffdcb0' },
  { pos: [-10, 1, 0], size: [24, 10], intensity: 0.2, color: '#ffdcb0' },
]
const _p = new THREE.Vector3()
const _t = new THREE.Vector3()

function Machine({ ctl, onPick, onDate }: { ctl: Ctl; onPick: (i: number) => void; onDate: (ms: number) => void }) {
  const root = useRef<THREE.Group>(null)
  const arms = useRef<(THREE.Group | null)[]>([])
  const balls = useRef<(THREE.Group | null)[]>([])
  const moon = useRef<THREE.Group>(null)
  const train = useRef<(THREE.Mesh | null)[]>([])
  const glow = useRef<THREE.Mesh>(null)
  const cam = useRef({ p: new THREE.Vector3(), l: new THREE.Vector3(0, 0.9, 0), init: false })
  useStudioStart(root, () => {}, ENV)
  const S = useMemo(
    () => ({
      brass: new THREE.MeshStandardMaterial({ color: '#d8a650', metalness: 1, roughness: 0.27 }),
      dark: new THREE.MeshStandardMaterial({ color: '#8a6430', metalness: 1, roughness: 0.42 }),
      wood: new THREE.MeshStandardMaterial({ color: '#4a2817', roughness: 0.42 }),
      dial: new THREE.MeshStandardMaterial({ map: dialTex(), roughness: 0.5, metalness: 0.15 }),
      planets: TEXTURES().map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.72 })),
      ring: new THREE.MeshStandardMaterial({
        map: tex(256, 8, (g) => {
          const rnd = seeded(3)
          for (let x = 0; x < 256; x++) {
            const gap = Math.abs(x - 172) < 9
            const v = 170 + Math.sin(x * 0.2) * 22 + rnd() * 34
            g.fillStyle = gap ? 'rgba(0,0,0,0)' : `rgba(${v + 30},${v + 8},${v - 40},${0.72 + 0.25 * Math.sin(x * 0.09)})`
            g.fillRect(x, 0, 1, 8)
          }
        }),
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.8,
      }),
      base: new THREE.LatheGeometry(
        ([[0, -0.62], [5.0, -0.62], [5.35, -0.56], [5.5, -0.42], [5.62, -0.36], [5.86, -0.3], [6.0, -0.16], [5.98, -0.03], [5.88, 0.0], [5.78, 0.0]] as const).map(([x, y]) => new THREE.Vector2(x, y)),
        128,
      ),
      gears: [gear(0.92, 48, 0.06), gear(0.74, 38, 0.06), gear(0.56, 30, 0.06), gear(0.4, 22, 0.06)],
      saturn: (() => {
        // u runs outwards, so the strip texture becomes concentric rings
        const g = new THREE.RingGeometry(0.31, 0.56, 96, 1)
        const p = g.attributes.position
        const uv = g.attributes.uv
        for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 0.31) / 0.25, 0.5)
        return g
      })(),
      day: -1,
      t: 0,
    }),
    [],
  )

  useFrame(({ camera, size }, raw) => {
    const dt = Math.min(raw, 1 / 30)
    S.t += dt
    if (ctl.playing && !ctl.held && !POSTER) {
      let ms = ctl.time.get() + dt * ctl.speed * DAY
      if (ms > MAX) ms = MIN
      ctl.time.set(ms)
    }
    const ms = ctl.time.get()
    const day = Math.floor(ms / DAY)
    if (day !== S.day) {
      S.day = day
      onDate(ms)
    }
    PLANETS.forEach((p, i) => {
      const a = rad(helio(p, ms).lon)
      arms.current[i]!.rotation.y = a
      const b = balls.current[i]!
      if (!POSTER) b.rotation.y += dt * (i === 1 ? -0.15 : 0.5)
    })
    // the Moon stands towards the Sun at new moon and opposite it at full
    moon.current!.rotation.y = Math.PI + rad(moonPhase(ms))
    train.current.forEach((g, i) => g && (g.rotation.y = rad(helio(PLANETS[[4, 3, 2, 0][i]], ms).lon)))
    glow.current!.quaternion.copy(camera.quaternion)
    glow.current!.scale.setScalar(1 + Math.sin(S.t * 1.7) * 0.025)

    const c = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const z = ctl.zoom.get()
    const az = 0.5 + ctl.spin.get() + (POSTER ? 0 : Math.sin(S.t * 0.1) * 0.08)
    const fit = Math.max(1, (mobile ? 0.93 : 1.45) / (size.width / size.height))
    const far = (POSTER ? 20 : 25.5) * fit
    _t.set(0, 0.55, 0)
    if (ctl.focus >= 0) balls.current[ctl.focus]!.getWorldPosition(_p)
    else _p.set(0, 1, 0)
    _t.lerp(_p, z)
    const d = THREE.MathUtils.lerp(far, 6.4 * Math.min(fit, 1.7), z)
    const el = THREE.MathUtils.lerp(0.66, 0.44, z)
    const goal = _p.set(_t.x + Math.sin(az) * Math.cos(el) * d, _t.y + Math.sin(el) * d, _t.z + Math.cos(az) * Math.cos(el) * d)
    const R = cam.current
    const k = R.init ? 1 - Math.exp(-dt * 7) : 1
    R.init = true
    R.p.lerp(goal, k)
    R.l.lerp(_t, k)
    c.position.copy(R.p)
    c.lookAt(R.l)
    c.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.17 * size.width, (POSTER ? 0 : mobile ? 0.17 : 0.07) * size.height, size.width, size.height)
  })

  const pick = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta < 6) onPick(i)
  }
  return (
    <group ref={root}>
      <mesh geometry={S.base} material={S.wood} castShadow receiveShadow />
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} material={S.dial} receiveShadow>
        <circleGeometry args={[5.78, 160]} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-y={0.02} material={S.brass}>
        <torusGeometry args={[5.8, 0.045, 14, 180]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 3) * 4.9, -0.74, Math.sin((i * Math.PI * 2) / 3) * 4.9]} material={S.brass}>
          <sphereGeometry args={[0.2, 28, 18]} />
        </mesh>
      ))}

      {/* gear stack and column */}
      {S.gears.map((g, i) => (
        <mesh key={i} ref={(m) => void (train.current[i] = m)} geometry={g} material={i % 2 ? S.dark : S.brass} position-y={0.08 + i * 0.085} castShadow receiveShadow />
      ))}
      <mesh material={S.brass} position-y={0.75} castShadow>
        <cylinderGeometry args={[0.085, 0.13, 1.4, 32]} />
      </mesh>
      <mesh material={S.dark} position-y={1.36}>
        <cylinderGeometry args={[0.2, 0.1, 0.1, 36]} />
      </mesh>

      {/* the Sun: a lamp */}
      <mesh position-y={PLANE}>
        <sphereGeometry args={[0.37, 48, 32]} />
        <meshBasicMaterial color={[2.2, 1.45, 0.62]} toneMapped={false} />
      </mesh>
      <mesh ref={glow} position-y={PLANE} renderOrder={5}>
        <planeGeometry args={[4.4, 4.4]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          // adds colour but leaves the canvas alpha alone, or the quad would show as a dark box over the page
          blending={THREE.CustomBlending}
          blendSrc={THREE.OneFactor}
          blendDst={THREE.OneFactor}
          blendSrcAlpha={THREE.ZeroFactor}
          blendDstAlpha={THREE.OneFactor}
          vertexShader="varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
          fragmentShader="varying vec2 vUv; void main(){ float d = length(vUv); float a = exp(-d * d * 22.0) * 0.6 + exp(-d * 5.0) * 0.32 * (1.0 - smoothstep(0.6, 1.0, d)); gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * a, 1.0); }"
        />
      </mesh>
      <pointLight position-y={PLANE} color="#ffd9a0" intensity={34} decay={1.35} distance={26} />

      {PLANETS.map((p, i) => {
        const y = 1.22 - i * 0.092
        const r = ORBIT[i]
        const s = SIZE[i]
        return (
          <group key={p.id} ref={(g) => void (arms.current[i] = g)}>
            {/* collar, bar with a counterweight, and the post that lifts the planet to the common plane */}
            <mesh material={i % 2 ? S.dark : S.brass} position-y={y} castShadow>
              <cylinderGeometry args={[0.17, 0.17, 0.066, 32]} />
            </mesh>
            <mesh material={S.brass} position={[(r - 0.3) / 2, y, 0]} castShadow>
              <boxGeometry args={[r + 0.3, 0.03, 0.055]} />
            </mesh>
            <mesh material={S.dark} position={[-0.34, y, 0]} castShadow>
              <sphereGeometry args={[0.06 + i * 0.006, 20, 14]} />
            </mesh>
            <mesh material={S.brass} position={[r, (y + PLANE - s) / 2, 0]} castShadow>
              <cylinderGeometry args={[0.014, 0.018, PLANE - s - y, 10]} />
            </mesh>
            <mesh material={S.brass} position={[r, y, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.042, 0.06, 20]} />
            </mesh>
            <group position={[r, PLANE, 0]} rotation-z={[0, 0.05, -0.41, -0.44, -0.05, -0.47, -1.7, -0.49][i]}>
              <group ref={(g) => void (balls.current[i] = g)}>
                <mesh material={S.planets[i]} castShadow receiveShadow>
                  <sphereGeometry args={[s, 48, 32]} />
                </mesh>
              </group>
              {i === 5 && <mesh geometry={S.saturn} material={S.ring} rotation-x={-Math.PI / 2} receiveShadow />}
            </group>
            {i === 2 && (
              <group ref={moon} position={[r, PLANE, 0]}>
                <mesh material={S.brass} position={[0.14, -0.1, 0]}>
                  <boxGeometry args={[0.28, 0.01, 0.012]} />
                </mesh>
                <mesh material={S.brass} position={[0.28, -0.06, 0]}>
                  <cylinderGeometry args={[0.006, 0.006, 0.08, 8]} />
                </mesh>
                <mesh position={[0.28, 0, 0]} castShadow>
                  <sphereGeometry args={[0.044, 24, 16]} />
                  <meshStandardMaterial color="#d9d5cc" roughness={0.9} />
                </mesh>
              </group>
            )}
            <mesh position={[r, PLANE, 0]} onClick={pick(i)} onPointerOver={() => void (document.body.style.cursor = 'pointer')} onPointerOut={() => void (document.body.style.cursor = '')}>
              <sphereGeometry args={[Math.max(0.3, s + 0.12), 12, 8]} />
              <meshBasicMaterial colorWrite={false} depthWrite={false} transparent />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/* ------------------------------------------------------------------ page */

const fmt = (ms: number) => {
  const d = new Date(ms)
  return { y: d.getUTCFullYear(), md: `${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`, iso: d.toISOString().slice(0, 10) }
}
const today = () => {
  const d = new Date()
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)
}
const phaseName = (e: number) => ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'][Math.floor(((e + 22.5) % 360) / 45)]

export default function Orrery() {
  const ctl = useMemo<Ctl>(() => ({ time: motionValue(today()), speed: 1, playing: true, held: false, spin: motionValue(0), focus: -1, zoom: motionValue(0) }), [])
  const [ms, setMs] = useState(() => ctl.time.get())
  const [speed, setSpeed] = useState<Speed>(1)
  const [playing, setPlaying] = useState(true)
  const [focus, setFocus] = useState(-1)
  const jump = useRef<AnimationPlaybackControls | null>(null)

  const pick = (i: number) => {
    const same = i === ctl.focus
    if (same || i < 0) {
      setFocus(-1)
      animate(ctl.zoom, 0, { duration: 1.1, ease: [0.6, 0, 0.2, 1] }).then(() => ctl.zoom.get() < 0.01 && (ctl.focus = -1))
      return
    }
    ctl.focus = i
    setFocus(i)
    animate(ctl.zoom, 1, { duration: 1.3, ease: [0.6, 0, 0.2, 1] })
  }
  const goto = (to: number) => {
    jump.current?.stop()
    ctl.held = true
    jump.current = animate(ctl.time, Math.min(MAX, Math.max(MIN, to)), { duration: 1.6, ease: [0.65, 0, 0.2, 1], onComplete: () => void (ctl.held = false) })
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, button')) return
      if (e.key === ' ') {
        e.preventDefault()
        ctl.playing = !ctl.playing
        setPlaying(ctl.playing)
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      jump.current?.stop()
      document.body.style.cursor = ''
    }
  }, [ctl])

  /* the time strip: pull it like a tape; how far a pixel reaches follows the chosen speed */
  const pull = useRef<{ id: number; x: number } | null>(null)
  const strip = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = strip.current!
    const g = el.getContext('2d')!
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const dpr = Math.min(2, devicePixelRatio || 1)
      const w = el.clientWidth
      const h = el.clientHeight
      if (el.width !== Math.round(w * dpr)) {
        el.width = Math.round(w * dpr)
        el.height = Math.round(h * dpr)
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      const pxDay = ctl.speed === 1 ? 5 : ctl.speed === 30 ? 0.5 : 0.09
      const now = ctl.time.get()
      const span = w / 2 / pxDay
      const a = new Date(now - span * DAY)
      const b = now + span * DAY
      g.font = '500 11px ui-monospace, "SF Mono", Consolas, monospace'
      g.textAlign = 'center'
      const months = ctl.speed === 365 ? 12 : 1
      const d = new Date(Date.UTC(a.getUTCFullYear(), Math.floor(a.getUTCMonth() / months) * months, 1))
      while (d.getTime() < b) {
        const x = w / 2 + ((d.getTime() - now) / DAY) * pxDay
        const m = d.getUTCMonth()
        const y = d.getUTCFullYear()
        const big = ctl.speed === 365 ? y % 10 === 0 : m === 0
        g.fillStyle = big ? 'rgba(244,210,140,.95)' : 'rgba(244,226,196,.38)'
        g.fillRect(x - 0.5, h - (big ? 16 : 9), 1, big ? 16 : 9)
        const label = ctl.speed === 365 ? (y % 10 === 0 ? String(y) : '') : ctl.speed === 30 ? (m === 0 ? String(y) : '') : m === 0 ? String(y) : `${m + 1}月`
        if (label) g.fillText(label, x, h - 22)
        d.setUTCMonth(m + months)
      }
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [ctl])

  const drag = useRef<{ id: number; x: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)
  const f = fmt(ms)
  const earth = helio(PLANETS[2], ms)
  const term = TERMS[Math.floor(((earth.lon - 180 + 360.36) % 360) / 15)]
  const p = focus >= 0 ? PLANETS[focus] : null
  const away = useMemo(() => {
    if (!p || p.id === 'earth') return null
    const a = helio(p, ms)
    const d = Math.sqrt(a.r ** 2 + earth.r ** 2 - 2 * a.r * earth.r * Math.cos(rad(a.lon - earth.lon)))
    return { km: (d * 1.495979).toFixed(2), light: Math.round(d * 8.3167) }
  }, [p, ms, earth.lon, earth.r])

  return (
    <div
      className="stage orr"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.orr-panel, .dock, .orr-card, button')) return
        glide.current?.stop()
        drag.current = { id: e.pointerId, x: e.clientX }
      }}
      onPointerMove={(e) => {
        if (drag.current?.id !== e.pointerId) return
        ctl.spin.set(ctl.spin.get() - (e.clientX - drag.current.x) * 0.006)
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
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ fov: 28, near: 0.3, far: 90 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) => void (gl.toneMapping = THREE.NeutralToneMapping)}
        onPointerMissed={() => ctl.focus >= 0 && pick(-1)}
      >
        <hemisphereLight args={['#ffe9c9', '#2a1c12', 0.5]} />
        <directionalLight position={[-6, 11, 5]} intensity={1.35} color="#ffe6c4" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-bias={-0.0004} shadow-normalBias={0.012} shadow-radius={4} />
        <Machine ctl={ctl} onPick={pick} onDate={setMs} />
      </Canvas>

      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <AnimatePresence mode="popLayout" initial={false}>
            {p ? (
              <motion.div key={p.id} className="orr-card" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}>
                <h1>{p.zh}</h1>
                <p>{p.fact}</p>
                <dl>
                  <div>
                    <dt>公转一圈</dt>
                    <dd>{p.days < 1000 ? `${Math.round(p.days)} 天` : `${(p.days / 365.25).toFixed(1)} 年`}</dd>
                  </div>
                  <div>
                    <dt>日心黄经</dt>
                    <dd>{helio(p, ms).lon.toFixed(1)}°</dd>
                  </div>
                  {away ? (
                    <div>
                      <dt>离地球</dt>
                      <dd>
                        {away.km} 亿公里<small>光要走 {away.light < 100 ? `${away.light} 分钟` : `${(away.light / 60).toFixed(1)} 小时`}</small>
                      </dd>
                    </div>
                  ) : (
                    <div>
                      <dt>月相</dt>
                      <dd>{phaseName(moonPhase(ms))}</dd>
                    </div>
                  )}
                </dl>
                <button className="btn" onClick={() => pick(-1)}>
                  看全景
                </button>
              </motion.div>
            ) : (
              <motion.div key="intro" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}>
                <h1>
                  这一天，
                  <br />
                  行星站在哪儿
                </h1>
                <p>每根黄铜臂都指着那颗行星当天的真实方位，按轨道根数算出来。底盘刻着二十四节气：地球走到哪个字，就是哪个节气。点一颗行星凑近看。</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="orr-panel">
          <div className="orr-date">
            <b>{f.y}</b>
            <span>{f.md}</span>
            <em>{term}后</em>
            <em>{phaseName(moonPhase(ms))}</em>
          </div>
          <div
            className="orr-strip"
            onPointerDown={(e) => {
              jump.current?.stop()
              ctl.held = true
              pull.current = { id: e.pointerId, x: e.clientX }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (pull.current?.id !== e.pointerId) return
              const pxDay = speed === 1 ? 5 : speed === 30 ? 0.5 : 0.09
              ctl.time.set(Math.min(MAX, Math.max(MIN, ctl.time.get() - ((e.clientX - pull.current.x) / pxDay) * DAY)))
              pull.current.x = e.clientX
            }}
            onPointerUp={() => {
              pull.current = null
              ctl.held = false
            }}
            onPointerCancel={() => {
              pull.current = null
              ctl.held = false
            }}
          >
            <canvas ref={strip} aria-label="拖动时间" />
          </div>
        </div>

        <div className="dock">
          <button
            className="seg orr-icon"
            aria-label={playing ? '停住' : '走动'}
            onClick={() => {
              ctl.playing = !ctl.playing
              setPlaying(ctl.playing)
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
              {playing ? <path d="M3 2h2.8v10H3zM8.2 2H11v10H8.2z" fill="currentColor" /> : <path d="M3.5 1.8v10.4L12 7z" fill="currentColor" />}
            </svg>
          </button>
          <span className="dock-sep" />
          <Seg
            items={SPEEDS}
            value={speed}
            onChange={(v) => {
              ctl.speed = v
              setSpeed(v)
            }}
          />
          <span className="dock-sep" />
          <input className="orr-input" type="date" min="1800-01-01" max="2200-12-31" value={f.iso} aria-label="跳到某一天" onChange={(e) => e.target.value && goto(Date.parse(`${e.target.value}T12:00Z`))} />
          <button className="seg" onClick={() => goto(today())}>
            <span>今天</span>
          </button>
        </div>
        <p className="hint">拖动转台 · 点行星凑近</p>
      </div>
    </div>
  )
}

const css = `
.orr { background: radial-gradient(90% 80% at 66% 42%, #3a2a1c 0%, #211812 46%, ${BG} 100%); cursor: grab; touch-action: none; }
.orr:active { cursor: grabbing; }
.orr canvas { display: block; }
.orr .hero-copy { width: min(390px, calc(100% - 48px)); bottom: 170px; }
.orr .hero-copy h1 { font-size: clamp(36px, 4.1vw, 60px); }
.orr .scrim { left: -240px; right: -190px; height: 700px; background: radial-gradient(closest-side, #1a130e 0%, #1a130ef5 52%, #1a130e99 76%, transparent 100%); }
.orr .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: #1a130ecc; }
.orr-card dl { display: grid; gap: 12px; margin: 24px 0 26px; }
.orr-card dl div { display: grid; grid-template-columns: 84px 1fr; align-items: baseline; }
.orr-card dt { font-size: 13px; color: var(--fg-2); }
.orr-card dd { margin: 0; font: 600 18px/1.3 var(--display); font-variant-numeric: tabular-nums; color: #ffdf9f; }
.orr-card small { margin-left: 10px; font: 400 13px/1 var(--sans); color: var(--fg-2); }
.orr-panel { position: absolute; left: 50%; bottom: 80px; transform: translateX(-50%); width: min(720px, calc(100% - 32px)); display: flex; align-items: center; gap: 18px; padding: 8px 18px; border-radius: 18px; background: rgba(28, 20, 14, .72); box-shadow: inset 0 0 0 1px rgba(255, 225, 170, .1); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
.orr-date { flex: none; width: 238px; display: flex; align-items: baseline; gap: 10px; white-space: nowrap; font-size: 13px; color: var(--fg-2); }
.orr-date b { font: 600 24px/1 var(--display); font-variant-numeric: tabular-nums; color: #ffdf9f; }
.orr-date span { min-width: 74px; color: var(--fg); font-size: 14px; }
.orr-date em { color: var(--fg-2); }
.orr-strip { position: relative; flex: 1; height: 44px; cursor: ew-resize; touch-action: none; -webkit-mask: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent); mask: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent); }
.orr-strip::after { content: ''; position: absolute; left: 50%; top: 2px; bottom: 0; width: 2px; margin-left: -1px; border-radius: 1px; background: #ffb84a; }
.orr-strip canvas { width: 100%; height: 100%; }
.orr-icon { width: 34px; padding: 0; display: grid; place-items: center; }
.orr-input { height: 34px; padding: 0 10px; border: 0; border-radius: 999px; outline: none; background: rgba(255, 235, 200, .08); color: var(--fg); font: 500 13px/1 var(--sans); }
.orr-input:focus-visible { box-shadow: inset 0 0 0 1.5px rgba(255, 220, 150, .5); }
@media (max-width: 760px) {
  .orr .hero-copy { bottom: 184px; }
  .orr .hero-copy h1 { font-size: 28px; }
  .orr .hero-copy h1 br { display: none; }
  .orr .hero-copy p { margin-top: 10px; font-size: 14px; line-height: 1.6; }
  .orr-card dl { gap: 6px; margin: 12px 0 14px; }
  .orr-card dd { font-size: 15px; }
  .orr-panel { flex-direction: column; align-items: stretch; gap: 2px; bottom: 74px; padding: 10px 14px 4px; }
  .orr-date { width: auto; }
  .orr-strip { flex: none; height: 40px; }
  .orr .dock { left: 16px; right: 16px; transform: none; }
  .orr .dock .seg:not(.orr-icon) { padding: 0 9px; flex: none; }
}
`
