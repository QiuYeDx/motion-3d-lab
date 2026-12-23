import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { slimeAgentFrag, slimeDepositFrag, slimeDepositVert, slimeFlakeFrag, slimeFlakeVert, slimeLightFrag, slimeScentFrag, slimeScentVert, slimeShowFrag, slimeSpreadFrag, slimeVert } from './slimeShaders'

/*
 * 黏菌网络 — agents live in a float texture (x, y, heading) and are moved by a fragment shader; a points pass then drops
 * their trail into the field, which is blurred and faded. No agent knows about the network: it is what is left when
 * roads nobody uses evaporate. The first layout repeats the 2010 experiment that grew the Tokyo rail map.
 */

const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const SIDE = MOBILE ? 300 : 500
const MAX = 64

type Flake = { x: number; y: number; seed: number; on: number; to: number; extra: boolean }
type Layout = 'tokyo' | 'ring' | 'scatter'
const LAYOUTS: { value: Layout; label: string }[] = [
  { value: 'tokyo', label: '东京圈' },
  { value: 'ring', label: '圆环' },
  { value: 'scatter', label: '散落' },
]
const NOTE: Record<Layout, string> = {
  tokyo: '燕麦按东京周边 36 座城市的位置摆好。2010 年，真正的黏菌这样长出过一张和铁路网很像的图',
  ring: '十二片围一圈，正中再放一片：看它选环线、辐条，还是都要一点',
  scatter: '随便撒了一把，每次都不一样',
}
type Mesh = 'fine' | 'mid' | 'wide'
const MESHES: { value: Mesh; label: string; reach: number }[] = [
  { value: 'fine', label: '细密', reach: 8 },
  { value: 'mid', label: '适中', reach: 13 },
  { value: 'wide', label: '疏阔', reach: 21 },
]

// longitude, latitude, label
const KANTO: [number, number, string?][] = [
  [139.76, 35.68, '东京'], [139.62, 35.46, '横滨'], [140.12, 35.61, '千叶'], [139.62, 35.91, '大宫'], [139.34, 35.66, '八王子'], [139.44, 35.54], [139.36, 35.44], [139.16, 35.26, '小田原'], [139.35, 35.33], [139.49, 35.34], [139.67, 35.28, '横须贺'], [139.49, 35.91], [139.39, 36.15, '熊谷'], [139.01, 36.32, '高崎'], [139.06, 36.39], [139.88, 36.56, '宇都宫'], [139.8, 36.31], [139.7, 36.19], [140.08, 36.08], [140.47, 36.37, '水户'], [140.2, 36.08], [139.97, 35.86], [140.32, 35.78, '成田'], [140.83, 35.73, '铫子'], [140.37, 35.56], [140.29, 35.43], [139.93, 35.38], [140.25, 35.15], [139.87, 35.0, '馆山'], [139.28, 35.79], [138.94, 35.61], [138.57, 35.66, '甲府'], [138.93, 35.31], [139.07, 35.1], [140.65, 36.6, '日立'], [139.55, 35.7],
]

