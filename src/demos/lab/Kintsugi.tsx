import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { LAYERS, SHARDS, bowlGeometry, bowlMaterials, scatterSeeds } from './kintsugiBowl'
import { useStudioStart, type Softbox } from './studioEnv'

/*
 * 金缮 — click the bowl and it breaks from that point. The shards hang in the air on springs, go home one after another
 * (or when you tap them), and gold runs along the seams. See kintsugiBowl.ts for how one mesh becomes fifteen shards.
 */

type Glaze = 'tenmoku' | 'celadon' | 'white'
const GLAZES: { value: Glaze; label: string; note: string }[] = [
  { value: 'tenmoku', label: '天目', note: '黑釉里透出兔毫一样的细纹' },
  { value: 'celadon', label: '青瓷', note: '釉厚的地方颜色更深，像一汪水' },
  { value: 'white', label: '白瓷', note: '白釉上两道手画的青花线' },
]
type Phase = 'whole' | 'crack' | 'apart' | 'gold'
type Ctl = { spin: MotionValue<number>; tap: { x: number; y: number } | null; glaze: number; breakNow: boolean; mendNow: boolean }
type Ui = { phase: Phase; left: number; times: number }

const ROOM: Softbox[] = [
  { pos: [0, 7, 2], size: [9, 4], intensity: 2.6 },
  { pos: [-7, 3, 3], size: [2.4, 7], intensity: 3.2 },
  { pos: [7, 2, 2], size: [1.6, 7], intensity: 1.5, color: '#fff0dc' },
  { pos: [0, 1.5, 9], size: [9, 1.2], intensity: 0.9 },
  { pos: [0, -6, 0], size: [16, 16], intensity: 0.75, color: '#efe4d2' },
]
const CENTRE = new THREE.Vector3(0, 0.62, 0)
const noise = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return v - Math.floor(v)
}

