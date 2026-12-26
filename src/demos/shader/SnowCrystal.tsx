import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { useLook } from '../../lib/look'
import { flakeFrag, flakeVert, snowFreezeFrag, snowKeepFrag, snowSeedFrag, snowShowFrag, snowSpreadFrag, snowVert } from './snowShaders'

/*
 * 雪花 — a snow crystal grown on the GPU, cell by cell (snowShaders.ts has the rules). Nothing in it knows about branches
 * or patterns, and the six arms never talk to each other: they match because they meet the same weather at the same
 * moment. The pad sets that weather while the crystal grows, so a change of mind stays in the ice as a ring.
 */

const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const N = MOBILE ? 400 : 500
const STEPS = MOBILE ? 9 : 14
const SLOTS = 6
const FLAKES = MOBILE ? 70 : 130

type Rule = { beta: number; alpha: number; theta: number; kappa: number; mu: number; gamma: number }
/** from solid plates to feathers */
const RULES: Rule[] = [
  { beta: 2.5, alpha: 0.3, theta: 0.012, kappa: 0.05, mu: 0.02, gamma: 0.00005 },
  { beta: 1.9, alpha: 0.004, theta: 0.001, kappa: 0.05, mu: 0.015, gamma: 0.0001 },
  { beta: 1.45, alpha: 0.25, theta: 0.025, kappa: 0.005, mu: 0.06, gamma: 0.00005 },
  { beta: 1.3, alpha: 0.08, theta: 0.025, kappa: 0.003, mu: 0.07, gamma: 0.00005 },
  { beta: 1.06, alpha: 0.35, theta: 0.112, kappa: 0.005, mu: 0.14, gamma: 0.0006 },
]
const RHO = 0.5

const NAMES = ['六角板片', '带脊的瓣', '扇形枝', '星形枝', '羽毛枝']
/** how branchy the air makes a crystal: most at −15 °C, and more the damper it is */
export const wildness = (x: number, y: number) => {
  const t = -8 - x * 14
  return Math.min(1, Math.max(0, (0.12 + 0.95 * y) * Math.exp(-(((t + 15) / 5.2) ** 2))))
}
function ruleAt(x: number, y: number, out: Rule) {
  const w = wildness(x, y) * (RULES.length - 1)
  const i = Math.min(RULES.length - 2, Math.floor(w))
  const f = w - i
  for (const k of Object.keys(out) as (keyof Rule)[]) out[k] = RULES[i][k] + (RULES[i + 1][k] - RULES[i][k]) * f
  return out
}

type Ctl = { x: MotionValue<number>; y: MotionValue<number>; held: number; again: boolean }

