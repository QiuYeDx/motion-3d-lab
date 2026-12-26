import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { animate, motion, useMotionValue, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { mulberry } from './orbitalModel'
import { GM, R_IN, R_OUT, TABLE, grainFrag, grainVert, moveFrag, partAt, planetFrag, planetVert, quadVert, ringTable, sampleRadii, seedFrag } from './saturnModel'

/*
 * 土星环 — every grain is a body on its own orbit, integrated on the GPU (saturnModel.ts). A moon is just one more mass:
 * the gap it opens, the scalloped edges and the streamers pulled out of the ring are all left to gravity.
 */

const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const SIDE = MOBILE ? 380 : 620
const COUNT = SIDE * SIDE
const SUN = new THREE.Vector3(-0.72, 0.36, 0.52).normalize()

type View = 'far' | 'skim' | 'back' | 'moon'
const VIEWS: { value: View; label: string }[] = [
  { value: 'far', label: '俯瞰' },
  { value: 'skim', label: MOBILE ? '贴环' : '贴着环飞' },
  { value: 'back', label: '背光' },
  { value: 'moon', label: MOBILE ? '跟卫星' : '跟着卫星' },
]
const SAY: Record<View, [string, string]> = {
  far: ['土星环', '宽得能并排摆下五个地球，厚度却只有几十米'],
  skim: ['贴着环飞', '凑近了才看出来，环是一颗颗分开的冰'],
  back: ['从背后看', '太阳在土星那一边：密的环变暗，稀薄的反而亮起来'],
  moon: ['跟着卫星', '里侧的冰跑得比它快，外侧的比它慢，中间被它扫出一条空道'],
}
type Moon = { r: number; a: number; m: number; on: number; to: number }
type Ctl = { view: View; spin: MotionValue<number>; tilt: MotionValue<number>; zoom: MotionValue<number>; moons: Moon[]; heavy: boolean; click: { x: number; y: number } | null; at: { x: number; y: number } | null }
/** mass that gives a Hill radius of `h` at r = 2 */
const massOf = (heavy: boolean) => 3 * GM * ((heavy ? 0.075 : 0.042) / 2) ** 3
const omega = (r: number) => Math.sqrt(GM / r ** 3)

function Scene({ ctl, onHover, onMoons }: { ctl: Ctl; onHover: (r: number | null) => void; onMoons: (n: number) => void }) {
  const gl = useThree((s) => s.gl)
  const moons = useRef<(THREE.Mesh | null)[]>([])
  const ghost = useRef<THREE.Mesh>(null)
  const S = useMemo(() => {
    const rnd = mulberry(11)
    const rad = sampleRadii(COUNT, rnd)
    const h = new Float32Array(COUNT * 4)
    // shuffled, so a texture neighbourhood is not a place in the ring
    for (let i = COUNT - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      const t = rad[i]
      rad[i] = rad[j]
      rad[j] = t
    }
    for (let i = 0; i < COUNT; i++) h.set([rad[i], rnd() * Math.PI * 2, rnd(), rnd()], i * 4)
    const home = new THREE.DataTexture(h, SIDE, SIDE, THREE.RGBAFormat, THREE.FloatType)
    home.needsUpdate = true
    const ring = new THREE.DataTexture(ringTable(), TABLE, 1, THREE.RGBAFormat, THREE.FloatType)
    ring.minFilter = ring.magFilter = THREE.LinearFilter
    ring.needsUpdate = true
    const u = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]))
    const off = (fragmentShader: string, uniforms: Record<string, unknown>) => new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader, uniforms: u(uniforms), depthTest: false, depthWrite: false })
    const seed = off(seedFrag, { tHome: home })
    const move = off(moveFrag, { tState: null, tHome: home, uMoon: Array.from({ length: 4 }, () => new THREE.Vector4(9, 9, 0, 1)), uDt: 0, uHeal: 0 })
    const grain = new THREE.ShaderMaterial({ vertexShader: grainVert, fragmentShader: grainFrag, uniforms: u({ tState: null, tHome: home, tRing: ring, uSun: SUN, uPx: 1, uSize: MOBILE ? 0.0068 : 0.0047, uMin: 1 }), transparent: true, depthWrite: false })
    const planet = new THREE.ShaderMaterial({ vertexShader: planetVert, fragmentShader: planetFrag, uniforms: u({ tRing: ring, uSun: SUN, uTime: 0 }) })
    const pts = new THREE.BufferGeometry()
    const id = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) {
      id[i * 3] = ((i % SIDE) + 0.5) / SIDE
      id[i * 3 + 1] = (Math.floor(i / SIDE) + 0.5) / SIDE
    }
    pts.setAttribute('position', new THREE.BufferAttribute(id, 3))
    const rt = () => new THREE.WebGLRenderTarget(SIDE, SIDE, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
    const tri = new THREE.BufferGeometry()
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
    const quad = new THREE.Mesh(tri, seed)
    quad.frustumCulled = false
    // a lumpy little moon
    const rock = new THREE.SphereGeometry(1, 56, 40)
    const p = rock.attributes.position
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const k = 1 + 0.09 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 3.7 + v.z * 2) + 0.035 * Math.sin(v.z * 7 + v.x * 5) * Math.sin(v.y * 6 + 2)
      p.setXYZ(i, v.x * k * 1.12, v.y * k * 0.86, v.z * k)
    }
    rock.computeVertexNormals()
    // stars
    const sp = new Float32Array(2600 * 3)
    const sc = new Float32Array(2600 * 3)
    for (let i = 0; i < 2600; i++) {
      const y = rnd() * 2 - 1
      const a = rnd() * Math.PI * 2
      const q = Math.sqrt(1 - y * y)
      sp.set([Math.cos(a) * q * 60, y * 60, Math.sin(a) * q * 60], i * 3)
      const b = 0.12 + 0.88 * rnd() ** 7
      sc.set(rnd() < 0.3 ? [b, b * 0.86, b * 0.7] : [b * 0.82, b * 0.9, b], i * 3)
    }
    const stars = new THREE.BufferGeometry()
    stars.setAttribute('position', new THREE.BufferAttribute(sp, 3))
    stars.setAttribute('color', new THREE.BufferAttribute(sc, 3))
    return {
      home,
      ring,
      seed,
      move,
      grain,
      planet,
      pts,
      tri,
      rock,
      stars,
      quad,
      scene: new THREE.Scene().add(quad),
      flat: new THREE.Camera(),
      a: rt(),
      b: rt(),
      started: false,
      t: 0,
      heal: 0,
      cam: { az: 0.5, el: 0.36, d: 11, at: new THREE.Vector3(), init: false },
      ray: new THREE.Raycaster(),
      v: new THREE.Vector3(),
      hover: null as number | null,
      n: -1,
    }
  }, [])
  useEffect(() => () => [S.home, S.ring, S.seed, S.move, S.grain, S.planet, S.pts, S.tri, S.rock, S.stars, S.a, S.b].forEach((d) => d.dispose()), [S])

  useFrame((st, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const was = gl.getRenderTarget()
    const pass = (m: THREE.ShaderMaterial) => {
      S.quad.material = m
      gl.setRenderTarget(S.b)
      gl.render(S.scene, S.flat)
      ;[S.a, S.b] = [S.b, S.a]
    }
    const M = S.move.uniforms
    const advance = (d: number) => {
      ctl.moons.forEach((m) => {
        m.on += Math.sign(m.to - m.on) * Math.min(Math.abs(m.to - m.on), d * 0.7)
        m.a += omega(m.r) * d
      })
      for (let i = 0; i < 4; i++) {
        const m = ctl.moons[i]
        if (m) (M.uMoon.value as THREE.Vector4[])[i].set(Math.cos(m.a) * m.r, -Math.sin(m.a) * m.r, m.m * m.on, m.r * Math.cbrt(m.m / (3 * GM)) * 0.38)
        else (M.uMoon.value as THREE.Vector4[])[i].set(9, 9, 0, 1)
      }
      M.uDt.value = d
      M.uHeal.value = S.heal
      M.tState.value = S.a.texture
      pass(S.move)
    }
    if (!S.started) {
      S.started = true
      pass(S.seed)
      if (POSTER) for (let i = 0; i < 1500; i++) advance(1 / 60)
    }
    // the ring closes up again only when every moon has gone
    const alone = !ctl.moons.some((m) => m.to > 0)
    S.heal += ((alone ? 1 : 0) - S.heal) * (1 - Math.exp(-dt * 1.5))
    if (!POSTER) {
      S.t += dt
      advance(dt / 2)
      advance(dt / 2)
    }
    for (let i = ctl.moons.length - 1; i >= 0; i--) if (ctl.moons[i].to === 0 && ctl.moons[i].on <= 0) ctl.moons.splice(i, 1)
    gl.setRenderTarget(was)
    S.grain.uniforms.tState.value = S.a.texture
    S.planet.uniforms.uTime.value = S.t

    /* ------------------------------ camera */
    const cam = st.camera as THREE.PerspectiveCamera
    const { width: w, height: h } = st.size
    const mobile = w < 760
    const c = S.cam
    const aspect = w / h
    const fit = Math.max(1, (mobile ? 0.98 : 1.5) / aspect)
    const lead = ctl.moons.find((m) => m.to > 0)
    const sunAz = Math.atan2(SUN.x, SUN.z)
    let az = 0
    let el = 0
    let d = 0
    const at = S.v.set(0, 0, 0)
    const v = POSTER ? 'far' : ctl.view
    if (v === 'far') {
      az = sunAz + 0.95 + S.t * 0.02
      el = 0.4
      d = (POSTER ? 7.6 : 8.3) * fit
    } else if (v === 'skim') {
      az = sunAz + 1.25 + S.t * 0.045
      el = 0.075
      at.set(Math.sin(az) * 1.95, 0, Math.cos(az) * 1.95)
      d = 1.15 * (mobile ? 1.5 : 1)
      az += 0.55
    } else if (v === 'back') {
      az = sunAz + Math.PI + 0.42 + Math.sin(S.t * 0.1) * 0.16
      el = -0.24
      d = 8.2 * fit
    } else if (lead) {
      at.set(Math.cos(lead.a) * lead.r, 0, -Math.sin(lead.a) * lead.r)
      az = Math.atan2(at.x, at.z) - 0.75
      el = 0.52
      d = 1.15 * (mobile ? 1.5 : 1)
    }
    az += ctl.spin.get()
    el = THREE.MathUtils.clamp(el + ctl.tilt.get(), -1.35, 1.35)
    d *= ctl.zoom.get()
    const k = c.init && !POSTER ? 1 - Math.exp(-dt * 2.6) : 1
    c.init = true
    c.az += Math.atan2(Math.sin(az - c.az), Math.cos(az - c.az)) * k
    c.el += (el - c.el) * k
    c.d *= Math.pow(d / c.d, k)
    c.at.lerp(at, v === 'moon' ? 1 - Math.exp(-dt * 7) : k)
    cam.position.set(Math.sin(c.az) * Math.cos(c.el) * c.d, Math.sin(c.el) * c.d, Math.cos(c.az) * Math.cos(c.el) * c.d).add(c.at)
    // never inside the planet on the way from one view to the next
    const pd = cam.position.length()
    if (pd < 1.5) cam.position.multiplyScalar(1.5 / pd)
    cam.lookAt(c.at)
    cam.setViewOffset(w, h, 0, POSTER ? 0 : h * (mobile ? 0.08 : 0.045), w, h)
    cam.updateMatrixWorld()
    const px = (h * st.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)))
    S.grain.uniforms.uPx.value = px
    S.grain.uniforms.uMin.value = st.viewport.dpr * 1.5

    /* ------------------------------ pointer */
    const hit = (p: { x: number; y: number }) => {
      S.ray.setFromCamera(new THREE.Vector2(p.x, p.y), cam)
      const { origin: o, direction: r } = S.ray.ray
      const t = -o.y / r.y
      if (!(t > 0)) return null
      const q = o.clone().addScaledVector(r, t)
      // the planet may be in the way
      const s = new THREE.Vector3(1, 1.1086, 1)
      const oo = o.clone().multiply(s)
      const rr = r.clone().multiply(s)
      const A = rr.dot(rr)
      const B = oo.dot(rr)
      const D = B * B - A * (oo.dot(oo) - 1)
      if (D > 0 && (-B - Math.sqrt(D)) / A > 0 && (-B - Math.sqrt(D)) / A < t) return null
      const len = Math.hypot(q.x, q.z)
      return len > R_IN && len < R_OUT ? { r: len, a: Math.atan2(-q.z, q.x) } : null
    }
    const over = ctl.at ? hit(ctl.at) : null
    const hr = over ? over.r : null
    if ((hr === null) !== (S.hover === null) || (hr && S.hover && Math.abs(hr - S.hover) > 0.002)) {
      S.hover = hr
      onHover(hr)
    }
    const g = ghost.current!
    const gm = g.material as THREE.MeshBasicMaterial
    if (hr) g.scale.setScalar(hr)
    gm.opacity += ((hr ? 0.75 : 0) - gm.opacity) * (1 - Math.exp(-dt * 10))
    g.visible = gm.opacity > 0.01
    if (ctl.click) {
      const p = hit(ctl.click)
      ctl.click = null
      if (p) {
        const live = ctl.moons.filter((m) => m.to > 0)
        if (live.length >= 3) live[0].to = 0
        if (ctl.moons.length < 4) ctl.moons.push({ r: THREE.MathUtils.clamp(p.r, 1.26, 2.33), a: p.a, m: massOf(ctl.heavy), on: 0, to: 1 })
      }
    }
    moons.current.forEach((o, i) => {
      const m = ctl.moons[i]
      o!.visible = !!m
      if (!m) return
      o!.position.set(Math.cos(m.a) * m.r, 0, -Math.sin(m.a) * m.r)
      o!.rotation.y = m.a
      o!.scale.setScalar(m.r * Math.cbrt(m.m / (3 * GM)) * 0.42 * m.on + 0.0001)
    })
    const n = ctl.moons.filter((m) => m.to > 0).length
    if (n !== S.n) {
      S.n = n
      onMoons(n)
    }
  })
  return (
    <>
      <points geometry={S.stars} frustumCulled={false}>
        <pointsMaterial vertexColors size={1.7} sizeAttenuation={false} depthWrite={false} toneMapped={false} />
      </points>
      <mesh material={S.planet} scale={[1, 0.902, 1]}>
        <sphereGeometry args={[1, 128, 96]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(m) => void (moons.current[i] = m)} geometry={S.rock} visible={false}>
          <meshStandardMaterial color="#e9e2d6" roughness={0.95} />
        </mesh>
      ))}
      <directionalLight position={SUN.clone().multiplyScalar(10)} intensity={3.4} color="#fff3df" />
      <ambientLight intensity={0.12} />
      <points geometry={S.pts} material={S.grain} frustumCulled={false} renderOrder={2} />
      <mesh ref={ghost} rotation-x={-Math.PI / 2} renderOrder={3} visible={false}>
        <ringGeometry args={[0.9975, 1.0025, 220]} />
        <meshBasicMaterial color="#8fd3ff" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  )
}