function Bowl({ ctl, onUi }: { ctl: Ctl; onUi: (u: Ui) => void }) {
  const root = useRef<THREE.Group>(null)
  const turn = useRef<THREE.Group>(null)
  const ready = useRef(false)
  const camera = useThree((s) => s.camera)
  const S = useMemo(() => {
    const geo = bowlGeometry()
    const M = bowlMaterials()
    const mesh = new THREE.InstancedMesh(geo, M.surface, SHARDS)
    mesh.customDepthMaterial = M.depth
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    const id = new THREE.Matrix4()
    for (let i = 0; i < SHARDS; i++) mesh.setMatrixAt(i, id)
    return {
      geo,
      M,
      mesh,
      proxy: new THREE.Mesh(bowlGeometry(40, 6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
      shards: Array.from({ length: SHARDS }, () => ({ seed: new THREE.Vector3(), off: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), angle: 0, k: 0, v: 0, to: 0, leave: 0, ph: 0 })),
      phase: 'whole' as Phase,
      t: 0,
      clock: 0,
      times: 0,
      last: '',
      ray: new THREE.Raycaster(),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      p: new THREE.Vector3(),
      one: new THREE.Vector3(1, 1, 1),
      inv: new THREE.Matrix4(),
    }
  }, [])
  useStudioStart(root, () => void (ready.current = true), ROOM)
  useEffect(
    () => () => {
      S.geo.dispose()
      S.proxy.geometry.dispose()
      ;(S.proxy.material as THREE.Material).dispose()
      S.M.surface.dispose()
      S.M.depth.dispose()
      S.mesh.dispose()
    },
    [S],
  )

  const at = (p: Phase) => S.phase === p
  const go = (p: Phase) => {
    S.phase = p
    S.t = 0
  }
  const strike = (hit: THREE.Vector3) => {
    const u = S.M.u
    const l = S.times % LAYERS
    S.times++
    const n = S.times * 31 + 7
    let i = 0
    const seeds = scatterSeeds(hit, () => noise(n, i++))
    u.uCur.value = l
    u.uGold.value.setComponent(l, 0)
    u.uHits.value[l].copy(hit)
    seeds.forEach((s, k) => {
      u.uSeeds.value[l * SHARDS + k].copy(s)
      const f = S.shards[k]
      f.seed.copy(s)
      const near = Math.exp(-s.distanceTo(hit) * 0.7)
      f.off.copy(s).sub(CENTRE).normalize().multiplyScalar(0.26 + near * 0.42 + noise(n, k + 50) * 0.16)
      f.off.y = f.off.y * 0.7 + 0.34 + near * 0.26 + s.y * 0.2
      if (k === 0) f.off.set(0, 0, 0)
      f.axis.set(noise(n, k + 80) - 0.5, noise(n, k + 110) - 0.5, noise(n, k + 140) - 0.5).normalize()
      f.angle = k === 0 ? 0 : (0.45 + noise(n, k + 170) * 0.9) * (0.6 + near)
      f.k = f.v = f.to = 0
      f.leave = s.distanceTo(hit) * 0.06
      f.ph = noise(n, k + 200) * 6
    })
    u.uCrack.value = 0
    go('crack')
  }

  const step = (dt: number) => {
    S.t += dt
    S.clock += dt
    const u = S.M.u
    if (S.phase === 'whole') {
      // room for the next one: the oldest gold draws back
      const next = S.times % LAYERS
      const g = u.uGold.value.getComponent(next)
      if (S.times >= LAYERS && g > 0 && S.t > 1.6) u.uGold.value.setComponent(next, Math.max(0, g - dt * 0.6))
      if (ctl.breakNow || S.t > (S.times ? 8.5 : 1.5)) {
        const a = S.times * 2.1 + 0.5 - turn.current!.rotation.y
        strike(new THREE.Vector3(Math.sin(a) * 1.55, 1.0, Math.cos(a) * 1.55))
      }
    } else if (S.phase === 'crack') {
      u.uCrack.value = Math.min(1, S.t / 0.34)
      if (S.t > 0.42) {
        u.uApart.value = 1
        S.shards.forEach((f) => (f.to = 1))
        go('apart')
      }
    } else if (S.phase === 'apart') {
      const start = 3.4
      // home from the foot upwards
      const order = S.shards.map((f, i) => ({ f, y: f.seed.y + i * 0.001 })).sort((a, b) => a.y - b.y)
      order.forEach(({ f }, i) => {
        if (f.to === 1 && (S.t > start + i * 0.2 || ctl.mendNow)) {
          if (!ctl.mendNow || S.t > 0.35 + i * 0.05) f.to = 0
        }
      })
      if (S.t > 0.8 && S.shards.every((f) => f.to === 0 && Math.abs(f.k) < 0.0015 && Math.abs(f.v) < 0.02)) {
        S.shards.forEach((f) => (f.k = f.v = 0))
        u.uApart.value = 0
        ctl.mendNow = false
        go('gold')
      }
    } else {
      const l = u.uCur.value
      u.uGold.value.setComponent(l, Math.min(1, S.t / 2.6))
      u.uCrack.value = 1 - Math.min(1, S.t / 2.6)
      if (S.t > 2.7) go('whole')
    }
    ctl.breakNow = false
    for (const f of S.shards) {
      if (f.to === 1 && S.t < f.leave) continue
      // out fast and floating, home calm and without bouncing off the bowl
      const [k, c] = f.to ? [26, 6.4] : [42, 13]
      f.v += ((f.to - f.k) * k - f.v * c) * dt
      f.k += f.v * dt
    }
  }

  useFrame((_, raw) => {
    if (!ready.current) return
    const dt = Math.min(raw, 1 / 30)
    if (POSTER) {
      if (!S.times) {
        strike(new THREE.Vector3(0.9, 0.9, 1.25))
        while (!at('whole')) step(1 / 60)
        strike(new THREE.Vector3(-1.1, 1, 1))
        while (!at('apart') || S.t < 1.5) step(1 / 60)
        S.shards.forEach((f) => (f.k *= 0.62))
      }
    } else step(dt)
    turn.current!.rotation.y = ctl.spin.get() + (POSTER ? 0.2 : S.clock * 0.12)

    if (ctl.tap) {
      S.ray.setFromCamera(new THREE.Vector2(ctl.tap.x, ctl.tap.y), camera)
      ctl.tap = null
      turn.current!.updateMatrixWorld()
      S.inv.copy(turn.current!.matrixWorld).invert()
      S.ray.ray.applyMatrix4(S.inv)
      if (S.phase === 'whole' || S.phase === 'gold') {
        const h = S.ray.intersectObject(S.proxy, false)[0]
        if (h) {
          if (S.phase === 'gold') S.M.u.uGold.value.setComponent(S.M.u.uCur.value, 1)
          strike(h.point.clone())
        }
      } else if (S.phase === 'apart') {
        // the floating shard nearest to the line of sight goes home
        let best: (typeof S.shards)[number] | null = null
        let bd = 0.42
        for (const f of S.shards) {
          if (!f.to) continue
          const d = S.ray.ray.distanceToPoint(S.p.copy(f.seed).addScaledVector(f.off, f.k))
          if (d < bd) {
            bd = d
            best = f
          }
        }
        if (best) best.to = 0
      }
    }

    const apart = S.M.u.uApart.value > 0.5
    S.mesh.count = apart ? SHARDS : 1
    if (apart)
      S.shards.forEach((f, i) => {
        const bob = f.k * 0.035 * Math.sin(S.clock * 1.5 + f.ph)
        S.q.setFromAxisAngle(f.axis, f.angle * f.k + f.k * 0.06 * Math.sin(S.clock * 0.9 + f.ph * 2))
        S.m.compose(S.p.copy(f.seed).addScaledVector(f.off, f.k), S.q, S.one)
        S.m.elements[13] += i ? bob : 0
        S.mesh.setMatrixAt(i, S.m.multiply(S.inv.makeTranslation(-f.seed.x, -f.seed.y, -f.seed.z)))
      })
    else S.mesh.setMatrixAt(0, S.m.identity())
    S.mesh.instanceMatrix.needsUpdate = true
    const g = S.M.u.uGlaze.value
    const k = 1 - Math.exp(-dt * 4)
    for (let i = 0; i < 3; i++) g.setComponent(i, g.getComponent(i) + ((ctl.glaze === i ? 1 : 0) - g.getComponent(i)) * k)

    const ui: Ui = { phase: S.phase, left: S.shards.filter((f) => f.to).length, times: S.times }
    const key = JSON.stringify(ui)
    if (key !== S.last) {
      S.last = key
      onUi(ui)
    }
  })

  return (
    <group ref={root}>
      <group ref={turn}>
        <primitive object={S.mesh} />
      </group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[14, 64]} />
        <shadowMaterial transparent opacity={0.34} color="#4a3524" />
      </mesh>
    </group>
  )
}

