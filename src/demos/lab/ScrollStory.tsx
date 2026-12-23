import { RoundedBox } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'

/*
 * 滚动叙事 — one number drives everything: scrollYProgress, smoothed by a spring. A box unfolds into a mat, its four
 * modules step out onto the four flaps, climb into a tower that switches on as the page turns to dusk, and pack
 * themselves away again. Every part is a list of keyframes over that number, so scrolling back plays it backwards.
 */

type KF = number[][] // [progress, ...values]
const smooth01 = (k: number) => k * k * (3 - 2 * k)
function kf(p: number, frames: KF, out: number[]) {
  const n = frames[0].length - 1
  let i = 1
  while (i < frames.length - 1 && p > frames[i][0]) i++
  const a = frames[i - 1]
  const b = frames[i]
  const e = smooth01(Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0] || 1))))
  for (let j = 0; j < n; j++) out[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * e
}
const one = (p: number, frames: KF, o: number[] = [0]) => (kf(p, frames, o), o[0])

const S = 1.55 // module edge
const HALF = 2.05 // half width of the box
const WALL = 2.05 // wall height
const FLAP = HALF + WALL / 2 // where a module stands once the walls lie flat

type Id = 'sound' | 'light' | 'time' | 'dial'
// home corner in the box, flap it steps onto, place in the tower
const MODS: { id: Id; color: string; home: [number, number]; flap: [number, number]; floor: number }[] = [
  { id: 'sound', color: '#2c2b35', home: [-0.86, 0.86], flap: [0, FLAP], floor: 0 },
  { id: 'dial', color: '#f7f3ec', home: [0.86, 0.86], flap: [FLAP, 0], floor: 1 },
  { id: 'time', color: '#3a66ee', home: [-0.86, -0.86], flap: [-FLAP, 0], floor: 2 },
  { id: 'light', color: '#f0bd5a', home: [0.86, -0.86], flap: [0, -FLAP], floor: 3 },
]
function modFrames(m: (typeof MODS)[number]): KF {
  const [hx, hz] = m.home
  const [fx, fz] = m.flap
  const d = m.floor * 0.012
  const y0 = S / 2 + 0.12
  const up = 3.1 + m.floor * 0.22
  const top = S / 2 + 0.1 + m.floor * (S + 0.015)
  return [
    [0, hx, y0, hz, 0],
    [0.27 + d, hx, y0, hz, 0],
    [0.35 + d, hx * 1.7, up, hz * 1.7, 0.35],
    [0.41 + d, fx * 0.9, up - 0.4, fz * 0.9, 0.12],
    [0.46 + d, fx, S / 2 + 0.07, fz, 0],
    [0.575 + d, fx, S / 2 + 0.07, fz, 0],
    // the higher floors rise first and come in last, so nobody walks through anybody
    [0.625 + d, fx * 0.9, top + 1.1, fz * 0.9, 0],
    [0.665 + d, 0, top + 0.7, 0, 0],
    [0.695 + d, 0, top, 0, 0],
    [0.785 - d, 0, top, 0, 0],
    [0.825 - d, hx * 1.5, top + 0.9 + 0.4, hz * 1.5, 0],
    [0.88 - d, hx, y0, hz, 0],
    [1, hx, y0, hz, 0],
  ]
}
const LID: KF = [
  [0, 0, WALL + 0.17, 0, 0, 0],
  [0.06, 0, WALL + 0.17, 0, 0, 0],
  [0.14, -0.6, WALL + 2.2, -0.6, 0, 0.12],
  [0.24, -5.0, 0.15, -5.0, 0, 0],
  [0.89, -5.0, 0.15, -5.0, 0, 0],
  [0.94, -0.6, WALL + 2.0, -0.6, 0, 0.1],
  [0.985, 0, WALL + 0.17, 0, 0, 0],
]
const wallFrames = (i: number): KF => [
  [0, 0],
  [0.13 + i * 0.012, 0],
  [0.22 + i * 0.014, 1.06],
  [0.25 + i * 0.014, 1],
  [0.875 + i * 0.006, 1],
  [0.935 + i * 0.006, 0],
]
/** 1 while the tower is standing and switched on */
const ON: KF = [
  [0.69, 0],
  [0.735, 1],
  [0.775, 1],
  [0.81, 0],
]