function Crystal({ ctl, look, onSize, onDone }: { ctl: Ctl; look: { x: MotionValue<number>; y: MotionValue<number> }; onSize: (mm: number) => void; onDone: () => void }) {
  const gl = useThree((s) => s.gl)
  const S = useMemo(() => {
    const rt = (w: number, h: number, type: THREE.TextureDataType, filter: THREE.MagnificationTextureFilter, mip = false) =>
      new THREE.WebGLRenderTarget(w, h, { type, minFilter: mip ? THREE.LinearMipmapLinearFilter : (filter as THREE.MinificationTextureFilter), magFilter: filter, depthBuffer: false, generateMipmaps: mip })
    const u = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([n, value]) => [n, { value }]))
    const mk = (vertexShader: string, fragmentShader: string, uniforms: Record<string, unknown>, extra: THREE.ShaderMaterialParameters = {}) =>
      new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u({ tState: null, uN: N, ...uniforms }), depthTest: false, depthWrite: false, toneMapped: false, ...extra })
    const M = {
      seed: mk(snowVert, snowSeedFrag, { uRho: RHO }),
      spread: mk(snowVert, snowSpreadFrag, { uRho: RHO }),
      freeze: mk(snowVert, snowFreezeFrag, { uBeta: 1.3, uAlpha: 0.08, uTheta: 0.025, uKappa: 0.003, uMu: 0.07, uGamma: 0.00005 }),
      keep: mk(snowVert, snowKeepFrag, {}),
      show: mk(snowVert, snowShowFrag, { uRes: new THREE.Vector2(1, 1), uCentre: new THREE.Vector2(0.5, 0.5), uScale: 1, uTime: 0, uSpin: 0, uSoft: 1, uFade: 1, uLight: new THREE.Vector2(0.6, 0.6), uTilt: new THREE.Matrix3() }),
      flakes: mk(flakeVert, flakeFrag, { tAtlas: null, uTime: 0, uAspect: 1, uCount: 0 }, { transparent: true, blending: THREE.AdditiveBlending }),
    }
    const tri = new THREE.BufferGeometry()
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
    const fg = new THREE.InstancedBufferGeometry()
    fg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3))
    fg.setIndex([0, 1, 2, 0, 2, 3])
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    fg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: FLAKES * 4 }, rnd), 4))
    fg.setAttribute('aSlot', new THREE.InstancedBufferAttribute(Float32Array.from({ length: FLAKES }, (_, i) => i % SLOTS), 1))
    fg.instanceCount = FLAKES
    const quad = new THREE.Mesh(tri, M.show)
    const snow = new THREE.Mesh(fg, M.flakes)
    quad.frustumCulled = snow.frustumCulled = false
    return {
      M,
      tri,
      fg,
      quad,
      sQuad: new THREE.Scene().add(quad),
      sSnow: new THREE.Scene().add(snow),
      cam: new THREE.Camera(),
      state: [rt(N, N, THREE.FloatType, THREE.NearestFilter), rt(N, N, THREE.FloatType, THREE.NearestFilter)],
      atlas: rt(768, 512, THREE.UnsignedByteType, THREE.LinearFilter, true),
      row: new Float32Array((N / 2) * 4),
      rule: { ...RULES[0] },
      ready: false,
      seeded: false,
      reading: false,
      radius: 2,
      shown: 2,
      grown: 0,
      leaving: -1,
      enter: 0,
      t: 0,
      frame: 0,
      pace: 1,
    }
  }, [])
  useEffect(() => {
    let dead = false
    const q = (...m: THREE.Material[]) => new THREE.Scene().add(...m.map((x) => new THREE.Mesh(S.tri, x)))
    const prev = gl.getRenderTarget()
    const jobs = [gl.compileAsync(q(S.M.show), S.cam), gl.compileAsync(S.sSnow, S.cam)]
    gl.setRenderTarget(S.state[0])
    jobs.push(gl.compileAsync(q(S.M.seed, S.M.spread, S.M.freeze), S.cam))
    gl.setRenderTarget(S.atlas)
    jobs.push(gl.compileAsync(q(S.M.keep), S.cam))
    gl.setRenderTarget(prev)
    Promise.all(jobs)
      .catch(() => {})
      .then(() => void (dead || (S.ready = true)))
    return () => void (dead = true)
  }, [gl, S])
  useEffect(() => () => [...S.state, S.atlas, S.tri, S.fg, ...Object.values(S.M)].forEach((d) => d.dispose()), [S])

  useFrame((st, raw) => {
    if (!S.ready) return
    const dt = Math.min(raw, 1 / 20)
    const { M } = S
    S.t += dt
    S.frame++
    const auto = gl.autoClear
    gl.autoClear = false
    const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => {
      m.uniforms.tState.value = S.state[0].texture
      S.quad.material = m
      gl.setRenderTarget(to)
      gl.render(S.sQuad, S.cam)
    }
    if (!S.seeded) {
      pass(M.seed, S.state[1])
      S.state.reverse()
      S.seeded = true
      S.radius = S.shown = 2
      S.enter = 0
      S.leaving = -1
    }
    const step = () => {
      pass(M.spread, S.state[1])
      S.state.reverse()
      pass(M.freeze, S.state[1])
      S.state.reverse()
    }
    // left alone, the flake drifts through its own weather
    if (S.t > ctl.held) {
      const k = 1 - Math.exp(-dt * 0.9)
      ctl.x.set(ctl.x.get() + (0.5 + 0.3 * Math.sin(S.t * 0.31 + S.grown * 2.1) - ctl.x.get()) * k)
      ctl.y.set(ctl.y.get() + (0.55 + 0.42 * Math.sin(S.t * 0.47 + 0.9 + S.grown * 1.3) - ctl.y.get()) * k)
    }
    const weather = () => {
      const r = ruleAt(ctl.x.get(), ctl.y.get(), S.rule)
      const f = M.freeze.uniforms
      f.uBeta.value = r.beta
      f.uAlpha.value = r.alpha
      f.uTheta.value = r.theta
      f.uKappa.value = r.kappa
      f.uMu.value = r.mu
      f.uGamma.value = r.gamma
    }
    if (S.leaving < 0) {
      if (POSTER && S.frame < 3) {
        for (let i = 0; i < 5600; i++) {
          if (i % 100 === 0) {
            ctl.x.set(0.5 + 0.2 * Math.sin(i * 0.0011))
            ctl.y.set(0.62 + 0.35 * Math.sin(i * 0.0016 + 0.6))
            weather()
          }
          step()
        }
      } else if (!POSTER) {
        weather()
        // solid plates take in water slowly, so they get more turns; a slow machine gets fewer
        S.pace = THREE.MathUtils.clamp(S.pace + (raw > 0.021 ? -0.05 : 0.01), 0.35, 1)
        const steps = Math.round(STEPS * S.pace * (1 + Math.max(0, S.rule.beta - 1.1) * 1.7))
        for (let i = 0; i < steps; i++) step()
      }
    }
    // how long an arm is: read one lattice row now and then
    if (S.frame % 12 === 0 && !S.reading) {
      S.reading = true
      gl.readRenderTargetPixelsAsync(S.state[0], N / 2, N / 2, N / 2, 1, S.row)
        .then(() => {
          let r = 2
          for (let i = 0; i < N / 2; i++) if (S.row[i * 4] > 0.5) r = i
          if (S.leaving < 0) S.radius = r
          onSize((r / (N * 0.42)) * 4.6)
        })
        .catch(() => {})
        .finally(() => void (S.reading = false))
    }
    S.shown += (S.radius - S.shown) * (1 - Math.exp(-dt * 1.5))
    S.enter = Math.min(1, S.enter + dt * 1.2)
    if (S.leaving < 0 && !POSTER && (S.radius > N * 0.415 || (ctl.again && S.radius > 4))) {
      // keep a picture of it, then let it fall
      const c = S.grown % SLOTS
      S.atlas.viewport.set((c % 3) * 256, Math.floor(c / 3) * 256, 256, 256)
      if (S.radius > N * 0.12) {
        pass(M.keep, S.atlas)
        S.grown++
      }
      S.leaving = ctl.again ? 0 : -0.0001
      ctl.again = false
      onDone()
    }
    if (S.leaving >= -0.0001 && S.leaving !== -1) {
      S.leaving += dt / 2.6
      if (S.leaving >= 1) S.seeded = false
    }

    const { width: w, height: h } = st.size
    const mobile = w < 760
    const d = st.viewport.dpr
    const L = Math.max(0, S.leaving)
    // hold still a moment, then drop
    const fall = L < 0.35 ? 0 : ((L - 0.35) / 0.65) ** 2
    const s = M.show.uniforms
    s.uRes.value.set(w * d, h * d)
    s.uCentre.value.set(mobile || POSTER ? 0.5 : 0.665, (mobile && !POSTER ? 0.62 : 0.52) - fall * 1.25)
    const fit = (Math.min(h * 0.9, mobile || POSTER ? w * 1.02 : w * 0.62) * d) / (N * 0.88)
    const near = THREE.MathUtils.lerp(2.0, 1, Math.min(1, S.shown / (N * 0.36)))
    s.uScale.value = fit * (POSTER ? 1 : near) * (1 - fall * 0.45) * (mobile ? 1 : 0.98)
    s.uTime.value = S.t
    s.uSpin.value = (POSTER ? 0.16 : 0.12 + S.t * 0.035) + fall * 0.9
    s.uFade.value = Math.min(1, S.enter * 1.5)
    const lx = look.x.get()
    const ly = look.y.get()
    s.uLight.value.set(0.55 + lx * 0.5, 0.62 - ly * 0.5)
    const e = new THREE.Euler(ly * 0.42 - 0.08 + fall * 0.8, lx * 0.5, 0)
    s.uTilt.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(e))
    pass(M.show, null)
    const f = M.flakes.uniforms
    f.tAtlas.value = S.atlas.texture
    f.uTime.value = S.t
    f.uAspect.value = w / h
    f.uCount.value = Math.min(SLOTS, S.grown)
    gl.render(S.sSnow, S.cam)
    gl.autoClear = auto
  }, 1)
  return null
}

