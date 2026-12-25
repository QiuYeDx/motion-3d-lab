import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { animate, motion, useMotionValue, type MotionValue } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { useLook, type Look } from '../../lib/look'
import { createDotGeometry, createDotMaterial, useScreenWarmup } from '../iso/isoWarmup'
import { D, FLOOR, H, Kit, TRACK, W, buildFront, buildLoco, buildTown, buildWagon, paperTexture, rnd, trackPoint } from './shopWindowSet'

/*
 * 裸眼橱窗 — the page is a wall and the browser is where the wall is. The camera stands at the viewer's eye and its
 * frustum is skewed so that it always passes exactly through the edges of the screen (an off-axis projection): what is
 * at z = 0 stays glued to the page, what is behind slides one way, what is in front slides the other.
 */

const EYE = 12

/** fits the screen into world units: the window sits right of the copy, or above it on a phone */
function useLayout() {
  const { width, height } = useThree((s) => s.size)
  const phone = width < 760
  const vh = phone ? ((W + 0.9) * height) / width : Math.max(POSTER ? 8.4 : 9.3, ((POSTER ? 9 : 15.8) * height) / width)
  const vw = (vh * width) / height
  return { vw, vh, cx: phone || POSTER ? 0 : vw / 2 - W / 2 - 1.15, cy: phone ? vh * 0.13 : POSTER ? -0.2 : 0.1 }
}

function Rig({ look, depth, L }: { look: Look; depth: MotionValue<number>; L: ReturnType<typeof useLayout> }) {
  useFrame(({ camera }) => {
    const k = depth.get()
    const ex = L.cx * 0.55 + look.x.get() * 6.4 * k
    const ey = L.cy + 0.55 - look.y.get() * 3.4 * k
    const n = 1
    const s = n / EYE
    camera.position.set(ex, ey, EYE)
    camera.quaternion.identity()
    camera.updateMatrixWorld()
    camera.projectionMatrix.makePerspective((-L.vw / 2 - ex) * s, (L.vw / 2 - ex) * s, (L.vh / 2 - ey) * s, (-L.vh / 2 - ey) * s, n, 40)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }, -1)
  return null
}

