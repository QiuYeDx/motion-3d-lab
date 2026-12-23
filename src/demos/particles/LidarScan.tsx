import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'
import { EGO_X, SENSOR_Y, createWorld, jaywalk, scan, stepWorld, type Cloud, type World } from './lidarWorld'

/*
 * 激光雷达 — a street that is never drawn, only measured. Each frame the scanner sweeps a wedge of real ray casts
 * (lidarWorld) and appends the returns to a ring buffer of points; points fade with age, those on moving things
 * quickly, so nothing smears. The tracker's boxes only appear around objects the beams have actually hit.
 */

const BG = '#04070c'
const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const CAP = MOBILE ? 200000 : 440000
const LIFE = 3.3
const HZ = 1.15
const MAX_BOX = 16
const MAX_TAG = 6

type ColorMode = 'range' | 'height' | 'class'
type Beams = 16 | 64 | 128
type View = 'chase' | 'top' | 'driver'

const COLORS: { value: ColorMode; label: string }[] = [
  { value: 'range', label: '距离' },
  { value: 'height', label: '高度' },
  { value: 'class', label: '类别' },
]
const BEAMS: { value: Beams; label: string }[] = [
  { value: 16, label: '16 线' },
  { value: 64, label: '64 线' },
  { value: 128, label: '128 线' },
]
const VIEWS: { value: View; label: string }[] = [
  { value: 'chase', label: '跟随' },
  { value: 'top', label: '俯视' },
  { value: 'driver', label: '车顶' },
]
const STEPS: Record<Beams, number> = { 16: 2600, 64: MOBILE ? 800 : 1500, 128: MOBILE ? 420 : 960 }
// azimuth (0 = behind the car), elevation, distance, look-ahead
const CAMS: Record<View, [number, number, number, number]> = {
  chase: [0.4, 0.42, 25, 9],
  top: [0, 1.5, 52, 9],
  driver: [0, 0.1, 0.4, 6],
}

type Ctl = {
  az: MotionValue<number>
  el: MotionValue<number>
  dist: MotionValue<number>
  ahead: MotionValue<number>
  mix: MotionValue<number>[]
  beams: Beams
  world: World
}

const VERT = /* glsl */ `
uniform float uTime;
uniform float uDpr;
uniform vec3 uMix;       // weights: range, height, class
uniform vec3 uCls[6];
attribute vec3 aData;    // birth, class + intensity, range
varying vec3 vCol;
vec3 ramp(float t) {
  // near → far: warm white, amber, magenta, blue, teal
  t = clamp(t, 0.0, 1.0);
  vec3 a = vec3(1.00, 0.72, 0.32), b = vec3(1.00, 0.28, 0.36), c = vec3(0.52, 0.26, 0.95), d = vec3(0.12, 0.58, 0.98), e = vec3(0.10, 0.82, 0.68);
  if (t < 0.18) return mix(a, b, t / 0.18);
  if (t < 0.40) return mix(b, c, (t - 0.18) / 0.22);
  if (t < 0.66) return mix(c, d, (t - 0.40) / 0.26);
  return mix(d, e, (t - 0.66) / 0.34);
}
void main() {
  float cls = floor(aData.y + 0.001);
  float glow = fract(aData.y + 0.001);
  bool moving = cls > 2.5 && cls < 4.5;
  float life = moving ? 0.95 : ${LIFE.toFixed(2)};
  float age = uTime - aData.x;
  float k = clamp(1.0 - age / life, 0.0, 1.0);
  vec3 col = ramp(aData.z / 46.0) * uMix.x
    + ramp(1.0 - clamp(position.y / 8.5, 0.0, 1.0)) * uMix.y
    + uCls[int(cls)] * uMix.z;
  float fresh = exp(-max(age, 0.0) * 11.0);
  col = mix(col, vec3(0.85, 1.0, 0.97), fresh * 0.55);
  vCol = col * (0.3 + 1.5 * glow) * pow(k, 0.7) * (1.0 + fresh * 0.9);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(42.0 / -mv.z, 1.5, 3.6) * uDpr;
  if (age < 0.0 || age > life || aData.x < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`
const FRAG = /* glsl */ `
varying vec3 vCol;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vCol * (1.0 - smoothstep(0.55, 1.0, d)), 1.0);
  #include <colorspace_fragment>
}`

const CLASS_HEX = ['#3b4f6e', '#4d6fd6', '#3cc46f', '#ff9a3d', '#ff4f8b', '#e6d64a']