/* ------------------------------------------------------------------ printed things */

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', { willReadFrequently: true })!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const FONT = '"PingFang SC", "Microsoft YaHei UI", system-ui, sans-serif'
/** `turn`: the two flaps that fall towards the viewer would read upside down */
const flapPrint = (zh: string, en: string, turn = false) =>
  tex(840, 420, (g) => {
    g.fillStyle = '#f4ede1'
    g.fillRect(0, 0, 840, 420)
    if (turn) {
      g.translate(840, 420)
      g.rotate(Math.PI)
    }
    g.strokeStyle = '#e0573a'
    g.lineWidth = 5
    g.setLineDash([16, 13])
    g.strokeRect(258, 48, 324, 324)
    g.setLineDash([])
    g.fillStyle = '#e0573a'
    g.font = `600 76px ${FONT}`
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    g.fillText(zh, 132, 196)
    g.font = '600 28px ui-monospace, "SF Mono", Consolas, monospace'
    g.fillText(en, 132, 262)
  })

/* ------------------------------------------------------------------ the modules */

const std = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness })

function Module({ id, color, on, progress }: { id: Id; color: string; on: React.RefObject<number>; progress: MotionValue<number> }) {
  const cone = useRef<THREE.Group>(null)
  const knob = useRef<THREE.Group>(null)
  const hour = useRef<THREE.Group>(null)
  const minute = useRef<THREE.Group>(null)
  const M = useMemo(
    () => ({
      dark: std('#1e1d25', 0.5),
      rubber: std('#4a4856', 0.8),
      cream: std('#fbf6ec', 0.55),
      red: std('#e0573a', 0.5),
      metal: std('#d9d4ca', 0.35),
      dome: new THREE.MeshStandardMaterial({ color: '#fff6e0', roughness: 0.35, emissive: '#ffb84a', emissiveIntensity: 0 }),
      face: new THREE.MeshStandardMaterial({ color: '#fbf6ec', roughness: 0.5, emissive: '#fff1d6', emissiveIntensity: 0 }),
      led: new THREE.MeshStandardMaterial({ color: '#5b5866', emissive: '#7dffb0', emissiveIntensity: 0 }),
    }),
    [],
  )
  useFrame(({ clock }) => {
    const k = on.current
    const t = clock.elapsedTime
    if (cone.current) cone.current.position.z = k * Math.max(0, Math.sin(t * 11)) * Math.max(0, Math.sin(t * 2.75)) * 0.09
    if (knob.current) knob.current.rotation.y = -progress.get() * Math.PI * 6
    if (hour.current && minute.current) {
      const d = new Date()
      minute.current.rotation.z = (-(d.getMinutes() + d.getSeconds() / 60) / 60) * Math.PI * 2
      hour.current.rotation.z = (-((d.getHours() % 12) + d.getMinutes() / 60) / 12) * Math.PI * 2
    }
    M.dome.emissiveIntensity = k * 1.9
    M.face.emissiveIntensity = k * 0.75
    M.led.emissiveIntensity = k * (0.8 + 0.5 * Math.sin(t * 5))
  })
  const front = S / 2
  return (
    <group>
      <RoundedBox args={[S, S, S]} radius={0.17} smoothness={5} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.55} />
      </RoundedBox>
      {/* contacts on top and a socket ring below: how they click together */}
      {id !== 'light' && id !== 'dial' && (
        <mesh material={id === 'sound' ? M.rubber : M.cream} position-y={front + 0.004}>
          <cylinderGeometry args={[0.36, 0.36, 0.02, 40]} />
        </mesh>
      )}
      {id === 'sound' && (
        <>
          <mesh material={M.metal} position-z={front} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.6, 0.6, 0.05, 56]} />
          </mesh>
          <mesh material={M.dark} position-z={front + 0.02} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.53, 0.53, 0.05, 56]} />
          </mesh>
          <group ref={cone}>
            <mesh material={M.rubber} position-z={front + 0.04}>
              <torusGeometry args={[0.42, 0.055, 14, 56]} />
            </mesh>
            <mesh material={M.metal} position-z={front - 0.02} scale={[1, 1, 0.55]}>
              <sphereGeometry args={[0.2, 32, 20]} />
            </mesh>
          </group>
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={i} material={M.rubber} position={[front + 0.002, 0.36 - Math.floor(i / 4) * 0.36, -0.42 + (i % 4) * 0.28]} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.055, 0.055, 0.014, 18]} />
            </mesh>
          ))}
        </>
      )}
      {id === 'light' && (
        <>
          <mesh material={M.cream} position-y={front}>
            <cylinderGeometry args={[0.6, 0.6, 0.07, 56]} />
          </mesh>
          <mesh material={M.dome} position-y={front + 0.02} scale={[1, 0.86, 1]} castShadow>
            <sphereGeometry args={[0.52, 48, 28, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh material={M.cream} position={[0, -0.05, front]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.17, 0.17, 0.09, 36]} />
          </mesh>
          <mesh material={M.led} position={[0.42, -0.05, front]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.045, 0.045, 0.03, 18]} />
          </mesh>
        </>
      )}
      {id === 'time' && (
        <group position-z={front}>
          <mesh material={M.face} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.58, 0.58, 0.05, 56]} />
          </mesh>
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={i} material={M.dark} position={[Math.sin((i * Math.PI) / 6) * 0.48, Math.cos((i * Math.PI) / 6) * 0.48, 0.028]} rotation-z={(-i * Math.PI) / 6}>
              <boxGeometry args={[i % 3 ? 0.018 : 0.036, i % 3 ? 0.06 : 0.1, 0.01]} />
            </mesh>
          ))}
          <group ref={hour} position-z={0.04}>
            <mesh material={M.dark} position-y={0.13}>
              <boxGeometry args={[0.055, 0.3, 0.02]} />
            </mesh>
          </group>
          <group ref={minute} position-z={0.06}>
            <mesh material={M.red} position-y={0.19}>
              <boxGeometry args={[0.036, 0.42, 0.02]} />
            </mesh>
            <mesh material={M.red} rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.05, 0.05, 0.04, 24]} />
            </mesh>
          </group>
        </group>
      )}
      {id === 'dial' && (
        <>
          <group ref={knob} position-y={front + 0.012}>
            <mesh material={M.red} castShadow>
              <cylinderGeometry args={[0.4, 0.43, 0.05, 48]} />
            </mesh>
            <mesh material={M.cream} position={[0, 0.03, 0.26]}>
              <boxGeometry args={[0.05, 0.02, 0.2]} />
            </mesh>
          </group>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <RoundedBox key={i} args={[0.3, 0.3, 0.12]} radius={0.05} position={[-0.4 + (i % 3) * 0.4, 0.2 - Math.floor(i / 3) * 0.4, front]} material={[M.red, M.metal, M.metal, M.metal, M.metal, M.dark][i]} />
          ))}
          {[-0.36, 0, 0.36].map((z, i) => (
            <group key={z} position={[front, 0, z]}>
              <mesh material={M.metal}>
                <boxGeometry args={[0.03, 0.86, 0.07]} />
              </mesh>
              <mesh material={M.dark} position={[0.03, -0.22 + i * 0.2, 0]}>
                <boxGeometry args={[0.09, 0.13, 0.2]} />
              </mesh>
            </group>
          ))}
        </>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ box + scene */