function Rig() {
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const d = (POSTER ? 7.4 : 8.7) * Math.max(1, (mobile ? 1.04 : 1.4) / (size.width / size.height))
    const el = 0.46
    cam.position.set(0, Math.sin(el) * d + 0.75, Math.cos(el) * d)
    cam.lookAt(0, 0.86, 0)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.19 * size.width, (POSTER ? 0 : mobile ? 0.15 : 0.02) * size.height, size.width, size.height)
  }, -1)
  return null
}

export default function Kintsugi() {
  const ctl = useMemo<Ctl>(() => ({ spin: motionValue(0), tap: null, glaze: 0, breakNow: false, mendNow: false }), [])
  const [ui, setUi] = useState<Ui>({ phase: 'whole', left: 0, times: 0 })
  const [glaze, setGlaze] = useState<Glaze>('tenmoku')
  const drag = useRef<{ id: number; x: number; far: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)
  const line = ui.phase === 'apart' ? (ui.left ? `还有 ${ui.left} 片没归位，点一片让它先回去` : '最后一片正在合上') : ui.phase === 'crack' ? '裂开了' : ui.phase === 'gold' ? '漆里掺金，沿着裂缝描过去' : ui.times ? `修补过 ${ui.times} 次，金线就是它的经历` : GLAZES.find((g) => g.value === glaze)!.note
  return (
    <div
      className="stage kin"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        glide.current?.stop()
        drag.current = { id: e.pointerId, x: e.clientX, far: 0 }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d?.id !== e.pointerId) return
        d.far += Math.abs(e.clientX - d.x)
        if (d.far > 5) ctl.spin.set(ctl.spin.get() + (e.clientX - d.x) * 0.008)
        d.x = e.clientX
      }}
      onPointerUp={(e) => {
        const d = drag.current
        drag.current = null
        if (d?.id !== e.pointerId) return
        if (d.far <= 5) ctl.tap = { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 }
        else glide.current = animate(ctl.spin, ctl.spin.get(), { type: 'inertia', velocity: ctl.spin.getVelocity(), power: 0.4, timeConstant: 550 })
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      <style>{css}</style>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 30, near: 0.5, far: 60 }} gl={{ antialias: true, alpha: true }} onCreated={({ gl }) => void (gl.toneMapping = THREE.NeutralToneMapping)}>
        <Rig />
        <directionalLight position={[-4, 8, 4]} intensity={1.5} color="#fff3e0" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={5} />
        <Bowl ctl={ctl} onUi={setUi} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            碎过的地方，
            <br />
            用金描出来
          </h1>
          <p className="kin-text">金缮不藏裂缝。碎片用大漆粘回去，再沿着缝撒上金粉，碎过几次都看得见。点一下碗，它就从你点的地方裂开。</p>
          <div className="kin-note">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={ui.phase === 'apart' && ui.left ? 'apart' : line} initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
                {line}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="dock">
          <Seg
            items={GLAZES}
            value={glaze}
            onChange={(g) => {
              ctl.glaze = GLAZES.findIndex((x) => x.value === g)
              setGlaze(g)
            }}
          />
          <span className="dock-sep" />
          <button className="seg" disabled={ui.phase === 'crack' || ui.phase === 'gold'} onClick={() => (ui.phase === 'apart' ? (ctl.mendNow = true) : (ctl.breakNow = true))}>
            <span>{ui.phase === 'apart' ? '都拼回去' : '打碎它'}</span>
          </button>
        </div>
        <p className="hint">点碗打碎 · 点碎片归位 · 拖动旋转</p>
      </div>
    </div>
  )
}

const css = `
.kin { background: radial-gradient(100% 90% at 68% 44%, #f4efe5 0%, #e6dfd2 52%, #d0c6b5 100%); cursor: pointer; touch-action: none; }
.kin canvas { display: block; }
.kin .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.kin .hero-copy h1 { font-size: clamp(36px, 4.1vw, 60px); }
.kin .scrim { --soft-bg: #eae4d8; }
.kin-note { min-height: 46px; }
.kin-note p { margin-top: 18px; font-size: 14px; color: #8a5a12; }
.kin .dock .seg:disabled { opacity: .4; }
@media (max-width: 760px) {
  .kin .hero-copy h1 { font-size: 30px; }
  .kin .hero-copy h1 br { display: none; }
  .kin-text { display: none; }
  .kin-note p { margin-top: 8px; }
}
`
