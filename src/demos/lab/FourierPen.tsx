import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'
import { MAX, SAMPLES, SHAPES, penAt, resample, transform, type Circle, type Pt } from './fourierCore'

/*
 * 傅里叶画笔 — the circles are stacked above the paper like a glass machine, each riding on the rim of the one below it
 * in the list; from the last one a rod drops to the paper and writes. Rings are instanced quads drawn by a shader (so
 * a line stays one weight at any radius), ink is a ribbon that remembers one lap.
 */

const LAP = 9
const INK = 900
const W = 4.7
const H = 3.9
type Ctl = { circles: Circle[]; centre: Pt; n: number; to: number; u: number; fresh: number; target: Pt[]; draw: Pt[] | null; speed: number }

const lift = (i: number) => 0.16 + 1.15 * (1 - Math.exp(-i * 0.075))
/** drawing → world: y on the paper runs away from the viewer */
const K = 1.14
const wx = (p: Pt) => p[0] * K - 0.12
const wz = (p: Pt) => -p[1] * K + 0.16

const RING_VERT = /* glsl */ `
attribute vec3 aRing;  // radius, hue 0…1, alpha
varying vec2 vP; varying vec3 vR;
void main() { vP = position.xy; vR = aRing; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position.x, 0.0, position.y, 1.0); }`
const RING_FRAG = /* glsl */ `
uniform float uShadow;
varying vec2 vP; varying vec3 vR;
vec3 ramp(float t) {
  vec3 a = vec3(0.92, 0.32, 0.23), b = vec3(0.96, 0.66, 0.22), c = vec3(0.17, 0.62, 0.58), d = vec3(0.22, 0.38, 0.72);
  return t < 0.33 ? mix(a, b, t * 3.0) : t < 0.66 ? mix(b, c, t * 3.0 - 1.0) : mix(c, d, clamp(t * 3.0 - 2.0, 0.0, 1.0));
}
void main() {
  float r = length(vP), e = fwidth(r);
  if (uShadow > 0.5) {
    float w = 0.055 / max(vR.x, 0.05);
    float s = (1.0 - smoothstep(0.0, w, abs(r - 0.9))) * 0.16 + 0.05 * (1.0 - smoothstep(0.86, 0.95, r));
    gl_FragColor = vec4(0.16, 0.18, 0.30, s * vR.z);
    return;
  }
  float line = 1.0 - smoothstep(e * 0.8, e * 1.9, abs(r - 0.9));
  float fill = (1.0 - smoothstep(0.9 - e, 0.9 + e, r)) * 0.07;
  // a clock-like tick ring just inside, so that the turning can be seen
  vec3 c = ramp(vR.y);
  gl_FragColor = vec4(c, max(line * 0.95, fill) * vR.z);
}`

function useRibbon(n: number, width: number) {
  return useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage))
    const idx: number[] = []
    for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    g.setIndex(idx)
    const set = (count: number, at: (i: number, o: Pt) => number, y: number) => {
      const p = g.attributes.position as THREE.BufferAttribute
      const a = g.attributes.aA as THREE.BufferAttribute
      const cur: Pt = [0, 0]
      const nxt: Pt = [0, 0]
      let nx = 0
      let nz = 1
      let alpha = count ? at(0, cur) : 0
      for (let i = 0; i < count; i++) {
        const b = i < count - 1 ? at(i + 1, nxt) : 0
        const dx = i < count - 1 ? nxt[0] - cur[0] : 0
        const dz = i < count - 1 ? nxt[1] - cur[1] : 0
        const l = Math.hypot(dx, dz)
        if (l > 1e-5) {
          nx = -dz / l
          nz = dx / l
        }
        p.setXYZ(i * 2, cur[0] + nx * width, y, cur[1] + nz * width)
        p.setXYZ(i * 2 + 1, cur[0] - nx * width, y, cur[1] - nz * width)
        a.setX(i * 2, alpha)
        a.setX(i * 2 + 1, alpha)
        cur[0] = nxt[0]
        cur[1] = nxt[1]
        alpha = b
      }
      g.setDrawRange(0, Math.max(0, count - 1) * 6)
      p.needsUpdate = a.needsUpdate = true
    }
    return { g, set }
  }, [n, width])
}
const inkMat = (color: string) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uC: { value: new THREE.Color(color).convertLinearToSRGB() } },
    vertexShader: 'attribute float aA; varying float vA; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; varying float vA; void main() { gl_FragColor = vec4(uC, vA); }',
  })