function Product({ progress }: { progress: MotionValue<number> }) {
  const root = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const walls = useRef<(THREE.Group | null)[]>([])
  const mods = useRef<(THREE.Group | null)[]>([])
  const sun = useRef<THREE.DirectionalLight>(null)
  const sky = useRef<THREE.HemisphereLight>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const on = useRef(0)
  const size = useThree((s) => s.size)
  const K = useMemo(
    () => ({
      mods: MODS.map(modFrames),
      walls: [0, 1, 2, 3].map(wallFrames),
      prints: [flapPrint('声', 'SOUND', true), flapPrint('控', 'DIAL', true), flapPrint('光', 'LIGHT'), flapPrint('时', 'TIME')],
      v: [0, 0, 0, 0, 0],
      // which side the copy is on decides where the model stands
      shift: [
        [0, 1],
        [0.09, 1],
        [0.18, -1],
        [0.3, -1],
        [0.4, 1],
        [0.55, 1],
        [0.65, -1],
        [0.79, -1],
        [0.88, 1],
      ] as KF,
    }),
    [],
  )
  useFrame(({ camera, clock }) => {
    const p = progress.get()
    const v = K.v
    on.current = one(p, ON)
    const k = on.current
    root.current!.rotation.y = Math.sin(clock.elapsedTime * 0.5) * 0.025
    kf(p, LID, v)
    lid.current!.position.set(v[0], v[1], v[2])
    lid.current!.rotation.z = v[4]
    walls.current.forEach((g, i) => g && (g.rotation.x = (one(p, K.walls[i]) * Math.PI) / 2))
    mods.current.forEach((g, i) => {
      if (!g) return
      kf(p, K.mods[i], v)
      g.position.set(v[0], v[1], v[2])
      g.rotation.y = v[3]
    })
    sun.current!.intensity = 2.3 - k * 2.0
    sky.current!.intensity = 1.5 - k * 1.05
    lamp.current!.intensity = k * 46

    // orthographic, true isometric; the model slides across as the copy changes sides
    const cam = camera as THREE.OrthographicCamera
    const { width, height } = size
    const mobile = width < 760
    cam.zoom = Math.min(width, height * 1.25) / (mobile ? 14.6 : POSTER ? 13.4 : 16)
    const ty = one(p, [[0, 1.0], [0.1, 1.0], [0.25, 0.5], [0.56, 0.6], [0.68, 2.5], [0.79, 2.5], [0.88, 1.0]])
    cam.position.set(50, 50 + ty, 50)
    cam.lookAt(0, ty, 0)
    const side = mobile || POSTER ? 0 : one(p, K.shift) * 0.17
    cam.setViewOffset(width, height, -side * width, (mobile ? 0.17 : 0) * height, width, height)
    cam.updateProjectionMatrix()
  })
  return (
    <>
      <hemisphereLight ref={sky} args={['#fffaf2', '#c9b8a4', 1.5]} />
      <directionalLight
        ref={sun}
        position={[-5, 14, 9]}
        color="#fff3e2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-far={40}
        shadow-bias={-0.0005}
        shadow-normalBias={0.025}
        shadow-radius={4}
      />
      <pointLight ref={lamp} position={[0, 8.1, 0]} color="#ffc06a" distance={18} decay={1.5} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.08} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial transparent opacity={0.17} color="#4a3020" />
      </mesh>
      <group ref={root}>
        <mesh position-y={0} receiveShadow castShadow>
          <boxGeometry args={[HALF * 2, 0.14, HALF * 2]} />
          <meshStandardMaterial color="#ede3d3" roughness={0.9} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-y={(i * Math.PI) / 2}>
            {/* hinge along the bottom edge; at rest the wall stands up, inner side printed */}
            <group ref={(g) => void (walls.current[i] = g)} position={[0, 0.0, HALF]}>
              <mesh position={[0, WALL / 2, 0.03]} castShadow receiveShadow>
                <boxGeometry args={[HALF * 2 + 0.05 - (i % 2) * 0.05, WALL, 0.09]} />
                <meshStandardMaterial color="#e0573a" roughness={0.7} />
              </mesh>
              <mesh position={[0, WALL / 2, -0.018]} rotation-y={Math.PI} receiveShadow>
                <planeGeometry args={[HALF * 2 - 0.02, WALL - 0.02]} />
                <meshStandardMaterial map={K.prints[i]} roughness={0.9} />
              </mesh>
            </group>
          </group>
        ))}
        <group ref={lid}>
          <RoundedBox args={[HALF * 2 + 0.32, 0.36, HALF * 2 + 0.32]} radius={0.09} castShadow receiveShadow>
            <meshStandardMaterial color="#fbf7ef" roughness={0.75} />
          </RoundedBox>
          {/* the four modules, as a mark */}
          {MODS.map((m, i) => (
            <mesh key={m.id} position={[i % 2 ? 0.42 : -0.42, 0.184, i < 2 ? -0.42 : 0.42]} rotation-x={-Math.PI / 2} receiveShadow>
              <planeGeometry args={[0.7, 0.7]} />
              <meshStandardMaterial color={['#2c2b35', '#e0573a', '#3a66ee', '#f0bd5a'][i]} roughness={0.8} />
            </mesh>
          ))}
        </group>
        {MODS.map((m, i) => (
          <group key={m.id} ref={(g) => void (mods.current[i] = g)}>
            <Module id={m.id} color={m.color} on={on} progress={progress} />
          </group>
        ))}
      </group>
    </>
  )
}