const Pad = ({ ctl, onGrab }: { ctl: Ctl; onGrab: () => void }) => {
  const box = useRef<HTMLDivElement>(null)
  const left = useTransform(ctl.x, (v) => `${v * 100}%`)
  const top = useTransform(ctl.y, (v) => `${(1 - v) * 100}%`)
  const map = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = map.current!.getContext('2d')!
    const im = g.createImageData(48, 48)
    for (let j = 0; j < 48; j++)
      for (let i = 0; i < 48; i++) {
        const w = wildness(i / 47, 1 - j / 47)
        im.data.set([90 + 120 * w, 140 + 90 * w, 215 + 40 * w, 26 + 150 * w], (j * 48 + i) * 4)
      }
    g.putImageData(im, 0, 0)
  }, [])
  const put = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    const c = (v: number) => Math.min(1, Math.max(0, v))
    ctl.x.set(c((e.clientX - r.left) / r.width))
    ctl.y.set(1 - c((e.clientY - r.top) / r.height))
    onGrab()
  }
  const key = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
    if (!d) return
    e.preventDefault()
    e.stopPropagation()
    ctl.x.set(Math.min(1, Math.max(0, ctl.x.get() + d[0] * 0.05)))
    ctl.y.set(Math.min(1, Math.max(0, ctl.y.get() + d[1] * 0.05)))
    onGrab()
  }
  return (
    <div className="snc-pad">
      <div
        ref={box}
        className="snc-box"
        tabIndex={0}
        role="application"
        aria-label="拖动改变温度和湿度，也可以用方向键"
        onKeyDown={key}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          put(e)
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && put(e)}
      >
        <canvas ref={map} width={48} height={48} />
        <motion.i style={{ left, top }} />
      </div>
      <span className="snc-y">更湿</span>
      <span className="snc-x0">−8°C</span>
      <span className="snc-x1">−22°C</span>
    </div>
  )
}