function Shop({ look, depth, lamp, fast }: { look: Look; depth: MotionValue<number>; lamp: MotionValue<number>; fast: MotionValue<number> }) {
  useScreenWarmup()
  const L = useLayout()
  const cars = useRef<(THREE.Group | null)[]>([])
  const hang = useRef<(THREE.Group | null)[]>([])
  const puffs = useRef<THREE.InstancedMesh>(null)
  const flakes = useRef<THREE.InstancedMesh>(null)
  const inner = useRef<THREE.PointLight>(null)
  const head = useRef<THREE.PointLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const st = useMemo(() => ({ t: 2, s: POSTER ? 3.1 : 0, smoke: 0, next: 0 }), [])
  const S = useMemo(() => {
    // arc length along the elliptical track, so the train does not speed up at the ends
    const N = 512
    const cum = new Float32Array(N + 1)
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    trackPoint(0, a)
    for (let i = 1; i <= N; i++) {
      trackPoint((i / N) * Math.PI * 2, b)
      cum[i] = cum[i - 1] + a.distanceTo(b)
      a.copy(b)
    }
    const total = cum[N]
    const angle = (s: number) => {
      const v = ((s % total) + total) % total
      let lo = 0
      let hi = N
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1
        if (cum[m] > v) hi = m
        else lo = m
      }
      return ((lo + (v - cum[lo]) / (cum[lo + 1] - cum[lo])) / N) * Math.PI * 2
    }
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    // the wall with the window cut out of it: only there to catch shadows, the wall itself is the page
    const wall = new THREE.Shape([new THREE.Vector2(-30, -30), new THREE.Vector2(30, -30), new THREE.Vector2(30, 30), new THREE.Vector2(-30, 30)])
    wall.holes.push(new THREE.Path([new THREE.Vector2(-W / 2, -H / 2), new THREE.Vector2(-W / 2, H / 2), new THREE.Vector2(W / 2, H / 2), new THREE.Vector2(W / 2, -H / 2)]))
    const star = new THREE.Shape()
    for (let i = 0; i < 10; i++) star[i ? 'lineTo' : 'moveTo'](Math.sin((i / 10) * Math.PI * 2) * (i % 2 ? 0.42 : 1), Math.cos((i / 10) * Math.PI * 2) * (i % 2 ? 0.42 : 1))
    const moon = new THREE.Shape()
    moon.absarc(0, 0, 1, 0.7, Math.PI * 2 - 0.7, false)
    moon.quadraticCurveTo(-0.35, 0, Math.cos(0.7), Math.sin(0.7))
    const bev = { depth: 0.16, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 3 }
    const starG = new THREE.ExtrudeGeometry(star, bev).translate(0, 0, -0.08)
    const moonG = new THREE.ExtrudeGeometry(moon, { ...bev, curveSegments: 40 }).translate(0, 0, -0.08)
    // a paper balloon and a biplane, both hung from the ceiling
    const bal = new Kit()
    for (let i = 0; i < 12; i++) bal.add(new THREE.SphereGeometry(0.62, 4, 22, (i / 12) * Math.PI * 2, Math.PI / 6), i % 2 ? '#fff1dc' : '#e2553c', { s: [1, 1.12, 1] })
    bal.cyl(0.2, 0.14, 0.16, '#f2c26a', 0, -0.74, 0).box(0.27, 0.2, 0.27, '#a9693f', 0, -1.14, 0)
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bal.cyl(0.008, 0.008, 0.34, '#fff1dc', x * 0.13, -0.92, z * 0.13, undefined, 5)
    const air = new Kit()
    air.add(new THREE.CapsuleGeometry(0.13, 0.6, 6, 16), '#2f7f86', { r: [0, 0, Math.PI / 2] }).box(0.26, 0.03, 1.25, '#f0a93c', 0.1, 0.17, 0).box(0.26, 0.03, 1.15, '#f0a93c', 0.1, -0.1, 0).box(0.14, 0.02, 0.44, '#f0a93c', -0.38, 0.03, 0).box(0.14, 0.2, 0.02, '#e2553c', -0.4, 0.13, 0).ball(0.06, '#e2553c', 0.45, 0, 0)
    for (const z of [-0.45, 0.45]) air.cyl(0.012, 0.012, 0.27, '#fff1dc', 0.1, 0.035, z, undefined, 6)
    const r = rnd(31)
    return {
      total,
      angle,
      solid,
      glow,
      starG,
      moonG,
      balloon: bal.done(),
      plane: air.done(),
      town: buildTown(),
      front: buildFront(),
      loco: buildLoco(),
      wagons: [0, 1, 2].map(buildWagon),
      wall: new THREE.ShapeGeometry(wall),
      shadow: new THREE.ShadowMaterial({ transparent: true, opacity: 0.42, color: '#07030f' }),
      mask: new THREE.MeshBasicMaterial({ colorWrite: false }),
      sky: new THREE.MeshBasicMaterial({ map: paperTexture('sky'), toneMapped: false }),
      side: new THREE.MeshLambertMaterial({ map: paperTexture('side') }),
      wood: new THREE.MeshLambertMaterial({ color: '#2b2358' }),
      gold: new THREE.MeshStandardMaterial({ color: '#ffd275', roughness: 0.42, metalness: 0.15, emissive: '#c9822a', emissiveIntensity: 0.35 }),
      string: new THREE.MeshBasicMaterial({ color: '#b9b4dd' }),
      thread: new THREE.CylinderGeometry(0.006, 0.006, 1, 5).translate(0, 0.5, 0),
      dotG: createDotGeometry(28),
      dotM: createDotMaterial('#fff3e6', 0.75),
      snowG: createDotGeometry(260),
      snowM: createDotMaterial('#ffffff', 0.7),
      puff: Array.from({ length: 28 }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), age: 9, s: 1 })),
      snow: Array.from({ length: 260 }, () => [r() * 2 - 1, r(), r(), r()]),
      m: new THREE.Matrix4(),
      v: new THREE.Vector3(),
    }
  }, [])
  // what hangs where: [x, y, z, scale]; the balloon hangs in front of the glass
  const HANG: [string, number, number, number, number][] = [
    ['moon', 2.35, 1.35, -4.0, 0.52],
    ['star', -2.9, 1.35, -3.4, 0.2],
    ['star', -1.2, 1.75, -2.2, 0.17],
    ['star', 1.1, 1.62, -1.3, 0.2],
    ['star', 3.0, 1.55, -0.9, 0.16],
    ['star', 0.3, 1.3, -3.9, 0.15],
    ['plane', -0.35, 1.0, -0.4, 0.78],
    ['balloon', -2.75, 1.18, 0.75, 0.86],
  ]
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    if (!POSTER) {
      st.t += dt
      st.s += dt * (0.85 + fast.get() * 1.9)
    }
    const k = lamp.get()
    S.glow.color.setScalar(0.28 + k * 1.0)
    S.sky.color.setScalar(0.5 + k * 0.42)
    inner.current!.intensity = 3 + k * 26
    head.current!.intensity = 2 + (1 - k) * 5
    key.current!.intensity = 0.5 + k * 1.5
    hemi.current!.intensity = 0.42 + k * 0.75
    const gap = [0, 0.93, 1.77, 2.61]
    cars.current.forEach((g, i) => {
      if (!g) return
      const a = S.angle(st.s - gap[i])
      trackPoint(a, g.position)
      g.position.y = FLOOR + 0.06 + Math.sin(st.t * 21 + i * 2) * 0.004
      g.rotation.y = Math.atan2(-TRACK.rz * Math.cos(a), -TRACK.rx * Math.sin(a))
    })
    hang.current.forEach((g, i) => {
      if (!g) return
      const [kind, , , , s] = HANG[i]
      g.rotation.y = kind === 'plane' ? 0.5 + Math.sin(st.t * 0.5) * 0.6 : Math.sin(st.t * (0.4 + (i % 3) * 0.13) + i * 2) * (kind === 'balloon' ? 0.5 : 0.7)
      g.rotation.z = Math.sin(st.t * 0.9 + i * 1.7) * (kind === 'balloon' ? 0.05 : 0.03)
      g.scale.setScalar(s)
    })
    // smoke
    const loco = cars.current[0]!
    st.next -= dt * (1 + fast.get() * 1.6)
    if (st.next < 0 && !POSTER) {
      st.next = 0.17
      const p = S.puff[st.smoke++ % 28]
      p.p.set(0.32, 0.82, 0).applyMatrix4(loco.matrix)
      p.v.set((Math.random() - 0.5) * 0.12, 0.5 + Math.random() * 0.15, (Math.random() - 0.5) * 0.12)
      p.age = 0
      p.s = 0.7 + Math.random() * 0.6
    }
    const pa = S.dotG.attributes.aAlpha as THREE.InstancedBufferAttribute
    S.puff.forEach((p, i) => {
      p.age += dt
      p.p.addScaledVector(p.v, dt)
      p.v.multiplyScalar(1 - dt * 0.7)
      const u = Math.min(1, p.age / 2.4)
      S.m.makeScale(1, 1, 1).scale(S.v.setScalar((0.12 + u * 0.5) * p.s)).setPosition(p.p)
      puffs.current!.setMatrixAt(i, S.m)
      pa.setX(i, u >= 1 ? 0 : (1 - u) * 0.55 * Math.min(1, p.age * 8))
    })
    pa.needsUpdate = true
    puffs.current!.instanceMatrix.needsUpdate = true
    // snow falls inside the cabinet and a little in front of it
    const sa = S.snowG.attributes.aAlpha as THREE.InstancedBufferAttribute
    S.snow.forEach(([x, y, z, q], i) => {
      const f = (y + st.t * (0.045 + q * 0.03)) % 1
      const zz = -D + 0.1 + z * (D + 1.7)
      const py = H / 2 - 0.05 - f * H
      S.m.makeScale(1, 1, 1).scale(S.v.setScalar(0.028 + q * 0.035)).setPosition(x * (W / 2 - 0.15) + Math.sin(st.t * 0.7 + i) * 0.12, py, zz)
      flakes.current!.setMatrixAt(i, S.m)
      sa.setX(i, Math.min(1, f * 8, (1 - f) * 14) * 0.85 * (zz > 0 ? Math.min(1, f * 2.2) : 1))
    })
    sa.needsUpdate = true
    flakes.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <Rig look={look} depth={depth} L={L} />
      <hemisphereLight ref={hemi} args={['#cfd4ff', '#a06a78', 1]} />
      <group position={[L.cx, L.cy, 0]}>
        <directionalLight ref={key} position={[-4.5, 7, 9]} color="#ffe7c8" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-far={30} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={5} />
        <pointLight ref={inner} position={[0.2, 1.7, -1.6]} color="#ffc98c" distance={9} decay={1.6} />
        {/* the page is not in the depth buffer, so the wall has to hide the cabinet behind it by itself */}
        <mesh geometry={S.wall} material={S.mask} renderOrder={-1} position-z={-0.01} />
        <mesh geometry={S.wall} material={S.shadow} receiveShadow />
        <mesh material={S.sky} position={[0, 0, -D]}>
          <planeGeometry args={[W, H]} />
        </mesh>
        {[-1, 1].map((d) => (
          <mesh key={d} material={S.side} position={[(d * W) / 2, 0, -D / 2]} rotation-y={(-d * Math.PI) / 2} receiveShadow>
            <planeGeometry args={[D, H]} />
          </mesh>
        ))}
        <mesh material={S.wood} position={[0, H / 2, -D / 2]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[W, D]} />
        </mesh>
        <mesh geometry={S.town.solid} material={S.solid} castShadow receiveShadow />
        <mesh geometry={S.town.lit} material={S.glow} />
        <mesh geometry={S.front} material={S.solid} castShadow receiveShadow />
        {[S.loco, ...S.wagons].map((c, i) => (
          <group key={i} ref={(g) => void (cars.current[i] = g)}>
            <mesh geometry={c.solid} material={S.solid} castShadow receiveShadow />
            {c.lit && <mesh geometry={c.lit} material={S.glow} />}
            {i === 0 && <pointLight ref={head} position={[0.95, 0.5, 0]} color="#ffdf9e" distance={3.2} decay={1.5} />}
          </group>
        ))}
        {HANG.map(([kind, x, y, z, s], i) => {
          const up = kind === 'moon' ? s * 0.98 : kind === 'balloon' ? s * 0.72 : kind === 'plane' ? 0.16 : s
          return (
            <group key={i} position={[x, y, z]}>
              <group ref={(g) => void (hang.current[i] = g)}>
                {kind === 'plane' || kind === 'balloon' ? <mesh geometry={kind === 'plane' ? S.plane : S.balloon} material={S.solid} castShadow receiveShadow /> : <mesh geometry={kind === 'moon' ? S.moonG : S.starG} material={S.gold} castShadow />}
              </group>
              <mesh geometry={S.thread} material={S.string} position-y={up} scale={[1, (z > 0 ? H / 2 + 0.35 : H / 2) - y - up, 1]} />
            </group>
          )
        })}
        <instancedMesh ref={puffs} args={[S.dotG, S.dotM, 28]} frustumCulled={false} renderOrder={5} />
        <instancedMesh ref={flakes} args={[S.snowG, S.snowM, 260]} frustumCulled={false} renderOrder={6} />
      </group>
    </>
  )
}