const CHAPTERS = [
  { t: '一个盒子', d: '往下滚。接下来的一切都由滚动位置决定：停下，它就停；往回，它就倒着走。', side: 'left' },
  { t: '四面摊开', d: '盖子放到一边，四壁沿折线翻下来，里面印着每个模块的位置。', side: 'right' },
  { t: '各就各位', d: '声、控、光、时，四个模块各站一面。单独拿走哪一个都能用。', side: 'left' },
  { t: '叠起来，点亮', d: '同样四块，换个摆法就成了一座小塔：灯亮了，喇叭在响，指针走的是你这里的时间。', side: 'right', night: true },
  { t: '收好', d: '原路放回盒子。往回滚一滚，再看一遍。', side: 'left' },
]

export default function ScrollStory() {
  const scroller = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ container: scroller })
  const sprung = useSpring(scrollYProgress, { stiffness: 90, damping: 22, mass: 0.6 })
  const fixed = useTransform(sprung, () => 0.735)
  const progress = POSTER ? fixed : sprung
  const night = useTransform(progress, (p) => one(p, ON))

  const dusk = useTransform(night, [0, 1], ['#1d1c1a', '#fff6e8'])

  return (
    <div ref={scroller} className="stage sst">
      <style>{css}</style>
      <div className="sst-view">
        <motion.div className="sst-night" style={{ opacity: night }} />
        <Canvas orthographic shadows="percentage" dpr={[1, 2]} camera={{ near: 0.1, far: 200 }} gl={{ antialias: true, alpha: true }}>
          <Product progress={progress} />
        </Canvas>
      </div>
      <div className="sst-bar" aria-hidden hidden={POSTER}>
        <motion.div style={{ scaleY: progress }} />
      </div>
      {CHAPTERS.map((c, i) => (
        <section key={c.t} className="sst-sec" style={{ height: i === 0 ? '100vh' : '120vh' }}>
          <motion.div
            className="story-card"
            data-side={c.side}
            style={c.night ? { color: dusk } : undefined}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ root: scroller, amount: 0.6 }}
            transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
          >
            <h2>{c.t}</h2>
            <p>{c.d}</p>
          </motion.div>
        </section>
      ))}
      <div style={{ height: '6vh' }} />
    </div>
  )
}