export default function SnowCrystal() {
  const look = useLook({ stiffness: 40, damping: 14, wander: 0.6, poster: [0.1, -0.1] })
  const x = useMotionValue(0.5)
  const y = useMotionValue(0.7)
  const ctl = useMemo<Ctl>(() => ({ x, y, held: 0, again: false }), [x, y])
  const [name, setName] = useState(NAMES[3])
  const [count, setCount] = useState(1)
  const size = useRef<HTMLElement>(null)
  useEffect(() => {
    const tell = () => setName(NAMES[Math.round(wildness(x.get(), y.get()) * 4)])
    const a = x.on('change', tell)
    const b = y.on('change', tell)
    return () => (a(), b())
  }, [x, y])
  return (
    <div className="stage snc">
      <style>{css}</style>
      <Canvas linear flat dpr={[1, 1.75]} gl={{ antialias: false, alpha: false }}>
        <Crystal ctl={ctl} look={look} onSize={(mm) => size.current && (size.current.textContent = mm.toFixed(1))} onDone={() => setCount((c) => c + 1)} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            天气，
            <br />
            写在一片冰里
          </h1>
          <p className="snc-text">水汽碰到冰晶就冻住，没有谁安排花纹。六个角彼此不通气，却长得一样，因为它们同时穿过同一片云。</p>
          <div className="snc-row">
            <Pad
              ctl={ctl}
              onGrab={() => {
                ctl.held = Infinity
              }}
            />
            <div className="snc-now">
              <span>这样的空气里长出</span>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.b key={name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
                  {name}
                </motion.b>
              </AnimatePresence>
              <span>
                第 {count} 片，<em ref={size}>0.1</em> 毫米
              </span>
            </div>
          </div>
        </motion.div>
        <div className="dock">
          <button className="seg" onClick={() => void (ctl.again = true)}>
            <span>放它落下，重长一片</span>
          </button>
          <span className="dock-sep" />
          <button className="seg" onClick={() => void (ctl.held = 0)}>
            <span>随风飘</span>
          </button>
        </div>
        {look.canTilt ? (
          <button className="hint snc-tilt" onClick={look.enableTilt}>
            倾斜手机来看
          </button>
        ) : (
          <p className="hint">移动鼠标转动灯光</p>
        )}
      </div>
    </div>
  )
}

const css = `
.snc { background: #071022; --soft-bg: rgba(6,14,32,.8); }
.snc canvas { display: block; touch-action: none; }
.snc .hero-copy { width: min(400px, calc(100% - 48px)); }
.snc-row { display: flex; align-items: flex-end; gap: 22px; margin-top: 34px; }
.snc-pad { position: relative; width: 168px; padding-bottom: 22px; flex: none; }
.snc-box { position: relative; height: 128px; border-radius: 14px; background: rgba(120,170,240,.08); box-shadow: inset 0 0 0 1px rgba(190,220,255,.2); cursor: crosshair; touch-action: none; overflow: hidden; }
.snc-box:focus-visible { outline: 2px solid #a9d4ff; outline-offset: 2px; }
.snc-box canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.snc-box i { position: absolute; width: 18px; height: 18px; margin: -9px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 4px rgba(255,255,255,.22), 0 2px 10px rgba(0,10,40,.5); pointer-events: none; }
.snc-pad span { position: absolute; font: 500 12px/1 var(--sans); color: var(--fg-2); pointer-events: none; }
.snc-y { left: 10px; top: 10px; }
.snc-x0 { left: 2px; bottom: 0; }
.snc-x1 { right: 2px; bottom: 0; }
.snc-now { display: grid; gap: 7px; padding-bottom: 22px; font-size: 13px; color: var(--fg-2); white-space: nowrap; }
.snc-now b { font: 600 22px/1.2 var(--display); color: var(--fg); }
.snc-now em { font-variant-numeric: tabular-nums; }
button.snc-tilt { border: 0; background: var(--glass); padding: 9px 14px; border-radius: 999px; color: var(--fg); }
@media (max-width: 760px) {
  .snc .hero-copy h1 { font-size: 28px; }
  .snc .hero-copy h1 br, .snc-text { display: none; }
  .snc-row { margin-top: 14px; gap: 16px; }
  .snc-pad { width: 150px; }
  .snc-box { height: 96px; }
}
`