function paper() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 850
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#fffdf7'
  g.fillRect(0, 0, 1024, 850)
  g.strokeStyle = 'rgba(80,110,160,.13)'
  g.lineWidth = 1.5
  for (let x = 32; x < 1024; x += 32) {
    g.beginPath()
    g.moveTo(x, 0)
    g.lineTo(x, 850)
    g.stroke()
  }
  for (let y = 9; y < 850; y += 32) {
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(1024, y)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function Machine({ ctl, onDrawn, onN }: { ctl: Ctl; onDrawn: (p: Pt[]) => void; onN: (n: number) => void }) {
  useScreenWarmup()
  const pen = useRef<THREE.Group>(null)
  const S = useMemo(() => {
    const quad = new THREE.PlaneGeometry(2, 2)
    const ringGeo = () => {
      const g = quad.clone()
      g.setAttribute('aRing', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage))
      return g
    }
    const mat = (shadow: number) => new THREE.ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uShadow: { value: shadow } } })
    const rings = new THREE.InstancedMesh(ringGeo(), mat(0), MAX)
    const shade = new THREE.InstancedMesh(ringGeo(), mat(1), MAX)
    const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#33415f', roughness: 0.45, metalness: 0.2 }), MAX)
    for (const m of [rings, shade, rods]) m.frustumCulled = false
    rings.renderOrder = 4
    shade.renderOrder = 2
    rods.castShadow = true
    return { rings, shade, rods, map: paper(), ink: inkMat('#22304f'), ghost: inkMat('#ef6a4c'), m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), o: [0, 0] as Pt, last: 0, trail: [] as { u: number; x: number; z: number }[] }
  }, [])
  const ink = useRibbon(INK, 0.019)
  const ghost = useRibbon(SAMPLES + 1, 0.007)
  useEffect(
    () => () => {
      for (const m of [S.rings, S.shade, S.rods]) {
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
        m.dispose()
      }
      ;[S.map, S.ink, S.ghost, ink.g, ghost.g].forEach((d) => d.dispose())
    },
    [S, ink, ghost],
  )

  useFrame((_, raw) => {
    const dt = POSTER ? 0 : Math.min(raw, 1 / 30)
    const drawing = ctl.draw !== null
    ctl.n += (ctl.to - ctl.n) * (1 - Math.exp(-dt * 3.2))
    if (Math.abs(ctl.to - ctl.n) < 0.01) ctl.n = ctl.to
    const shown = Math.round(ctl.n)
    if (shown !== S.last) {
      S.last = shown
      onN(shown)
    }
    const before = ctl.u
    ctl.fresh = Math.min(1, ctl.fresh + dt / 0.9)
    if (!drawing) ctl.u += (dt / LAP) * ctl.speed

    // circles, rods and their shadows on the paper
    let x = ctl.centre[0]
    let y = ctl.centre[1]
    const m = Math.min(ctl.circles.length, Math.ceil(ctl.n))
    const ringA = S.rings.geometry.attributes.aRing as THREE.InstancedBufferAttribute
    const shadeA = S.shade.geometry.attributes.aRing as THREE.InstancedBufferAttribute
    const vis = drawing ? 0 : ctl.fresh
    for (let i = 0; i < m; i++) {
      const c = ctl.circles[i]
      const k = Math.min(1, ctl.n - i) * vis
      const h = lift(i)
      const w = 2 * Math.PI * c.f * ctl.u + c.a
      const r = c.r * k
      S.o[0] = x
      S.o[1] = y
      const cx = wx(S.o)
      const cz = wz(S.o)
      S.q.identity()
      S.rings.setMatrixAt(i, S.m.compose(S.p.set(cx, h, cz), S.q, S.s.set((r * K) / 0.9, 1, (r * K) / 0.9)))
      S.shade.setMatrixAt(i, S.m.compose(S.p.set(cx + 0.1 + h * 0.18, 0.012, cz + 0.05 + h * 0.1), S.q, S.s.set((r * K) / 0.9, 1, (r * K) / 0.9)))
      const fade = Math.min(1, r * 40)
      ringA.setXYZ(i, r, Math.min(1, i / 26), fade * (i < 8 ? 1 : 0.8))
      shadeA.setXYZ(i, r, 0, fade * Math.max(0.1, 1 - i * 0.07))
      x += Math.cos(w) * r
      y += Math.sin(w) * r
      S.o[0] = x
      S.o[1] = y
      S.a.set(cx, h, cz)
      S.b.set(wx(S.o), lift(i + 1), wz(S.o))
      S.d.subVectors(S.b, S.a)
      const l = S.d.length()
      const th = 0.021 * Math.max(0.28, Math.pow(0.93, i))
      S.q.setFromUnitVectors(S.up, S.d.normalize())
      S.rods.setMatrixAt(i, S.m.compose(S.a, S.q, S.s.set(th, l, th)))
    }
    for (const o of [S.rings, S.shade, S.rods]) {
      o.count = m
      o.instanceMatrix.needsUpdate = true
    }
    ringA.needsUpdate = shadeA.needsUpdate = true
    S.o[0] = x
    S.o[1] = y
    const px = wx(S.o)
    const pz = wz(S.o)
    const top = lift(m)
    pen.current!.visible = !drawing
    pen.current!.position.set(px, 0, pz)
    pen.current!.children[0].scale.y = top - 0.2
    pen.current!.children[2].position.y = top

    // ink: recompute the lap just written at a fine step, so fast frames leave no corners
    if (POSTER && !S.trail.length)
      for (let i = 0; i < INK; i++) {
        const u = ctl.u - 1 + i / (INK - 1)
        penAt(ctl.circles, ctl.centre, ctl.n, u, S.o)
        S.trail.push({ u, x: wx(S.o), z: wz(S.o) })
      }
    if (drawing) S.trail.length = 0
    else {
      const step = 1 / (INK - 30)
      const from = S.trail.length ? S.trail[S.trail.length - 1].u : before
      for (let u = from + step; u <= ctl.u; u += step) {
        penAt(ctl.circles, ctl.centre, ctl.n, u, S.o)
        S.trail.push({ u, x: wx(S.o), z: wz(S.o) })
      }
      while (S.trail.length > INK - 1) S.trail.shift()
    }
    const T = S.trail
    if (drawing) {
      const D = ctl.draw!
      ink.set(Math.min(INK, D.length), (i, o) => ((o[0] = wx(D[i])), (o[1] = wz(D[i])), 1), 0.02)
    } else ink.set(T.length, (i, o) => ((o[0] = T[i].x), (o[1] = T[i].z), Math.min(1, Math.max(0, (T[i].u - ctl.u + 1) * 5))), 0.02)
    const G = ctl.target
    ghost.set(drawing || !G.length ? 0 : SAMPLES + 1, (i, o) => ((o[0] = wx(G[i % SAMPLES])), (o[1] = wz(G[i % SAMPLES])), 0.42 * ctl.fresh * (i % 8 < 5 ? 1 : 0)), 0.016)
  })

  const at = (e: ThreeEvent<PointerEvent>): Pt => [Math.max(-W / 2 + 0.1, Math.min(W / 2 - 0.1, e.point.x)) / K + 0.12 / K, -(Math.max(-H / 2 + 0.1, Math.min(H / 2 - 0.1, e.point.z)) - 0.16) / K]
  const local = useRef<THREE.Group>(null)
  const toLocal = (e: ThreeEvent<PointerEvent>) => {
    local.current!.worldToLocal(e.point)
    return at(e)
  }
  return (
    <group ref={local}>
      <mesh position={[0, -0.035, 0]} receiveShadow castShadow>
        <boxGeometry args={[W + 0.5, 0.07, H + 0.5]} />
        <meshStandardMaterial color="#4a608c" roughness={0.6} />
      </mesh>
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={0.006}
        receiveShadow
        onPointerDown={(e) => {
          e.stopPropagation()
          ctl.draw = [toLocal(e)]
          ;(e.target as Element).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const d = ctl.draw
          if (!d) return
          const p = toLocal(e)
          const l = d[d.length - 1]
          if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.02 && d.length < INK) d.push(p)
        }}
        onPointerUp={() => {
          const d = ctl.draw
          ctl.draw = null
          if (d && d.length > 12) onDrawn(d)
        }}
        onPointerCancel={() => (ctl.draw = null)}
      >
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial map={S.map} roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.075} receiveShadow>
        <circleGeometry args={[18, 48]} />
        <shadowMaterial transparent opacity={0.2} color="#2a3760" />
      </mesh>
      <mesh geometry={ghost.g} material={S.ghost} frustumCulled={false} renderOrder={1} />
      <mesh geometry={ink.g} material={S.ink} frustumCulled={false} renderOrder={3} />
      <primitive object={S.shade} />
      <primitive object={S.rods} />
      <primitive object={S.rings} />
      <group ref={pen}>
        <group position-y={0.2}>
          <mesh position-y={0.5} castShadow>
            <cylinderGeometry args={[0.012, 0.012, 1, 8]} />
            <meshStandardMaterial color="#33415f" roughness={0.4} />
          </mesh>
        </group>
        <mesh position-y={0.11} rotation-x={Math.PI} castShadow>
          <coneGeometry args={[0.042, 0.2, 18]} />
          <meshStandardMaterial color="#ef6a4c" roughness={0.4} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.035, 16, 12]} />
          <meshStandardMaterial color="#ef6a4c" roughness={0.4} />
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
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 2)
    p.current.x += ((POSTER || mobile ? 0 : pointer.x) - p.current.x) * k
    p.current.y += ((POSTER || mobile ? 0 : pointer.y) - p.current.y) * k
    const d = (POSTER ? 9.4 : 12.4) * Math.max(1, (mobile ? 0.94 : 1.4) / (size.width / size.height))
    const el = 0.92 + p.current.y * 0.05
    const az = 0.26 + p.current.x * 0.06
    cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
    cam.lookAt(0, 0.3, 0)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.19 * size.width, (POSTER ? 0 : mobile ? 0.16 : 0.03) * size.height, size.width, size.height)
  }, -1)
  return null
}

