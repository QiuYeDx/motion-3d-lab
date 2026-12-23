import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { animate, motion, motionValue, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'

/*
 * 磁流体 — a dish of ferrofluid as a displaced disc. Each magnet under the dish drags a mound of liquid along and,
 * where its field is strong enough, breaks the surface into spikes: a hexagonal lattice whose pitch tightens and whose
 * peaks grow with the field (the normal-field instability). Heights and slopes are computed in the vertex shader; the
 * CPU only moves three magnets on springs, so the liquid lags, overshoots and settles.
 */

const MAG = 3
const R = 2.55 // inner radius of the dish
const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const GRID = MOBILE ? 300 : 520

type Tint = 'black' | 'blue' | 'red'
const TINTS: { value: Tint; label: string; body: string; sheen: string }[] = [
  { value: 'black', label: '墨黑', body: '#050506', sheen: '#ffffff' },
  { value: 'blue', label: '深蓝', body: '#03104a', sheen: '#a9c4ff' },
  { value: 'red', label: '酒红', body: '#4a0310', sheen: '#ffc2b8' },
]
type Play = 'drift' | 'beat' | 'still'
const PLAYS: { value: Play; label: string }[] = [
  { value: 'drift', label: '游走' },
  { value: 'beat', label: '脉动' },
  { value: 'still', label: '静置' },
]

type Ctl = {
  play: Play
  power: MotionValue<number>
  field: number
  touch: { on: boolean; x: number; z: number; press: number }
  tint: (typeof TINTS)[number]
}

const LIQUID = /* glsl */ `
uniform vec4 uMag[${MAG}];    // x, z, strength, lattice angle
uniform float uTime;
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
/** one peak per hexagonal cell: 1 at the tip, 0 at the rim, concave like a drawn-out drop */
float peaks(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5;
  vec2 q = dot(a, a) < dot(b, b) ? a : b;
  float d = clamp(1.0 - length(q) / 0.545, 0.0, 1.0);
  return d * d * (0.42 + 0.58 * d);
}
/** liquid surface above the dish floor at p; < 0 where the floor is dry */
float surface(vec2 p) {
  float dry = 1.0, spikes = 0.0;
  for (int i = 0; i < ${MAG}; i++) {
    vec4 m = uMag[i];
    vec2 q = p - m.xy;
    float r2 = dot(q, q), s = m.z;
    if (s < 0.004) continue;
    float w = 0.62 + 0.24 * s;
    float g = exp(-r2 / (w * w));
    // puddles run together like drops: what stays dry is what every one of them leaves dry
    dry *= 1.0 - g * min(0.92, 0.42 + 0.5 * s);
    // field on the liquid: spikes only above a threshold, denser and taller towards the middle
    float f = s * exp(-r2 / (0.62 * w * w * 1.25));
    float a = smoothstep(0.16, 0.95, f);
    float pitch = mix(4.3, 5.6, smoothstep(0.3, 1.3, s));
    vec2 l = rot(q, m.w) * pitch * (1.0 - 0.10 * sqrt(r2));
    float pk = peaks(l + 0.0001);
    spikes = max(spikes, pk * a * (0.24 + 0.52 * f));
  }
  float mound = 0.40 * (1.0 - dry) - 0.075;
  float body = mound + 0.006 * sin(p.x * 3.1 + uTime * 1.1) * sin(p.y * 2.7 - uTime * 0.9);
  return body + spikes * smoothstep(-0.03, 0.10, mound);
}
`
const VERT = /* glsl */ `
${LIQUID}
varying vec3 vW;
varying vec3 vN;
varying float vH;
void main() {
  vec2 p = position.xy;
  float e = 0.0065;
  float h = surface(p), hx = surface(p + vec2(e, 0.0)), hz = surface(p + vec2(0.0, e));
  vH = h;
  vN = normalize(vec3(h - hx, e, h - hz));
  vec4 w = modelMatrix * vec4(p.x, max(h, -0.02), p.y, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const FRAG = /* glsl */ `
uniform vec3 uBody;
uniform vec3 uSheen;
varying vec3 vW;
varying vec3 vN;
varying float vH;
/** the room the liquid mirrors: a bright ceiling panel, a window on the left, a dark floor */
vec3 room(vec3 r) {
  float up = r.y;
  vec3 c = mix(vec3(0.045, 0.045, 0.05), vec3(0.30, 0.31, 0.33), smoothstep(-0.1, 0.9, up));
  vec2 t = r.xz / max(up, 0.05);
  float ceil1 = (1.0 - smoothstep(0.42, 0.50, abs(t.x + 0.25))) * (1.0 - smoothstep(1.2, 1.35, abs(t.y + 0.1))) * step(0.05, up);
  float ceil2 = (1.0 - smoothstep(0.10, 0.14, abs(t.x - 1.05))) * (1.0 - smoothstep(1.5, 1.7, abs(t.y))) * step(0.05, up);
  vec2 s = r.zy / max(-r.x, 0.05);
  float win = (1.0 - smoothstep(0.55, 0.62, abs(s.x - 0.1))) * smoothstep(0.02, 0.08, s.y) * (1.0 - smoothstep(0.75, 0.85, s.y)) * step(0.05, -r.x);
  return c + vec3(1.0, 0.99, 0.97) * (ceil1 * 2.3 + win * 1.5) + vec3(0.92, 0.95, 1.0) * ceil2 * 1.7;
}
void main() {
  if (vH < 0.0) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  float nv = max(dot(n, v), 0.0);
  float f = 0.05 + 0.95 * pow(1.0 - nv, 5.0);
  vec3 r = reflect(-v, n);
  vec3 env = room(r);
  // spikes shade the valleys between them
  float ao = 0.35 + 0.65 * smoothstep(0.02, 0.42, vH + 0.25 * n.y);
  vec3 col = uBody * (0.6 + 0.8 * max(n.y, 0.0)) + env * mix(vec3(1.0), uSheen, 0.75) * (0.10 + f * 0.95) * ao;
  // where the film gets thin the dish glimmers through as a warm rim
  float rim = 1.0 - smoothstep(0.0, 0.02, vH);
  col = mix(col, vec3(0.20, 0.14, 0.09), rim * 0.55);
  col = col / (1.0 + max(col - 0.75, 0.0) * 0.6);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`
/** glazed floor of the dish: contact shadow and a soft reflection of the black liquid */
const FLOOR_FRAG = /* glsl */ `
${LIQUID}
varying vec3 vW;
void main() {
  vec2 p = vW.xz;
  float h = surface(p);
  // look for liquid towards the light and all around: shadow and occlusion
  float sh = 0.0, ao = 0.0;
  for (int i = 1; i < 9; i++) {
    float k = float(i) * 0.055;
    sh = max(sh, smoothstep(0.0, 0.12, surface(p + vec2(-0.62, 0.48) * k) - k * 0.62));
    float a = float(i) * 0.785;
    ao += smoothstep(-0.05, 0.12, surface(p + vec2(cos(a), sin(a)) * 0.13));
  }
  float r = length(p) / ${R.toFixed(2)};
  vec3 col = mix(vec3(0.90, 0.89, 0.87), vec3(0.80, 0.79, 0.775), smoothstep(0.3, 1.0, r));
  // tiny scale marks on the glaze
  float rings = abs(fract(length(p) * 2.0) - 0.5);
  col *= 1.0 - 0.05 * smoothstep(0.485, 0.497, rings);
  col *= 1.0 - 0.52 * sh;
  col *= 1.0 - 0.055 * ao;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`

const _v = new THREE.Vector3()

function Dish({ ctl }: { ctl: Ctl }) {
  useScreenWarmup()
  const S = useMemo(() => {
    // a square grid mapped to a disc keeps the triangles even
    const g = new THREE.PlaneGeometry(2, 2, GRID, GRID)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      p.setXY(i, x * Math.sqrt(1 - (y * y) / 2) * R, y * Math.sqrt(1 - (x * x) / 2) * R)
    }
    const shared = { uMag: { value: Array.from({ length: MAG }, () => new THREE.Vector4()) }, uTime: { value: 0 } }
    const liquid = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...shared, uBody: { value: new THREE.Color(ctl.tint.body) }, uSheen: { value: new THREE.Color(ctl.tint.sheen) } } })
    const floor = new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: FLOOR_FRAG,
      uniforms: shared,
    })
    const bowl = new THREE.LatheGeometry(
      (
        [
          [R - 0.02, -0.02],
          [R + 0.1, 0.03],
          [R + 0.24, 0.16],
          [R + 0.32, 0.34],
          [R + 0.38, 0.37],
          [R + 0.43, 0.33],
          [R + 0.38, 0.12],
          [R + 0.2, -0.12],
          [1.5, -0.2],
          [1.45, -0.32],
        ] as const
      ).map(([x, y]) => new THREE.Vector2(x, y)),
      128,
    )
    return { g, shared, liquid, floor, bowl, t: 0, m: Array.from({ length: MAG }, (_, i) => ({ x: i - 1, z: 0, vx: 0, vz: 0, s: 0, vs: 0, a: i * 0.7 })), warmed: false, c: new THREE.Color() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(
    () => () => {
      S.g.dispose()
      S.bowl.dispose()
      S.liquid.dispose()
      S.floor.dispose()
    },
    [S],
  )

  const step = (dt: number) => {
    S.t += dt
    const t = S.t
    const T = ctl.touch
    S.m.forEach((m, i) => {
      let tx = 0
      let tz = 0
      let ts = 0
      if (i === 0 && T.on) {
        tx = T.x
        tz = T.z
        ts = 1.0 + T.press * 0.55
      } else if (ctl.play === 'still') {
        const a = (i / MAG) * Math.PI * 2 + 0.5
        tx = Math.cos(a) * 0.55
        tz = Math.sin(a) * 0.55
        ts = T.on ? 0.1 : 0.14
      } else if (ctl.play === 'beat') {
        // one big magnet switched on and off, two small ones off the beat
        const b = Math.pow(Math.max(0, Math.sin(t * 2.6 + i * 1.9)), 3)
        const a = i * 2.1 + t * 0.12
        tx = i ? Math.cos(a) * 1.35 : 0
        tz = i ? Math.sin(a) * 1.35 : 0
        ts = i ? 0.3 + b * 0.55 : 0.35 + b * 1.05
      } else {
        const a = t * (0.34 + i * 0.07) + (i * Math.PI * 2) / MAG
        const r = 1.0 + 0.45 * Math.sin(t * 0.31 + i * 2)
        tx = Math.cos(a) * r
        tz = Math.sin(a) * r * 0.92
        ts = 0.62 + 0.34 * Math.sin(t * 0.62 + i * 2.2)
        if (T.on) ts *= 0.45
      }
      ts *= ctl.field * ctl.power.get()
      const l = Math.hypot(tx, tz)
      const max = R - 0.72
      if (l > max) {
        tx *= max / l
        tz *= max / l
      }
      // heavy liquid: it follows late and swings a little past
      m.vx += ((tx - m.x) * 38 - m.vx * 8.5) * dt
      m.vz += ((tz - m.z) * 38 - m.vz * 8.5) * dt
      m.vs += ((ts - m.s) * 90 - m.vs * 9) * dt
      m.x += m.vx * dt
      m.z += m.vz * dt
      m.s = Math.max(0, m.s + m.vs * dt)
      m.a += dt * 0.12 * (i % 2 ? -1 : 1)
      S.shared.uMag.value[i].set(m.x, m.z, m.s, m.a)
    })
    S.shared.uTime.value = t
  }
  useFrame((_, raw) => {
    if (!S.warmed) {
      S.warmed = true
      for (let i = 0; i < (POSTER ? 330 : 90); i++) step(1 / 60)
    }
    const dt = Math.min(raw, 1 / 30)
    if (!POSTER) {
      step(dt / 2)
      step(dt / 2)
    }
    const k = 1 - Math.exp(-dt * 5)
    S.liquid.uniforms.uBody.value.lerp(S.c.set(ctl.tint.body), k)
    S.liquid.uniforms.uSheen.value.lerp(S.c.set(ctl.tint.sheen), k)
  })

  const move = (e: ThreeEvent<PointerEvent>) => {
    _v.copy(e.point)
    ctl.touch.on = true
    ctl.touch.x = _v.x
    ctl.touch.z = _v.z
  }
  const press = (v: number) => animate(ctl.touch.press, v, { type: 'spring', stiffness: 200, damping: 16, onUpdate: (k) => (ctl.touch.press = k) })
  return (
    <group>
      <mesh position-y={-0.012} rotation-x={-Math.PI / 2} material={S.floor}>
        <circleGeometry args={[R + 0.02, 128]} />
      </mesh>
      <mesh geometry={S.g} material={S.liquid} frustumCulled={false} />
      <mesh geometry={S.bowl} castShadow receiveShadow>
        <meshStandardMaterial color="#f4f2ee" roughness={0.32} side={THREE.DoubleSide} />
      </mesh>
      {/* what the pointer meets: the plane of the liquid */}
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={0.12}
        onPointerMove={move}
        onPointerDown={(e) => {
          move(e)
          press(1)
        }}
        onPointerUp={(e) => {
          press(0)
          if (e.pointerType !== 'mouse') ctl.touch.on = false
        }}
        onPointerOut={() => {
          press(0)
          ctl.touch.on = false
        }}
      >
        <circleGeometry args={[R + 0.3, 64]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} transparent />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.32} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial transparent opacity={0.2} color="#3a3630" />
      </mesh>
    </group>
  )
}

function Rig() {
  const p = useRef({ x: 0, y: 0 })
  useFrame(({ camera, size, pointer }, dt) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 2.5)
    p.current.x += ((POSTER || mobile ? 0 : pointer.x) - p.current.x) * k
    p.current.y += ((POSTER || mobile ? 0 : pointer.y) - p.current.y) * k
    const d = (POSTER ? 9.8 : 11.8) * Math.max(1, (mobile ? 0.9 : 1.4) / (size.width / size.height))
    const el = 0.62 + p.current.y * 0.05
    const az = 0.16 + p.current.x * 0.1
    cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
    cam.lookAt(0, 0.05, 0)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.18 * size.width, (POSTER ? 0 : mobile ? 0.17 : 0.03) * size.height, size.width, size.height)
  }, -1)
  return null
}

export default function Ferrofluid() {
  const [play, setPlay] = useState<Play>('drift')
  const [tint, setTint] = useState<Tint>('black')
  const [field, setField] = useState(1)
  const ctl = useMemo<Ctl>(() => ({ play: 'drift', power: motionValue(1), field: 1, touch: { on: false, x: 0, z: 0, press: 0 }, tint: TINTS[0] }), [])
  useEffect(() => void (ctl.field = field), [ctl, field])
  return (
    <div className="stage fer">
      <style>{css}</style>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 30, near: 0.5, far: 60 }} gl={{ antialias: true, alpha: true }}>
        <Rig />
        <hemisphereLight args={['#ffffff', '#d9d4cb', 1.9]} />
        <directionalLight position={[-5, 8, 4]} intensity={1.7} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} shadow-radius={5} shadow-bias={-0.0005} />
        <Dish ctl={ctl} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            磁铁一靠近，
            <br />
            液体就竖起刺
          </h1>
          <p>油里悬浮着纳米级的磁性颗粒。磁场够强时，平整的液面不再稳定，会裂成一片六角排列的尖峰：磁场越强，刺越高、越密。把鼠标移进盘子，它就是盘底的那块磁铁。</p>
        </motion.div>
        <div className="dock">
          <Seg
            items={PLAYS}
            value={play}
            onChange={(v) => {
              ctl.play = v
              setPlay(v)
            }}
          />
          <span className="dock-sep" />
          <label className="fer-field">
            磁场
            <input type="range" min={0.4} max={1.5} step={0.01} value={field} onChange={(e) => setField(Number(e.target.value))} aria-label="磁场强度" />
          </label>
          <span className="dock-sep" />
          <Seg
            items={TINTS}
            value={tint}
            onChange={(v) => {
              ctl.tint = TINTS.find((t) => t.value === v)!
              setTint(v)
            }}
          />
        </div>
        <p className="hint">在盘子里移动 · 按住加强</p>
      </div>
    </div>
  )
}

const css = `
.fer { background: radial-gradient(110% 90% at 66% 36%, #f7f6f3 0%, #e9e8e4 54%, #d5d2cb 100%); }
.fer canvas { display: block; touch-action: none; }
.fer .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.fer .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.fer .scrim { --soft-bg: #eeece8; }
.fer-field { display: inline-flex; align-items: center; gap: 10px; padding: 0 8px; font: 500 13px/1 var(--sans); color: var(--fg-2); white-space: nowrap; }
.fer-field input { width: 104px; height: 34px; margin: 0; accent-color: #1d1c1a; cursor: pointer; }
@media (max-width: 760px) {
  .fer .hero-copy h1 { font-size: 30px; }
  .fer .hero-copy p { font-size: 14px; line-height: 1.65; margin-top: 12px; }
  .fer .dock { left: 16px; right: 16px; transform: none; }
  .fer .dock .seg { padding: 0 10px; flex: none; }
  .fer-field input { width: 72px; }
}
`