const css = `
.sst { overflow: hidden auto; background: linear-gradient(180deg, #f6f2ea, #ebe3d6); }
.sst-view { position: sticky; top: 0; height: 100dvh; margin-bottom: -100dvh; }
.sst-view canvas { display: block; }
.sst-night { position: absolute; inset: 0; background: radial-gradient(90% 90% at 34% 40%, #4a3a4c 0%, #26233a 48%, #171727 100%); }
.sst-bar { position: fixed; z-index: 2; right: 24px; top: 32vh; width: 2px; height: 36vh; border-radius: 2px; background: rgba(140, 125, 115, .28); }
.sst-bar div { width: 100%; height: 100%; border-radius: 2px; background: #e0573a; transform-origin: top; }
.sst-sec { position: relative; display: flex; align-items: center; pointer-events: none; }
.sst .story-card { position: relative; z-index: 3; width: min(360px, calc(100% - 48px)); margin-left: clamp(24px, 7vw, 120px); color: var(--ink); }
.sst .story-card[data-side='right'] { margin-left: auto; margin-right: clamp(48px, 8vw, 140px); }
.sst .story-card h2 { margin: 0; font: 600 clamp(34px, 4vw, 54px)/1.08 var(--display); letter-spacing: -0.03em; }
.sst .story-card p { margin: 18px 0 0; font-size: 16px; line-height: 1.75; opacity: .76; }
@media (max-width: 760px) {
  .sst-sec { align-items: flex-end; padding-bottom: 9vh; }
  .sst .story-card, .sst .story-card[data-side='right'] { margin: 0 24px; }
  .sst .story-card h2 { font-size: 32px; }
  .sst .story-card p { margin-top: 10px; font-size: 15px; line-height: 1.65; }
  .sst-bar { right: 10px; }
}
`