const RAMP = [1, 2, 4, 9, 20, 60]

export default function FourierPen() {
  const [shape, setShape] = useState('cat')
  const [n, setN] = useState(1)
  const [want, setWant] = useState(1)
  const auto = useRef(true)
  const ctl = useMemo<Ctl>(() => ({ circles: [], centre: [0, 0], n: POSTER ? 24 : 1, to: POSTER ? 24 : 1, u: POSTER ? 0.62 : 0, fresh: POSTER ? 1 : 0, target: [], draw: null, speed: 1 }), [])
  const load = (pts: Pt[], id: string) => {
    const p = resample(pts, SAMPLES)
    const t = transform(p)
    ctl.target = p
    ctl.circles = t.circles
    ctl.centre = t.centre
    ctl.u = 0
    ctl.fresh = 0
    setShape(id)
    if (auto.current) {
      ctl.n = ctl.to = 1
      setWant(1)
    }
  }
  const ready = useRef(false)
  if (!ready.current) {
    ready.current = true
    const p = resample(SHAPES[0].pts, SAMPLES)
    const t = transform(p)
    Object.assign(ctl, { target: p, circles: t.circles, centre: t.centre })
  }
  // learns by itself: a few more circles every half lap
  useEffect(() => {
    if (POSTER) return
    let i = 0
    const id = setInterval(() => {
      if (!auto.current || ctl.draw) return
      i = RAMP.findIndex((x) => x > ctl.to)
      if (i < 0) return
      ctl.to = RAMP[i]
      setWant(RAMP[i])
    }, 3200)
    return () => clearInterval(id)
  }, [ctl])
  const words = n <= 1 ? '一个圆只会画圈' : n <= 4 ? '有点意思了，还认不出来' : n <= 12 ? '轮廓出来了' : n <= 30 ? '像了，尖角还是圆的' : '连尖角都画到了'
  return (
    <div className="stage fou">
      <style>{css}</style>
      <Canvas flat shadows="percentage" dpr={[1, 2]} camera={{ fov: 30, near: 0.5, far: 60 }} gl={{ antialias: true, alpha: true }}>
        <Rig />
        <hemisphereLight args={['#ffffff', '#c3cfe6', 1.7]} />
        <directionalLight position={[-4, 9, -2.5]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0005} shadow-radius={4} />
        <Machine
          ctl={ctl}
          onN={setN}
          onDrawn={(p) => {
            auto.current = true
            load(p, 'mine')
          }}
        />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            只会转圈，
            <br />
            也能画出一只猫
          </h1>
          <p className="fou-text">每个圆都匀速地转，快慢和大小各不相同，一个骑在另一个边上。圆越多，最后那支笔就越接近你想要的形状。在纸上画一笔，让它学。</p>
          <div className="fou-count">
            <b>{n}</b>
            <span>个圆</span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.em key={words} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                {words}
              </motion.em>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="dock">
          {SHAPES.map((s) => (
            <button
              key={s.id}
              className="seg"
              aria-pressed={shape === s.id}
              onClick={() => {
                auto.current = true
                load(s.pts, s.id)
              }}
            >
              {shape === s.id && <motion.span layoutId="fou-shape" className="seg-bg" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
              <span>{s.label}</span>
            </button>
          ))}
          {shape === 'mine' && <span className="fou-mine">你画的</span>}
          <span className="dock-sep" />
          <label className="fou-range">
            圆
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={Math.log(want) / Math.log(MAX)}
              aria-label="圆的数量"
              onChange={(e) => {
                auto.current = false
                const v = Math.max(1, Math.round(Math.pow(MAX, Number(e.target.value))))
                ctl.to = v
                setWant(v)
              }}
            />
          </label>
        </div>
        <p className="hint">在纸上按住画一笔</p>
      </div>
    </div>
  )
}

const css = `
.fou { background: radial-gradient(100% 90% at 66% 42%, #edf1f8 0%, #d9e1ee 54%, #bfcbe0 100%); touch-action: none; }
.fou canvas { display: block; cursor: crosshair; }
.fou .hero-copy { width: min(390px, calc(100% - 48px)); pointer-events: none; }
.fou .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.fou .scrim { --soft-bg: #e2e8f2; }
.fou-count { display: flex; align-items: baseline; gap: 8px; margin-top: 20px; white-space: nowrap; }
.fou-count b { min-width: 52px; font: 600 44px/1 var(--display); font-variant-numeric: tabular-nums; color: #ef6a4c; }
.fou-count span { font-size: 14px; color: var(--fg-2); }
.fou-count em { margin-left: 10px; font: 500 14px/1 var(--sans); color: #33415f; }
.fou-mine { padding: 0 10px; font: 500 13px/34px var(--sans); color: #ef6a4c; }
.fou-range { display: inline-flex; align-items: center; gap: 10px; padding: 0 10px; font: 500 13px/1 var(--sans); color: var(--fg-2); }
.fou-range input { width: 150px; height: 34px; margin: 0; accent-color: #ef6a4c; cursor: pointer; }
@media (max-width: 760px) {
  .fou .hero-copy h1 { font-size: 28px; }
  .fou .hero-copy h1 br, .fou-text { display: none; }
  .fou-count { margin-top: 8px; }
  .fou-count b { font-size: 32px; min-width: 38px; }
  .fou-range input { width: 100px; }
}
`