/** layout box → screen uv: right of the copy on a desktop, above it on a phone */
function place(x: number, y: number): [number, number] {
  const a = window.innerWidth / window.innerHeight
  const s = POSTER ? 0.42 : MOBILE ? 0.45 * Math.min(1, a / 0.6) : 0.395
  const cx = POSTER ? 0.5 : MOBILE ? 0.5 : 0.655
  const cy = POSTER ? 0.5 : MOBILE ? 0.63 : 0.535
  if (MOBILE) return [cx - 0.02 + x * 0.4, cy + y * 0.43 * a]
  return [cx + (x * s) / a, cy + y * s]
}
type City = { u: number; v: number; name: string }
function flakesFor(l: Layout): { flakes: Flake[]; cities: City[] } {
  const f = (x: number, y: number): Flake => {
    const [u, v] = place(x, y)
    return { x: u, y: v, seed: Math.random(), on: 0, to: 1, extra: false }
  }
  if (l === 'tokyo') {
    const pts = KANTO.map(([lon, lat, name]) => ({ x: ((lon - 139.7) / 1.02) * 0.9, y: (lat - 35.82) / 0.86, name }))
    return { flakes: pts.map((p) => f(p.x, p.y)), cities: pts.flatMap((p) => (p.name ? [{ u: place(p.x, p.y)[0], v: place(p.x, p.y)[1], name: p.name }] : [])) }
  }
  if (l === 'ring') return { flakes: [f(0, 0), ...Array.from({ length: 12 }, (_, i) => f(Math.cos((i / 12) * Math.PI * 2) * 0.92, Math.sin((i / 12) * Math.PI * 2) * 0.92))], cities: [] }
  const out: Flake[] = []
  for (let t = 0; t < 900 && out.length < 20; t++) {
    const x = (Math.random() * 2 - 1) * (MOBILE ? 0.95 : 1.1)
    const y = Math.random() * 2 - 1
    const c = f(x, y)
    if (out.every((o) => Math.hypot((o.x - c.x) * (window.innerWidth / window.innerHeight), o.y - c.y) > 0.13)) out.push(c)
  }
  return { flakes: out, cities: [] }
}

type Ctl = { flakes: Flake[]; reset: number; reach: number; tool: 'food' | 'light'; stroke: { on: boolean; x0: number; y0: number; x1: number; y1: number }; drop: (u: number, v: number, extra: boolean) => void }