export default function SaturnRings() {
  const [view, setView] = useState<View>('far')
  const [heavy, setHeavy] = useState(true)
  const [hover, setHover] = useState<number | null>(null)
  const [count, setCount] = useState(1)
  const spin = useMotionValue(0)
  const tilt = useMotionValue(0)
  const zoom = useMotionValue(1)
  const ctl = useMemo<Ctl>(() => ({ view: 'far', spin, tilt, zoom, moons: [{ r: 2.125, a: 0.4, m: massOf(true), on: 0, to: 1 }], heavy: true, click: null, at: null }), [spin, tilt, zoom])
  const touched = useRef(false)
  const go = (v: View) => {
    if (v === 'moon' && !ctl.moons.some((m) => m.to > 0) && ctl.moons.length < 4) ctl.moons.push({ r: 2.125, a: 0, m: massOf(ctl.heavy), on: 0, to: 1 })
    ctl.view = v
    setView(v)
    animate(spin, 0, { duration: 1.2 })
    animate(tilt, 0, { duration: 1.2 })
    animate(zoom, 1, { duration: 1.2 })
  }
  useEffect(() => {
    if (POSTER) return
    const order: View[] = ['far', 'moon', 'skim', 'back']
    let i = 0
    const id = setInterval(() => {
      if (!touched.current) go(order[++i % 4])
    }, 13000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const drag = useRef<{ x: number; y: number; id: number; far: number } | null>(null)
  const nd = (e: { clientX: number; clientY: number }) => ({ x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 })
  const up = (e: React.PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    if (d.far < 6) ctl.click = nd(e)
    else animate(spin, spin.get(), { type: 'inertia', velocity: spin.getVelocity(), power: 0.35, timeConstant: 450 })
  }
  const part = hover ? partAt(hover) : null
  const [title, sub] = part ? [part.name, part.say] : SAY[view]
  const lap = hover ? (14.88 * (hover / 2.3267) ** 1.5).toFixed(1) : null
  return (
    <div
      className="stage sat"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        touched.current = true
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        ctl.at = d || (e.target as HTMLElement).closest('.dock') || e.pointerType === 'touch' ? null : nd(e)
        if (d?.id !== e.pointerId) return
        const dx = e.clientX - d.x
        const dy = e.clientY - d.y
        d.far += Math.hypot(dx, dy)
        spin.set(spin.get() - dx * 0.006)
        tilt.set(Math.max(-1.5, Math.min(1.5, tilt.get() + dy * 0.005)))
        d.x = e.clientX
        d.y = e.clientY
      }}
      onPointerUp={up}
      onPointerCancel={() => void (drag.current = null)}
      onPointerLeave={() => void (ctl.at = null)}
      onWheel={(e) => {
        touched.current = true
        zoom.set(Math.max(0.35, Math.min(1.9, zoom.get() * Math.exp(e.deltaY * 0.0012))))
      }}
    >
      <style>{css}</style>
      <Canvas flat dpr={[1, 2]} camera={{ fov: 32, near: 0.02, far: 140 }} gl={{ antialias: true, alpha: false }} onCreated={({ scene }) => void (scene.background = new THREE.Color('#04050a'))}>
        <Scene ctl={ctl} onHover={setHover} onMoons={setCount} />
      </Canvas>
      <div className="overlay">
        <div className="sat-shade" />
        <BigLabel id={part ? part.name : view} meta={lap ? `离土星中心 ${Math.round(hover! * 60268).toLocaleString('en-US')} 公里 · ${lap} 小时一圈` : `${COUNT.toLocaleString('en-US')} 颗冰粒，${count ? `${count} 颗小卫星` : '没有卫星'}`} title={title} sub={sub} />
        <div className="dock">
          <Seg
            items={VIEWS}
            value={view}
            onChange={(v) => {
              touched.current = true
              go(v)
            }}
          />
          <span className="dock-sep" />
          <button
            className="seg"
            aria-pressed={heavy}
            onClick={() => {
              ctl.heavy = !heavy
              setHeavy(!heavy)
              // the ones already there change with it
              ctl.moons.forEach((m) => (m.m = massOf(!heavy)))
            }}
          >
            <span>{heavy ? '大卫星' : '小卫星'}</span>
          </button>
          <button
            className="seg"
            disabled={!count}
            onClick={() => {
              touched.current = true
              ctl.moons.forEach((m) => (m.to = 0))
              if (view === 'moon') go('far')
            }}
          >
            <span>{MOBILE ? '收走' : '收走卫星'}</span>
          </button>
        </div>
        <motion.p className="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
          点一下环，放一颗小卫星 · 拖动旋转
        </motion.p>
      </div>
    </div>
  )
}

const css = `
.sat { background: #04050a; cursor: grab; touch-action: none; }
.sat:active { cursor: grabbing; }
.sat canvas { display: block; }
.sat-shade { position: absolute; left: 0; bottom: 0; width: min(900px, 100%); height: 460px; pointer-events: none; background: radial-gradient(farthest-side at 18% 78%, rgba(4,5,10,.86) 0%, rgba(4,5,10,.62) 45%, rgba(4,5,10,0) 100%); }
.sat .seg:disabled { opacity: .4; }
@media (max-width: 760px) { .sat .dock .seg { padding: 0 9px; font-size: 13px; } }
`