const CORNERS = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 0, 1],
  [0, 0, 1],
  [0, 1, 0],
  [1, 1, 0],
  [1, 1, 1],
  [0, 1, 1],
]
const EDGES = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7]

/* ------------------------------------------------------------------ scene */

const _v = new THREE.Vector3()

function Street({ ctl, tags, hud, onBrake }: { ctl: Ctl; tags: React.RefObject<HTMLDivElement | null>; hud: React.RefObject<HTMLDivElement | null>; onBrake: (b: boolean) => void }) {
  const gl = useThree((s) => s.gl)
  const ego = useRef<THREE.Group>(null)
  const puck = useRef<THREE.Group>(null)
  useScreenWarmup()

  const R = useMemo(() => {
    const cloud: Cloud = { cap: CAP, pos: new Float32Array(CAP * 3), data: new Float32Array(CAP * 3).fill(-1), head: 0 }
    const geo = new THREE.BufferGeometry()
    const pos = new THREE.BufferAttribute(cloud.pos, 3).setUsage(THREE.DynamicDrawUsage)
    const data = new THREE.BufferAttribute(cloud.data, 3).setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('position', pos)
    geo.setAttribute('aData', data)
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uDpr: { value: 1 },
        uMix: { value: new THREE.Vector3(1, 0, 0) },
        uCls: { value: CLASS_HEX.map((h) => new THREE.Color(h).multiplyScalar(1.5)) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const lines = (n: number) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
      return g
    }
    const additive = () => new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    // the car: a dark body with lit edges
    const body = new THREE.Shape([
      [-2.25, 0.32],
      [2.25, 0.32],
      [2.28, 0.78],
      [1.15, 0.98],
      [0.45, 1.46],
      [-1.35, 1.46],
      [-2.15, 1.02],
      [-2.28, 0.75],
    ].map(([z, y]) => new THREE.Vector2(z, y)))
    const car = new THREE.ExtrudeGeometry(body, { depth: 1.8, bevelEnabled: false }).translate(0, 0, -0.9).rotateY(-Math.PI / 2)
    return { cloud, geo, pos, data, mat, boxes: lines(MAX_BOX * 24), beams: lines(48 * 2), lineMat: additive(), car, carEdges: new THREE.EdgesGeometry(car, 25), braking: false, started: false, hudT: 0 }
  }, [])
  useEffect(
    () => () => {
      for (const g of [R.geo, R.boxes, R.beams, R.car, R.carEdges]) g.dispose()
      R.mat.dispose()
      R.lineMat.dispose()
    },
    [R],
  )

  useFrame(({ camera, size }, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const w = ctl.world
    const { cloud } = R
    const from = cloud.head
    let n = 0
    if (!R.started) {
      // start with the street already measured once round
      R.started = true
      if (POSTER) jaywalk(w)
      for (let i = 0; i < (POSTER ? 170 : 40); i++) {
        stepWorld(w, 1 / 50)
        scan(w, cloud, 1 / 50, ctl.beams, STEPS[ctl.beams], HZ)
      }
      R.pos.needsUpdate = R.data.needsUpdate = true
    } else {
      stepWorld(w, dt)
      n = scan(w, cloud, dt, ctl.beams, STEPS[ctl.beams], HZ)
      if (n) {
        for (const a of [R.pos, R.data]) {
          if (from + n <= CAP) a.addUpdateRange(from * 3, n * 3)
          else {
            a.addUpdateRange(from * 3, (CAP - from) * 3)
            a.addUpdateRange(0, (from + n - CAP) * 3)
          }
          a.needsUpdate = true
        }
      }
    }
    if (w.braking !== R.braking) {
      R.braking = w.braking
      onBrake(w.braking)
    }
    const U = R.mat.uniforms
    U.uTime.value = w.time
    U.uDpr.value = gl.getPixelRatio()
    U.uMix.value.set(ctl.mix[0].get(), ctl.mix[1].get(), ctl.mix[2].get())

    /* ---- camera, orbiting a point ahead of the car */
    const mobile = size.width < 760
    const cam = camera as THREE.PerspectiveCamera
    const az = ctl.az.get()
    const el = ctl.el.get()
    const d = ctl.dist.get() * (mobile ? 1.25 : 1)
    const ahead = ctl.ahead.get()
      const ty = THREE.MathUtils.lerp(1.2, SENSOR_Y + 0.35, 1 - THREE.MathUtils.smoothstep(ctl.dist.get(), 0.4, 6))
    const tz = w.z + ahead * THREE.MathUtils.smoothstep(ctl.dist.get(), 0.4, 6)
    cam.position.set(EGO_X + Math.sin(az) * Math.cos(el) * d, Math.max(0.6, ty + Math.sin(el) * d), tz - Math.cos(az) * Math.cos(el) * d)
    _v.set(EGO_X, ty, tz)
    cam.lookAt(_v)
    const ox = mobile || POSTER ? 0 : 0.06
    const oy = POSTER ? 0 : mobile ? 0.1 : 0.04
    cam.setViewOffset(size.width, size.height, -ox * size.width, oy * size.height, size.width, size.height)
    cam.updateMatrixWorld()

    /* ---- our own car */
    ego.current!.position.set(EGO_X, 0, w.z)
    ego.current!.visible = ctl.dist.get() > 3
    puck.current!.rotation.y = w.angle

    /* ---- the beams that are out right now */
    const bp = R.beams.attributes.position as THREE.BufferAttribute
    const bc = R.beams.attributes.color as THREE.BufferAttribute
    for (let i = 0; i < w.beamCount; i++) {
      bp.setXYZ(i * 2, EGO_X, SENSOR_Y, w.z)
      bp.setXYZ(i * 2 + 1, w.beams[i * 3], w.beams[i * 3 + 1], w.beams[i * 3 + 2])
      bc.setXYZ(i * 2, 0.1, 0.42, 0.38)
      bc.setXYZ(i * 2 + 1, 0.0, 0.05, 0.045)
    }
    bp.needsUpdate = bc.needsUpdate = true
    R.beams.setDrawRange(0, w.beamCount * 2)

    /* ---- tracker boxes + labels */
    const xp = R.boxes.attributes.position as THREE.BufferAttribute
    const xc = R.boxes.attributes.color as THREE.BufferAttribute
    const els = tags.current?.children
    let b = 0
    let t = 0
    for (const a of w.actors) {
      const k = Math.min(1, Math.max(0, (a.conf - 0.25) / 0.5))
      const dz = a.z - w.z
      const range = Math.hypot(a.x - EGO_X, dz)
      if (k <= 0 || b >= MAX_BOX || range > 46) continue
      const alert = a.jaywalker && w.braking
      const [r, g, bl] = alert ? [1, 0.12, 0.16] : a.type === 'car' ? [0.95, 0.48, 0.12] : [0.95, 0.2, 0.46]
      const pulse = alert ? 1.1 + 0.5 * Math.sin(w.time * 12) : 0.62
      for (let i = 0; i < 24; i++) {
        const c = CORNERS[EDGES[i]]
        xp.setXYZ(b * 24 + i, a.x + (c[0] - 0.5) * (a.w + 0.16), c[1] * (a.h + 0.1), a.z + (c[2] - 0.5) * (a.l + 0.16))
        xc.setXYZ(b * 24 + i, r * k * pulse, g * k * pulse, bl * k * pulse)
      }
      b++
      if (els && t < MAX_TAG && range < 34) {
        _v.set(a.x, a.h + 0.45, a.z).project(cam)
        if (_v.z < 1 && Math.abs(_v.x) < 0.96 && _v.y < 0.8 && _v.y > -0.9) {
          const e = els[t++] as HTMLElement
          e.style.transform = `translate3d(${((_v.x * 0.5 + 0.5) * size.width).toFixed(1)}px, ${((0.5 - _v.y * 0.5) * size.height).toFixed(1)}px, 0) translate(-50%, -100%)`
          e.style.opacity = String(k)
          e.dataset.kind = alert ? 'alert' : a.type
          e.textContent = `${alert ? '横穿' : a.type === 'car' ? '车辆' : '行人'} ${range.toFixed(1)} m`
        }
      }
    }
    xp.needsUpdate = xc.needsUpdate = true
    R.boxes.setDrawRange(0, b * 24)
    if (els) for (; t < els.length; t++) (els[t] as HTMLElement).style.opacity = '0'

    R.hudT -= dt
    if (R.hudT <= 0 && hud.current) {
      R.hudT = 0.2
      const q = hud.current.querySelectorAll('b')
      q[0].textContent = `${Math.round(w.v * 3.6)}`
      q[1].textContent = `${(w.rate / 10000).toFixed(1)}`
      q[2].textContent = String(b)
    }
  })

  return (
    <>
      <points geometry={R.geo} material={R.mat} frustumCulled={false} />
      <lineSegments geometry={R.beams} material={R.lineMat} frustumCulled={false} />
      <lineSegments geometry={R.boxes} material={R.lineMat} frustumCulled={false} />
      <group ref={ego}>
        <mesh geometry={R.car}>
          <meshBasicMaterial color="#08131b" polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
        </mesh>
        <lineSegments geometry={R.carEdges}>
          <lineBasicMaterial color="#1f8f86" />
        </lineSegments>
        <mesh position={[0, 1.56, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.2, 12]} />
          <meshBasicMaterial color="#12333a" />
        </mesh>
        <group ref={puck} position={[0, SENSOR_Y - 0.12, 0]}>
          <mesh>
            <cylinderGeometry args={[0.2, 0.2, 0.26, 28]} />
            <meshBasicMaterial color="#1b6f70" />
          </mesh>
          <mesh position={[0, 0, 0.19]}>
            <boxGeometry args={[0.16, 0.18, 0.05]} />
            <meshBasicMaterial color="#c9fff5" />
          </mesh>
        </group>
      </group>
    </>
  )
}