function Sim({ ctl }: { ctl: Ctl }) {
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const S = useMemo(() => {
    const k = MOBILE ? 1 : Math.min(0.72, 1040 / window.innerWidth)
    const W = Math.round(window.innerWidth * k)
    const H = Math.round(window.innerHeight * k)
    const rt = (w: number, h: number, type: THREE.TextureDataType, filter: THREE.MagnificationTextureFilter) =>
      new THREE.WebGLRenderTarget(w, h, { type, minFilter: filter as THREE.MinificationTextureFilter, magFilter: filter, depthBuffer: false, generateMipmaps: false })
    const agents = [0, 1].map(() => rt(SIDE, SIDE, THREE.FloatType, THREE.NearestFilter))
    const trail = [0, 1].map(() => rt(W, H, THREE.HalfFloatType, THREE.LinearFilter))
    const light = [0, 1].map(() => rt(W >> 1, H >> 1, THREE.HalfFloatType, THREE.LinearFilter))
    const field = new THREE.Vector2(W, H)
    const food = new THREE.DataTexture(new Float32Array(MAX * 4), MAX, 1, THREE.RGBAFormat, THREE.FloatType)
    const u = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([n, value]) => [n, { value }]))
    const mk = (vertexShader: string, fragmentShader: string, uniforms: Record<string, unknown>, extra: THREE.ShaderMaterialParameters = {}) =>
      new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u(uniforms), depthTest: false, depthWrite: false, toneMapped: false, ...extra })
    const sum: THREE.ShaderMaterialParameters = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }
    const M = {
      agent: mk(slimeVert, slimeAgentFrag, { tAgents: null, tTrail: null, tLight: null, tFood: food, uField: field, uTick: 0, uReach: 13, uCount: 1, uReset: 0, uArea: new THREE.Vector4() }),
      deposit: mk(slimeDepositVert, slimeDepositFrag, { tAgents: null, uField: field, uAmount: 1 }, sum),
      scent: mk(slimeScentVert, slimeScentFrag, { uField: field }, sum),
      spread: mk(slimeVert, slimeSpreadFrag, { tTrail: null, tLight: null, uField: field }),
      light: mk(slimeVert, slimeLightFrag, { tLight: null, uStroke: new THREE.Vector4(), uOn: 0, uRad: MOBILE ? 34 : 46, uFade: 1, uField: field }),
      show: mk(slimeVert, slimeShowFrag, { tTrail: null, tLight: null, uField: field, uTime: 0, uPx: 1 }),
      flake: mk(slimeFlakeVert, slimeFlakeFrag, { uSize: 20 }, { transparent: true }),
    }
    const tri = new THREE.BufferGeometry()
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
    const pts = new THREE.BufferGeometry()
    const ids = new Float32Array(SIDE * SIDE * 3)
    for (let i = 0; i < SIDE * SIDE; i++) {
      ids[i * 3] = ((i % SIDE) + 0.5) / SIDE
      ids[i * 3 + 1] = (Math.floor(i / SIDE) + 0.5) / SIDE
    }
    pts.setAttribute('position', new THREE.BufferAttribute(ids, 3))
    const fg = new THREE.BufferGeometry()
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage))
    fg.setAttribute('aOn', new THREE.BufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage))
    fg.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage))
    const one = (o: THREE.Mesh | THREE.Points) => {
      o.frustumCulled = false
      const s = new THREE.Scene()
      s.add(o)
      return s
    }
    const quad = new THREE.Mesh(tri, M.show)
    return { W, H, agents, trail, light, food, M, tri, pts, fg, quad, sQuad: one(quad), sDep: one(new THREE.Points(pts, M.deposit)), sScent: one(new THREE.Points(fg, M.scent)), sFlake: one(new THREE.Points(fg, M.flake)), cam: new THREE.Camera(), reset: -1, tick: 0, ready: false, idle: 0 }
  }, [])

  useEffect(() => {
    let dead = false
    const all = new THREE.Scene()
    const q = (m: THREE.Material) => all.add(new THREE.Mesh(S.tri, m))
    q(S.M.show)
    all.add(new THREE.Points(S.fg, S.M.flake))
    const off = new THREE.Scene()
    for (const m of [S.M.agent, S.M.spread, S.M.light]) off.add(new THREE.Mesh(S.tri, m))
    off.add(new THREE.Points(S.pts, S.M.deposit), new THREE.Points(S.fg, S.M.scent))
    const prev = gl.getRenderTarget()
    const jobs = [gl.compileAsync(all, S.cam)]
    gl.setRenderTarget(S.trail[0])
    jobs.push(gl.compileAsync(off, S.cam))
    gl.setRenderTarget(prev)
    Promise.all(jobs)
      .catch(() => {})
      .then(() => {
        if (!dead) S.ready = true
      })
    return () => {
      dead = true
    }
  }, [gl, S])
  useEffect(
    () => () => {
      ;[...S.agents, ...S.trail, ...S.light, S.food, S.tri, S.pts, S.fg, ...Object.values(S.M)].forEach((d) => d.dispose())
    },
    [S],
  )

  useFrame((_, raw) => {
    if (!S.ready) return
    const dt = Math.min(raw, 1 / 20)
    const { M } = S
    const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => {
      S.quad.material = m
      gl.setRenderTarget(to)
      gl.render(S.sQuad, S.cam)
    }
    // flakes: grow in, dissolve, and tell the shaders where they are
    const F = ctl.flakes
    for (const f of F) f.on += Math.sign(f.to - f.on) * Math.min(Math.abs(f.to - f.on), dt * 2.6)
    for (let i = F.length - 1; i >= 0; i--) if (F[i].to === 0 && F[i].on <= 0) F.splice(i, 1)
    const live = F.filter((f) => f.to > 0)
    const d = S.food.image.data as unknown as Float32Array
    live.forEach((f, i) => {
      d[i * 4] = f.x
      d[i * 4 + 1] = f.y
    })
    S.food.needsUpdate = true
    const { position, aOn, aSeed } = S.fg.attributes
    for (let i = 0; i < MAX; i++) {
      const f = F[i]
      ;(aOn as THREE.BufferAttribute).setX(i, f ? f.on : 0)
      if (!f) continue
      ;(position as THREE.BufferAttribute).setXYZ(i, f.x, f.y, 0)
      ;(aSeed as THREE.BufferAttribute).setX(i, f.seed)
    }
    for (const a of [position, aOn, aSeed]) a.needsUpdate = true

    const auto = gl.autoClear
    gl.autoClear = false
    // light brush
    const L = ctl.stroke
    M.light.uniforms.tLight.value = S.light[0].texture
    M.light.uniforms.uOn.value = L.on ? 1 : 0
    M.light.uniforms.uFade.value = Math.exp(-dt / 7)
    M.light.uniforms.uStroke.value.set(L.x0 * S.W, L.y0 * S.H, L.x1 * S.W, L.y1 * S.H)
    L.x0 = L.x1
    L.y0 = L.y1
    pass(M.light, S.light[1])
    S.light.reverse()

    const fresh = S.reset !== ctl.reset
    S.reset = ctl.reset
    const steps = fresh && POSTER ? 900 : fresh ? 1 : 3
    for (let s = 0; s < steps; s++) {
      S.tick++
      const A = M.agent.uniforms
      A.tAgents.value = S.agents[0].texture
      A.tTrail.value = S.trail[0].texture
      A.tLight.value = S.light[0].texture
      A.uTick.value = S.tick
      A.uReach.value = ctl.reach * (S.H / 640)
      const [ax, ay] = place(0, 0)
      const [bx, by] = place(1.06, 1.06)
      A.uArea.value.set(ax * S.W, ay * S.H, (bx - ax) * S.W, (by - ay) * S.H)
      A.uCount.value = Math.max(1, live.length)
      A.uReset.value = fresh && s === 0 ? 1 : 0
      pass(M.agent, S.agents[1])
      S.agents.reverse()
      gl.setRenderTarget(S.trail[0])
      if (fresh && s === 0) gl.clear(true, false, false)
      M.deposit.uniforms.tAgents.value = S.agents[0].texture
      M.deposit.uniforms.uAmount.value = MOBILE ? 1.5 : 1
      gl.render(S.sDep, S.cam)
      gl.render(S.sScent, S.cam)
      M.spread.uniforms.tTrail.value = S.trail[0].texture
      M.spread.uniforms.tLight.value = S.light[0].texture
      pass(M.spread, S.trail[1])
      S.trail.reverse()
    }
    M.show.uniforms.tTrail.value = S.trail[0].texture
    M.show.uniforms.tLight.value = S.light[0].texture
    M.show.uniforms.uTime.value += dt
    M.flake.uniforms.uSize.value = (MOBILE ? 18 : 24) * dpr * Math.max(0.8, Math.min(1.2, size.height / 900))
    pass(M.show, null)
    gl.render(S.sFlake, S.cam)
    gl.autoClear = auto

    // left alone, the dish gets a new flake now and then, and an old one is used up
    S.idle += dt
    if (S.idle > 8 && !POSTER) {
      S.idle = 0
      const [u, v] = place((Math.random() * 2 - 1) * 1.05, Math.random() * 2 - 1)
      if (F.every((f) => Math.hypot(f.x - u, f.y - v) > 0.07)) ctl.drop(u, v, true)
    }
  }, 1)
  return null
}