export default function ShopWindow() {
  const look = useLook({ poster: [-0.62, -0.3] })
  const depth = useMotionValue(1)
  const lamp = useMotionValue(1)
  const fast = useMotionValue(0)
  const [flat, setFlat] = useState(false)
  const [dark, setDark] = useState(false)
  const whistle = () => {
    animate(fast, [fast.get(), 1, 1, 0], { duration: 6, times: [0, 0.12, 0.6, 1], ease: 'easeInOut' })
  }
  return (
    <div className="stage shw">
      <style>{css}</style>
      <motion.div className="shw-wall" animate={{ opacity: dark ? 0.35 : 1 }} transition={{ duration: 0.9 }} />
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <h1>
            把头偏一偏，
            <br />
            往里面看
          </h1>
          <p>这一页是墙，墙上开了一扇橱窗。鼠标就是你的眼睛：往左站，就看见右边的柜壁。小火车绕一圈，会从玻璃里开到外面来。</p>
        </motion.div>
      </div>
      <div className="shw-gl">
        <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 40, near: 1, far: 40 }} gl={{ antialias: true, alpha: true }}>
          <Shop look={look} depth={depth} lamp={lamp} fast={fast} />
        </Canvas>
      </div>
      <div className="overlay shw-ui">
        <div className="dock">
          {look.canTilt && (
            <>
              <button className="seg" onClick={look.enableTilt}>
                <span>倾斜手机来看</span>
              </button>
              <span className="dock-sep" />
            </>
          )}
          <button className="seg" onClick={whistle}>
            <span>火车加速</span>
          </button>
          <button
            className="seg"
            aria-pressed={dark}
            onClick={() => {
              setDark(!dark)
              animate(lamp, dark ? 1 : 0, { duration: 0.9 })
            }}
          >
            <span>{dark ? '开灯' : '关灯'}</span>
          </button>
          <span className="dock-sep" />
          <button
            className="seg"
            aria-pressed={flat}
            onClick={() => {
              setFlat(!flat)
              animate(depth, flat ? 1 : 0, { duration: 0.9, ease: [0.5, 0, 0.1, 1] })
            }}
          >
            <span>{flat ? '打开视差' : '关掉视差对比'}</span>
          </button>
        </div>
        <p className="hint">移动鼠标 = 移动你的头</p>
      </div>
    </div>
  )
}

const css = `
.shw { background: #1d1430; }
.shw-wall { position: absolute; inset: 0; background:
  radial-gradient(60% 70% at 70% 52%, rgba(255,176,104,.34) 0%, rgba(255,150,110,.12) 45%, transparent 75%),
  repeating-linear-gradient(90deg, rgba(255,255,255,.028) 0 2px, transparent 2px 92px, rgba(0,0,0,.16) 92px 94px),
  linear-gradient(180deg, #33224f, #241737); }
.shw-gl { position: absolute; inset: 0; pointer-events: none; }
.shw-gl canvas { display: block; }
.shw .hero-copy { width: min(400px, calc(100% - 48px)); }
.shw .hero-copy h1 { font-size: clamp(36px, 4.2vw, 58px); line-height: 1.14; }
.shw .hero-copy p { color: rgba(244,242,238,.78); }
@media (max-width: 760px) {
  .shw .hero-copy h1 { font-size: 32px; }
  .shw .hero-copy p { margin-top: 12px; font-size: 14px; }
  .shw .dock .seg { flex: none; }
}
`