/* ------------------------------------------------------------------ page */

export default function LidarScan() {
  const ctl = useMemo<Ctl>(
    () => ({
      az: motionValue(CAMS.chase[0]),
      el: motionValue(CAMS.chase[1]),
      dist: motionValue(CAMS.chase[2]),
      ahead: motionValue(CAMS.chase[3]),
      mix: [motionValue(1), motionValue(0), motionValue(0)],
      beams: 64,
      world: createWorld(),
    }),
    [],
  )
  const [color, setColor] = useState<ColorMode>('range')
  const [beams, setBeams] = useState<Beams>(64)
  const [view, setView] = useState<View>('chase')
  const [brake, setBrake] = useState(false)
  const tags = useRef<HTMLDivElement>(null)
  const hud = useRef<HTMLDivElement>(null)
  const lastUser = useRef(-1e9)
  const user = () => (lastUser.current = performance.now())

  const pickColor = (c: ColorMode) => {
    setColor(c)
    COLORS.forEach((it, i) => animate(ctl.mix[i], it.value === c ? 1 : 0, { duration: 0.6, ease: [0.4, 0, 0.2, 1] }))
  }
  const pickBeams = (b: Beams) => {
    ctl.beams = b
    setBeams(b)
  }
  const pickView = (v: View) => {
    glide.current?.stop()
    setView(v)
    const to = CAMS[v]
    // unwind any full turns the visitor dragged
    ctl.az.set(ctl.az.get() - Math.PI * 2 * Math.round(ctl.az.get() / (Math.PI * 2)))
    ;[ctl.az, ctl.el, ctl.dist, ctl.ahead].forEach((m, i) => animate(m, to[i], { type: 'spring', stiffness: 46, damping: 14 }))
  }

  // unattended: every so often somebody crosses, and the colouring moves on
  useEffect(() => {
    if (POSTER) return
    let last = performance.now()
    let n = 0
    const id = setInterval(() => {
      const now = performance.now()
      if (now - lastUser.current < 15000 || now - last < 9000 || document.hidden) return
      last = now
      if (n++ % 2 === 0) jaywalk(ctl.world)
      else
        setColor((c) => {
          const next = COLORS[(COLORS.findIndex((x) => x.value === c) + 1) % COLORS.length].value
          COLORS.forEach((it, i) => animate(ctl.mix[i], it.value === next ? 1 : 0, { duration: 1.2 }))
          return next
        })
    }, 500)
    return () => clearInterval(id)
  }, [ctl])

  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)

  return (
    <div
      className="stage lid"
      style={{ background: BG }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        glide.current?.stop()
        ctl.el.stop()
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
        user()
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        ctl.az.set(ctl.az.get() - (e.clientX - d.x) * 0.006)
        ctl.el.set(THREE.MathUtils.clamp(ctl.el.get() + (e.clientY - d.y) * 0.004, 0.03, 1.5))
        d.x = e.clientX
        d.y = e.clientY
      }}
      onPointerUp={(e) => {
        if (drag.current?.id !== e.pointerId) return
        drag.current = null
        user()
        glide.current = animate(ctl.az, ctl.az.get(), { type: 'inertia', velocity: ctl.az.getVelocity(), power: 0.35, timeConstant: 500 })
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      <style>{css}</style>
      <Canvas dpr={[1, 2]} camera={{ fov: 48, near: 0.05, far: 260 }} gl={{ antialias: true, alpha: false }} onCreated={({ scene }) => void (scene.background = new THREE.Color(BG))}>
        <Street ctl={ctl} tags={tags} hud={hud} onBrake={setBrake} />
      </Canvas>

      <div className="overlay lid-ui">
        <div className="lid-tags" ref={tags} aria-hidden>
          {Array.from({ length: MAX_TAG }, (_, i) => (
            <span key={i} />
          ))}
        </div>
        <div className="lid-hud" ref={hud}>
          <p>
            <b>0</b>
            <span>km/h</span>
          </p>
          <p>
            <b>0</b>
            <span>万点 / 秒</span>
          </p>
          <p>
            <b>0</b>
            <span>个目标</span>
          </p>
        </div>
        <div className="lid-scrim" />
        <BigLabel
          id={brake ? 'brake' : 'cruise'}
          meta={`${beams} 线 · ${HZ} 圈 / 秒 · 量程 72 m`}
          title={brake ? '礼让行人' : '看不见的街道'}
          sub={brake ? '有人横穿，正在减速等待' : '画面里没有模型，只有激光打回来的点'}
        />
        <AnimatePresence>
          {color === 'class' && (
            <motion.ul className="lid-legend" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.3 }}>
              {['路面', '建筑', '植物', '车辆', '行人', '杆件'].map((t, i) => (
                <li key={t}>
                  <i style={{ background: CLASS_HEX[i] }} />
                  {t}
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
        <div className="dock" onPointerDown={user}>
          <Seg items={COLORS} value={color} onChange={pickColor} />
          <span className="dock-sep" />
          <Seg items={BEAMS} value={beams} onChange={pickBeams} />
          <span className="dock-sep" />
          <Seg items={VIEWS} value={view} onChange={pickView} />
          <span className="dock-sep" />
          <button className="seg lid-walk" disabled={brake} onClick={() => jaywalk(ctl.world)}>
            <span>让行人横穿</span>
          </button>
        </div>
        <p className="hint">拖动环视</p>
      </div>
    </div>
  )
}

const css = `
.lid { cursor: grab; touch-action: none; }
.lid:active { cursor: grabbing; }
.lid canvas { display: block; }
.lid-scrim { position: absolute; left: -8vw; bottom: -6vh; width: min(900px, 120vw); height: 440px; pointer-events: none !important; background: radial-gradient(closest-side, ${BG}f2, ${BG}cc 45%, transparent); }
.lid-tags { position: absolute; inset: 0; pointer-events: none !important; overflow: hidden; }
.lid-tags span {
  position: absolute; left: 0; top: 0; opacity: 0; white-space: nowrap; padding: 4px 7px; border-radius: 5px;
  font: 600 11px/1 var(--mono); font-variant-numeric: tabular-nums; color: #0a0d12; background: #ff9a3d; will-change: transform;
}
.lid-tags span[data-kind='person'] { background: #ff6f9f; }
.lid-tags span[data-kind='alert'] { background: #ff3340; color: #fff; }
.lid-hud { position: absolute; right: 24px; top: 76px; display: grid; gap: 14px; text-align: right; pointer-events: none !important; padding: 14px 10px 14px 18px; border-radius: 14px; background: ${BG}cc; }
.lid-hud p { margin: 0; display: flex; justify-content: flex-end; align-items: baseline; gap: 7px; }
.lid-hud b { font: 600 24px/1 var(--display); font-variant-numeric: tabular-nums; }
.lid-hud span { width: 62px; text-align: left; font: 500 12px/1 var(--sans); color: var(--fg-2); }
.lid-legend { position: absolute; right: 24px; bottom: 64px; margin: 0; padding: 14px 16px; border-radius: 14px; background: ${BG}cc; list-style: none; display: grid; gap: 9px; font-size: 12.5px; color: var(--fg-2); pointer-events: none !important; }
.lid-legend li { display: flex; align-items: center; gap: 8px; }
.lid-legend i { width: 9px; height: 9px; border-radius: 50%; }
.lid-walk { color: #ff8fb4; transition: opacity .2s, color .2s; }
.lid-walk:disabled { opacity: .4; cursor: default; }
.lid .hint { padding: 5px 9px; margin: 0; border-radius: 8px; background: ${BG}cc; right: 24px; bottom: 26px; }
@media (max-width: 760px) {
  .lid .dock { left: 16px; right: 16px; transform: none; }
  .lid .dock .seg { padding: 0 10px; flex: none; }
  .lid-hud { right: 12px; top: 62px; gap: 9px; padding: 10px 6px 10px 12px; }
  .lid-hud b { font-size: 17px; }
  .lid-hud span { width: 56px; font-size: 11px; }
  .lid-legend { display: none; }
}
`