export default function SlimeMould() {
  const [layout, setLayout] = useState<Layout>('tokyo')
  const [mesh, setMesh] = useState<Mesh>('mid')
  const [tool, setTool] = useState<'food' | 'light'>('food')
  const [cities, setCities] = useState<City[]>([])
  const ctl = useMemo<Ctl>(() => {
    const c: Ctl = {
      flakes: [],
      reset: 0,
      reach: 13,
      tool: 'food',
      stroke: { on: false, x0: 0, y0: 0, x1: 0, y1: 0 },
      drop: (u, v, extra) => {
        // keep room: the oldest added flake is eaten up first
        const mine = c.flakes.filter((f) => f.extra && f.to > 0)
        if (mine.length > 7) mine[0].to = 0
        if (c.flakes.length < MAX) c.flakes.push({ x: u, y: v, seed: Math.random(), on: 0, to: 1, extra })
      },
    }
    return c
  }, [])
  const start = (l: Layout) => {
    const f = flakesFor(l)
    ctl.flakes = f.flakes
    ctl.reset++
    setCities(f.cities)
    setLayout(l)
  }
  useEffect(() => {
    start('tokyo')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const uv = (e: React.PointerEvent): [number, number] => [e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight]
  const down = useRef<{ id: number; x: number; y: number } | null>(null)

  return (
    <div
      className={`stage sli sli-${tool}`}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        down.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
        const [u, v] = uv(e)
        if (tool === 'light') ctl.stroke = { on: true, x0: u, y0: v, x1: u, y1: v }
        else ctl.drop(u, v, true)
      }}
      onPointerMove={(e) => {
        const d = down.current
        if (d?.id !== e.pointerId) return
        const [u, v] = uv(e)
        if (tool === 'light') {
          ctl.stroke.x1 = u
          ctl.stroke.y1 = v
        } else if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 70) {
          // dragging sprinkles a row of flakes
          d.x = e.clientX
          d.y = e.clientY
          ctl.drop(u, v, true)
        }
      }}
      onPointerUp={() => {
        down.current = null
        ctl.stroke.on = false
      }}
      onPointerCancel={() => {
        down.current = null
        ctl.stroke.on = false
      }}
    >
      <style>{css}</style>
      <Canvas linear flat dpr={[1, 2]} gl={{ antialias: false, alpha: false }}>
        <Sim ctl={ctl} />
      </Canvas>
      <div className="overlay">
        {!POSTER && (
          <AnimatePresence>
            {layout === 'tokyo' &&
              cities.map((c, i) => (
                <motion.span key={c.name} className="sli-city" style={{ left: `${c.u * 100}%`, top: `${(1 - c.v) * 100}%` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.6 + i * 0.04, duration: 0.5 }}>
                  {c.name}
                </motion.span>
              ))}
          </AnimatePresence>
        )}
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            没有大脑，
            <br />
            也能修好路网
          </h1>
          <p className="sli-text">{(SIDE * SIDE).toLocaleString()} 个颗粒各走各的，只会做一件事：闻到哪边味道浓，就往哪边拐一点。走的人多的路越来越粗，没人走的自己消失。</p>
          <div className="sli-note">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={layout} initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
                {NOTE[layout]}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="dock">
          <Seg items={LAYOUTS} value={layout} onChange={start} />
          <span className="dock-sep" />
          <Seg
            items={[
              { value: 'food' as const, label: '放燕麦' },
              { value: 'light' as const, label: '照光' },
            ]}
            value={tool}
            onChange={setTool}
          />
          <span className="dock-sep sli-wide" />
          <span className="sli-wide">
            <Seg
              items={MESHES}
              value={mesh}
              onChange={(m) => {
                ctl.reach = MESHES.find((x) => x.value === m)!.reach
                setMesh(m)
              }}
            />
          </span>
        </div>
        <p className="hint">{tool === 'food' ? '点一下放一片燕麦' : '按住拖动，光会把它赶开'}</p>
      </div>
    </div>
  )
}

const css = `
.sli { background: #14140c; touch-action: none; }
.sli-food { cursor: copy; }
.sli-light { cursor: crosshair; }
.sli canvas { display: block; }
.sli .hero-copy { width: min(390px, calc(100% - 48px)); pointer-events: none; }
.sli .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.sli .scrim { --soft-bg: #14150e; }
.sli-note { min-height: 64px; }
.sli-note p { margin-top: 18px; font-size: 13.5px; line-height: 1.6; color: #f0d07a; }
.sli-city { position: absolute; transform: translate(12px, -50%); padding: 3px 6px; border-radius: 5px; font: 500 12px/1 var(--sans); color: #fdf6df; background: rgba(16, 16, 9, .62); pointer-events: none !important; white-space: nowrap; }
.sli .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: rgba(16,16,9,.7); }
.sli-wide { display: inline-flex; }
@media (max-width: 760px) {
  .sli .hero-copy h1 { font-size: 28px; }
  .sli .hero-copy h1 br, .sli-text { display: none; }
  .sli-note p { margin-top: 10px; font-size: 13px; }
  .sli-wide { display: none !important; }
  .sli-city { font-size: 11px; transform: translate(9px, -50%); }
  .sli .dock .seg { padding: 0 11px; flex: none; }
}
`
