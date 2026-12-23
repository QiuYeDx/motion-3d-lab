import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { COLORS, SLOTS, STEP, TIERS, buildFigures, seaGeometry } from './zoetropeModel'

/*
 * 立体西洋镜 — a 3D zoetrope. The turntable really spins at a constant speed; what changes is when you get to see it.
 *
 *   常亮  the shutter is open all the time: each frame averages several positions of the table (plus a running history),
 *         which is the smear an eye or a camera would see
 *   频闪  the shutter opens for an instant, one slot apart: every flash shows the next sculpture in the same place
 *
 * `shutter` slides between the two, so switching the strobe on pulls the figures out of the blur. The held flash stays on
 * screen until the next one, so there is no flicker.
 */

type Light = 'strobe' | 'steady'
type Ctl = {
  shutter: MotionValue<number> // 0 instant … 1 open for a whole slot
  detune: number // flash rate relative to one slot per flash
  fps: number
  spin: MotionValue<number>
  tilt: MotionValue<number>
  step: { on: boolean; n: number }
}
const RATES = [
  { value: 6, label: '慢' },
  { value: 12, label: '中' },
  { value: 18, label: '快' },
]

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

function Table({ ctl }: { ctl: Ctl }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const table = useRef<THREE.Group>(null)
  const ready = useRef(false)

  const S = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.62 })
    const figures = buildFigures(mat)
    const sea = seaGeometry(2.5, 3.5, TIERS.whales.y)
    const tier = (r: number, y0: number, y1: number, b = 0.05) =>
      new THREE.LatheGeometry(
        [
          [0, y1],
          [r - b, y1],
          [r - b * 0.3, y1 - b * 0.3],
          [r, y1 - b],
          [r, y0 + b],
          [r - b * 0.3, y0 + b * 0.3],
          [r - b, y0],
          [0, y0],
        ]
          .reverse()
          .map(([x, y]) => new THREE.Vector2(x, y)),
        144,
      )
    const target = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 })
    const plain = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
    quad.frustumCulled = false
    const add = new THREE.ShaderMaterial({
      vertexShader: QUAD,
      fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(t, vUv).rgb, a); }',
      uniforms: { t: { value: null }, a: { value: 1 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
    const show = new THREE.ShaderMaterial({
      vertexShader: QUAD,
      fragmentShader: `uniform sampler2D t; varying vec2 vUv;
        void main() { vec3 c = texture2D(t, vUv).rgb; vec2 q = vUv - 0.5; c *= 1.0 - 0.25 * dot(q, q);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: { t: { value: null } },
      depthTest: false,
      depthWrite: false,
    })
    return {
      mat,
      figures,
      sea,
      tiers: [tier(3.62, 0, 0.3), tier(2.48, 0.3, TIERS.runners.y), tier(1.52, TIERS.runners.y, TIERS.balls.y), tier(0.8, TIERS.balls.y, TIERS.bloom + 0.1)],
      base: tier(3.0, -0.42, -0.04, 0.08),
      scene: target(),
      hist: plain(),
      quad,
      add,
      show,
      cam: new THREE.Camera(),
      t: 0,
      flash: 0,
      angle: 0,
      warm: false,
      frame: 0,
    }
  }, [])
  useEffect(
    () => () => {
      S.figures.traverse((o) => o instanceof THREE.InstancedMesh && (o.geometry.dispose(), o.dispose()))
      ;[S.sea, S.base, ...S.tiers, S.mat, S.scene, S.hist, S.quad.geometry, S.add, S.show].forEach((d) => d.dispose())
    },
    [S],
  )
  useEffect(() => {
    let dead = false
    const raf = requestAnimationFrame(() => {
      const prev = gl.getRenderTarget()
      gl.setRenderTarget(S.scene)
      const job = gl.compileAsync(scene, camera)
      gl.setRenderTarget(prev)
      job
        .catch(() => {})
        .then(() => {
          if (!dead) ready.current = true
        })
    })
    return () => {
      dead = true
      cancelAnimationFrame(raf)
    }
  }, [gl, scene, camera, S])

  useFrame(({ size, viewport }, raw) => {
    if (!ready.current) return
    const dt = Math.min(raw, 1 / 30)
    const open = POSTER ? 0 : ctl.shutter.get()
    // turned smears need no fine resolution, and several passes want fewer pixels
    const mix = Math.min(1, open * 4)
    const k = open > 0.02 ? Math.min(viewport.dpr, 1) : viewport.dpr
    const w = Math.round(size.width * k)
    const h = Math.round(size.height * k)
    if (S.scene.width !== w || S.scene.height !== h) {
      S.scene.setSize(w, h)
      S.hist.setSize(w, h)
      S.warm = false
    }

    // one flash per unit of S.t; the table makes (1 + detune) slots in that time
    if (ctl.step.n) {
      S.t = Math.floor(S.t) + ctl.step.n
      ctl.step.n = 0
    } else if (!ctl.step.on) S.t += dt * ctl.fps
    const held = Math.floor(S.t)
    S.angle += (held - S.flash) * STEP * (1 + ctl.detune)
    S.flash = held
    // steady light: where the table really is; strobe: where it was at the last flash
    const at = S.angle + (S.t - held) * mix * STEP
    const passes = open > 0.02 ? 3 : 1

    const auto = gl.autoClear
    gl.autoClear = false
    gl.shadowMap.autoUpdate = false
    S.frame++
    for (let i = 0; i < passes; i++) {
      const j = passes === 1 ? 0 : (i + ((S.frame * 0.618) % 1)) / passes
      table.current!.rotation.y = -at - (j - 0.5 * open) * open * STEP * (passes === 1 ? 0 : 1)
      if (i === 0) gl.shadowMap.needsUpdate = true
      gl.setRenderTarget(S.scene)
      gl.clear(true, true, false)
      gl.render(scene, camera)
      // running average: heavy while the shutter is open, none for a flash
      S.add.uniforms.t.value = S.scene.texture
      S.add.uniforms.a.value = !S.warm ? 1 : passes === 1 ? 1 : THREE.MathUtils.lerp(0.6, 0.11, Math.min(1, open * 1.4))
      S.quad.material = S.add
      gl.setRenderTarget(S.hist)
      gl.render(S.quad, S.cam)
      S.warm = true
    }
    S.show.uniforms.t.value = S.hist.texture
    S.quad.material = S.show
    gl.setRenderTarget(null)
    gl.clear(true, true, false)
    gl.render(S.quad, S.cam)
    gl.autoClear = auto
  }, 1)

  return (
    <>
      <group ref={table}>
        <primitive object={S.figures} />
        {S.tiers.map((g, i) => (
          <mesh key={i} geometry={g} castShadow receiveShadow>
            <meshStandardMaterial color={[COLORS.wood, COLORS.pink, COLORS.white, COLORS.teal][i]} roughness={0.7} />
          </mesh>
        ))}
        <mesh geometry={S.sea} receiveShadow>
          <meshStandardMaterial color={COLORS.teal} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
        {/* one tick per slot, painted round the rim */}
        {Array.from({ length: SLOTS }, (_, i) => (
          <mesh key={i} position={[Math.sin(i * STEP) * 3.62, 0.15, Math.cos(i * STEP) * 3.62]} rotation-y={i * STEP}>
            <boxGeometry args={[0.05, 0.13, 0.012]} />
            <meshStandardMaterial color={COLORS.navy} roughness={0.7} />
          </mesh>
        ))}
      </group>
      <mesh geometry={S.base} receiveShadow castShadow>
        <meshStandardMaterial color={COLORS.navy} roughness={0.5} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.42} receiveShadow>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial color="#e4573d" roughness={1} />
      </mesh>
    </>
  )
}

function Rig({ ctl }: { ctl: Ctl }) {
  useFrame(({ camera, size, scene }) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const d = (POSTER ? 13 : 15.4) * Math.max(1, (mobile ? 0.97 : 1.42) / (size.width / size.height))
    const el = ctl.tilt.get()
    const fog = scene.fog as THREE.Fog | null
    if (fog) {
      fog.near = d + 4
      fog.far = d + 26
    }
    const az = 0.3 + ctl.spin.get()
    cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d + 0.9, Math.cos(az) * Math.cos(el) * d)
    cam.lookAt(0, 0.95, 0)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.175 * size.width, (POSTER ? 0 : mobile ? 0.17 : 0.03) * size.height, size.width, size.height)
  }, -1)
  return null
}

export default function Zoetrope() {
  const ctl = useMemo<Ctl>(() => ({ shutter: motionValue(1), detune: 0, fps: 12, spin: motionValue(0), tilt: motionValue(0.5), step: { on: false, n: 0 } }), [])
  const [light, setLight] = useState<Light>('steady')
  const [fps, setFps] = useState(12)
  const [detune, setDetune] = useState(0)
  const [paused, setPaused] = useState(false)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const touched = useRef(false)

  const pick = (l: Light) => {
    setLight(l)
    run.current?.stop()
    run.current = animate(ctl.shutter, l === 'strobe' ? 0 : 1, { duration: l === 'strobe' ? 1.5 : 0.7, ease: [0.4, 0, 0.2, 1] })
    if (l === 'steady' && ctl.step.on) resume()
  }
  const resume = () => {
    ctl.step.on = false
    setPaused(false)
  }
  // open on the blur, then let the strobe catch the figures
  useEffect(() => {
    const id = setTimeout(() => !touched.current && pick('strobe'), 2600)
    return () => {
      clearTimeout(id)
      run.current?.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)
  const note = paused
    ? '停在一格上：同一圈雕塑，每一个都比前一个多动一点'
    : light === 'steady'
      ? '灯常亮：眼睛把经过的一切叠在一起，只剩一圈圈色带'
      : detune === 0
        ? '每闪一次正好转过一格，后一个雕塑落在前一个的位置上'
        : detune > 0
          ? '闪得慢了一点，每次多转过一些，整圈人边跑边往后退'
          : '闪得快了一点，每次少转过一些，整圈人真的往前跑了'

  return (
    <div
      className="stage zoe"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        glide.current?.stop()
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (drag.current?.id !== e.pointerId) return
        ctl.spin.set(ctl.spin.get() - (e.clientX - drag.current.x) * 0.006)
        ctl.tilt.set(THREE.MathUtils.clamp(ctl.tilt.get() + (e.clientY - drag.current.y) * 0.004, 0.18, 1.25))
        drag.current.x = e.clientX
        drag.current.y = e.clientY
      }}
      onPointerUp={(e) => {
        if (drag.current?.id !== e.pointerId) return
        drag.current = null
        glide.current = animate(ctl.spin, ctl.spin.get(), { type: 'inertia', velocity: ctl.spin.getVelocity(), power: 0.4, timeConstant: 500 })
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      <style>{css}</style>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 28, near: 1, far: 80 }} gl={{ antialias: false, alpha: false }} onCreated={({ scene }) => void (scene.background = new THREE.Color('#e4573d'))}>
        <Rig ctl={ctl} />
        <fog attach="fog" args={['#e4573d', 17, 40]} />
        <hemisphereLight args={['#fff1e2', '#d0573f', 1.7]} />
        <directionalLight position={[-5, 9, 6]} intensity={2.3} color="#fff4e2" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={3} />
        <Table ctl={ctl} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            灯一闪，
            <br />
            雕塑就活了
          </h1>
          <p className="zoe-text">转台上没有一个会动的零件，只有 {SLOTS} 格姿势略有不同的雕塑。转台一直匀速地转，决定你看到什么的，是灯在哪一刻亮。</p>
          <div className="zoe-note">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={note} initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
                {note}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="dock">
          <Seg
            items={[
              { value: 'steady' as Light, label: '常亮' },
              { value: 'strobe' as Light, label: '频闪' },
            ]}
            value={light}
            onChange={(l) => {
              touched.current = true
              pick(l)
            }}
          />
          <span className="dock-sep" />
          <label className={`zoe-tune${light === 'steady' ? ' off' : ''}`}>
            对频
            <input
              type="range"
              min={-0.12}
              max={0.12}
              step={0.002}
              value={detune}
              disabled={light === 'steady'}
              aria-label="闪光与转台的频率差"
              onChange={(e) => {
                let v = Number(e.target.value)
                if (Math.abs(v) < 0.009) v = 0 // settles where the two agree
                ctl.detune = v
                setDetune(v)
              }}
            />
          </label>
          <span className="dock-sep zoe-wide" />
          <span className="zoe-wide zoe-rates">
            <Seg
              items={RATES}
              value={fps}
              onChange={(v) => {
                ctl.fps = v
                setFps(v)
              }}
            />
          </span>
          <span className="dock-sep" />
          <button
            className="seg"
            onClick={() => {
              touched.current = true
              if (light === 'steady') pick('strobe')
              if (ctl.step.on) ctl.step.n++
              ctl.step.on = true
              setPaused(true)
            }}
          >
            <span>{paused ? '下一格' : '逐格看'}</span>
          </button>
          {paused && (
            <button className="seg" onClick={resume}>
              <span>继续转</span>
            </button>
          )}
        </div>
        <p className="hint">拖动换个角度看</p>
      </div>
    </div>
  )
}

const css = `
.zoe { background: #e4573d; cursor: grab; touch-action: none; --fg-2: rgba(255, 244, 232, .9); }
.zoe:active { cursor: grabbing; }
.zoe canvas { display: block; }
.zoe .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.zoe .hero-copy h1 { font-size: clamp(40px, 4.6vw, 66px); }
.zoe .scrim { --soft-bg: #d84c33; }
.zoe-note { min-height: 48px; }
.zoe-note p { margin-top: 18px; font-size: 13.5px; line-height: 1.6; color: #ffe2a3; }
.zoe .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: #c8452dcc; color: #fff1e2; }
.zoe .dock { background: rgba(92, 24, 14, .62); }
.zoe-tune { display: inline-flex; align-items: center; gap: 10px; padding: 0 8px; font: 500 13px/1 var(--sans); color: var(--fg-2); white-space: nowrap; transition: opacity .25s; }
.zoe-tune.off { opacity: .4; }
.zoe-tune input { width: 124px; height: 34px; margin: 0; accent-color: #ffc53d; cursor: pointer; }
.zoe-rates { display: inline-flex; }
@media (max-width: 760px) {
  .zoe .hero-copy h1 { font-size: 32px; }
  .zoe .hero-copy h1 br { display: none; }
  .zoe-text { display: none; }
  .zoe-note p { margin-top: 10px; }
  .zoe-wide { display: none !important; }
  .zoe-tune input { width: 84px; }
  .zoe .dock .seg { padding: 0 11px; flex: none; }
}
`
