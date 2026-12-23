import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { createRubbingEffect, restartRubbing, rubbingMeta, rubbingModes, setRubbingMode, setRubbingWear, type RubbingMode } from './effects/rubbing'
import { StylePage, Turntable } from './StylePage'

/*
 * 拓片 showcase — a Han-style carved slab: a carriage and horse on the road, birds and a sun with its crow above, fish
 * below. Everything is a flat cut-out standing a little proud of the stone; neighbouring pieces differ slightly in
 * colour so the effect leaves an engraved line between them.
 */

const NOTE: Record<RubbingMode, string> = {
  wujin: '重墨一遍遍扑，直到乌黑发亮',
  chanyi: '淡墨轻扑，像蝉的翅膀，透得见纸',
  zhu: '用朱砂代墨，多用来拓喜庆的字和像',
}
type P = [number, number]
const D = 0.09

const smooth = (pts: P[], closed = true) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), closed, 'centripetal')
  return new THREE.Shape(c.getPoints(pts.length * 7).map((p) => new THREE.Vector2(p.x, p.y)))
}
const cut = (s: THREE.Shape | THREE.Shape[], z = 0, d = D) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, z)
/** a stroke that swells and tapers along a curve */
const brush = (pts: P[], w: number[], z = 0, d = D) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  const n = pts.length * 8
  const a: THREE.Vector2[] = []
  const b: THREE.Vector2[] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const p = c.getPointAt(u)
    const t = c.getTangentAt(u)
    const f = u * (w.length - 1)
    const k = Math.min(w.length - 2, Math.floor(f))
    const r = w[k] + (w[k + 1] - w[k]) * (f - k)
    a.push(new THREE.Vector2(p.x - t.y * r, p.y + t.x * r))
    b.unshift(new THREE.Vector2(p.x + t.y * r, p.y - t.x * r))
  }
  return cut(new THREE.Shape([...a, ...b]), z, d)
}
const disc = (x: number, y: number, r: number, z = 0, d = D) => cut(new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2), z, d)

/* ------------------------------------------------------------------ figures */

function useGeo<T>(make: () => T) {
  return useMemo(make, []) // eslint-disable-line react-hooks/exhaustive-deps
}
const useMats = () =>
  useGeo(() => {
    const m = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })
    return { a: m('#4a2f28'), b: m('#93473a'), c: m('#28302f'), stone: m('#c9c4b8'), edge: m('#5a4038') }
  })
type Mats = ReturnType<typeof useMats>

/** one leg: thigh, shank and hoof swinging on a trot */
function Leg({ at, phase, hind, m, z, clock }: { at: P; phase: number; hind: boolean; m: THREE.Material; z: number; clock: { t: number } }) {
  const hip = useRef<THREE.Group>(null)
  const knee = useRef<THREE.Group>(null)
  const G = useGeo(() => ({
    thigh: hind ? brush([[0, 0.12], [0.03, -0.12], [0.0, -0.4]], [0.17, 0.13, 0.06]) : brush([[0, 0.1], [0.01, -0.14], [0, -0.4]], [0.12, 0.085, 0.05]),
    shank: brush([[0, 0.02], [hind ? -0.03 : 0.01, -0.2], [0, -0.42]], [0.055, 0.034, 0.04]),
    hoof: cut(new THREE.Shape([[-0.05, -0.4], [0.05, -0.4], [0.1, -0.5], [-0.06, -0.5]].map(([x, y]) => new THREE.Vector2(x, y)))),
  }))
  useFrame(() => {
    const a = clock.t * 5.2 + phase
    hip.current!.rotation.z = (hind ? -0.12 : 0.06) + Math.sin(a) * 0.52
    const lift = Math.max(0, Math.cos(a))
    knee.current!.rotation.z = hind ? 0.28 - lift * 0.35 - Math.sin(a) * 0.2 : -0.08 - lift * 1.15
  })
  return (
    <group ref={hip} position={[at[0], at[1], z]}>
      <mesh geometry={G.thigh} material={m} />
      <group ref={knee} position={[0, -0.4, 0.004]}>
        <mesh geometry={G.shank} material={m} />
        <mesh geometry={G.hoof} material={m} />
      </group>
    </group>
  )
}

function Horse({ M, clock }: { M: Mats; clock: { t: number } }) {
  const g = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Mesh>(null)
  const G = useGeo(() => ({
    // big chest, arched neck, small head: the proportions of the Han carvings
    body: cut(
      smooth([[-0.86, 0.2], [-0.72, 0.4], [-0.42, 0.42], [-0.05, 0.31], [0.18, 0.38], [0.34, 0.62], [0.46, 0.92], [0.64, 1.12], [0.78, 1.1], [0.95, 0.94], [1.1, 0.74], [1.08, 0.63], [0.97, 0.62], [0.84, 0.74], [0.82, 0.62], [0.9, 0.38], [0.88, 0.08], [0.66, -0.17], [0.22, -0.25], [-0.18, -0.14], [-0.5, -0.17], [-0.84, -0.06]]),
    ),
    mane: brush([[0.18, 0.42], [0.29, 0.66], [0.41, 0.94], [0.56, 1.14], [0.68, 1.22]], [0.05, 0.075, 0.07, 0.06, 0.03], 0.03),
    ear: cut(smooth([[0.66, 1.12], [0.7, 1.32], [0.77, 1.12]])),
    eye: disc(0.85, 0.94, 0.028, 0.05),
    strap: [brush([[0.68, 1.06], [0.8, 0.92], [0.86, 0.76]], [0.018, 0.018, 0.018], 0.04), brush([[0.3, 0.36], [0.5, 0.2], [0.8, 0.22]], [0.028, 0.03, 0.028], 0.04), brush([[0.06, 0.32], [0.1, 0.05], [0.05, -0.1]], [0.03, 0.03, 0.03], 0.04), brush([[-0.86, 0.12], [-0.4, 0.14], [0.08, 0.1]], [0.02, 0.022, 0.02], 0.04)],
    saddle: cut(smooth([[-0.18, 0.4], [0.16, 0.42], [0.2, 0.16], [0, 0.1], [-0.2, 0.16]]), 0.03),
    tail: brush([[0, 0], [-0.22, 0.12], [-0.42, -0.04], [-0.44, -0.34], [-0.36, -0.56]], [0.045, 0.07, 0.075, 0.06, 0.012]),
    plume: brush([[0.7, 1.24], [0.62, 1.44], [0.72, 1.6]], [0.02, 0.05, 0.008], 0.02),
  }))
  useFrame(() => {
    g.current!.position.y = Math.abs(Math.sin(clock.t * 5.2)) * 0.035
    tail.current!.rotation.z = Math.sin(clock.t * 2.6) * 0.14
  })
  return (
    <group ref={g}>
      <Leg at={[0.6, 0.05]} phase={0.3} hind={false} m={M.b} z={-0.04} clock={clock} />
      <Leg at={[-0.62, 0.08]} phase={Math.PI + 0.3} hind m={M.b} z={-0.04} clock={clock} />
      <mesh geometry={G.body} material={M.a} />
      <Leg at={[0.5, 0.02]} phase={Math.PI} hind={false} m={M.a} z={0.02} clock={clock} />
      <Leg at={[-0.66, 0.1]} phase={0} hind m={M.a} z={0.02} clock={clock} />
      <mesh ref={tail} geometry={G.tail} material={M.b} position={[-0.8, 0.3, 0.01]} />
      <mesh geometry={G.mane} material={M.b} />
      <mesh geometry={G.ear} material={M.a} />
      <mesh geometry={G.plume} material={M.b} />
      <mesh geometry={G.saddle} material={M.b} />
      <mesh geometry={G.eye} material={M.stone} />
      {G.strap.map((s, i) => (
        <mesh key={i} geometry={s} material={M.b} />
      ))}
    </group>
  )
}

function Person({ M, x, y, s = 1, rein = false }: { M: Mats; x: number; y: number; s?: number; rein?: boolean }) {
  const G = useGeo(() => ({
    robe: cut(smooth([[-0.24, 0], [-0.23, 0.3], [-0.14, 0.52], [0.02, 0.57], [0.15, 0.48], [0.22, 0.24], [0.27, 0]])),
    collar: brush([[-0.05, 0.56], [0.06, 0.4], [0.02, 0.2]], [0.012, 0.024, 0.02], 0.04),
    arm: rein ? brush([[-0.02, 0.44], [0.16, 0.26], [0.42, 0.34]], [0.075, 0.075, 0.035], 0.045) : brush([[0, 0.42], [0.14, 0.2], [0.28, 0.24]], [0.075, 0.08, 0.045], 0.045),
    head: cut(smooth([[-0.1, 0.66], [-0.1, 0.8], [0.0, 0.86], [0.1, 0.8], [0.14, 0.7], [0.08, 0.6], [-0.03, 0.57]])),
    // the tall official's cap, tied under the chin
    hat: cut(new THREE.Shape([[-0.14, 0.8], [0.12, 0.84], [0.1, 0.92], [-0.02, 1.02], [-0.16, 0.98]].map(([a, b]) => new THREE.Vector2(a, b))), 0.03),
  }))
  return (
    <group position={[x, y, 0]} scale={[s, s, 1]}>
      <mesh geometry={G.robe} material={M.a} />
      <mesh geometry={G.collar} material={M.stone} />
      <mesh geometry={G.arm} material={M.b} />
      <mesh geometry={G.head} material={M.a} />
      <mesh geometry={G.hat} material={M.b} />
    </group>
  )
}

function Carriage({ M, clock }: { M: Mats; clock: { t: number } }) {
  const wheel = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const G = useGeo(() => {
    const ring = new THREE.Shape().absarc(0, 0, 0.62, 0, Math.PI * 2)
    ring.holes.push(new THREE.Path().absarc(0, 0, 0.53, 0, Math.PI * 2))
    return {
      ring: cut(ring, 0.07),
      hub: disc(0, 0, 0.11, 0.08),
      pin: disc(0, 0, 0.045, 0.14),
      spoke: brush([[0, 0.08], [0, 0.32], [0, 0.55]], [0.03, 0.017, 0.024], 0.06),
      box: cut(smooth([[-0.72, 0.1], [-0.76, 0.42], [-0.66, 0.5], [-0.58, 0.2], [0.5, 0.18], [0.62, 0.44], [0.7, 0.4], [0.64, 0.04], [0, -0.02], [-0.6, 0]]), 0.02),
      rail: brush([[-0.6, 0.34], [-0.2, 0.3], [0.56, 0.32]], [0.02, 0.018, 0.02], 0.02),
      shaft: brush([[0.4, 0.02], [1.0, 0.1], [1.6, 0.36], [2.05, 0.5]], [0.04, 0.034, 0.03, 0.026], 0.055),
      pole: brush([[-0.08, 0.1], [-0.08, 0.9], [-0.08, 1.52]], [0.024, 0.02, 0.022], -0.01),
      canopy: cut(smooth([[-0.96, 1.42], [-0.62, 1.62], [-0.08, 1.74], [0.46, 1.62], [0.82, 1.42], [0.44, 1.48], [-0.08, 1.54], [-0.58, 1.48]]), 0.03),
      knob: disc(-0.08, 1.79, 0.055, 0.03),
      tassel: brush([[0, 0], [-0.06, -0.14], [-0.02, -0.28]], [0.016, 0.034, 0.006]),
    }
  })
  useFrame(() => {
    wheel.current!.rotation.z = -clock.t * 1.9
    body.current!.position.y = Math.sin(clock.t * 10.4) * 0.008
  })
  return (
    <group>
      <group ref={body}>
        <mesh geometry={G.pole} material={M.b} />
        <mesh geometry={G.canopy} material={M.a} />
        <mesh geometry={G.knob} material={M.b} />
        {[-0.9, 0.76].map((x) => (
          <mesh key={x} geometry={G.tassel} material={M.b} position={[x, 1.42, 0.02]} />
        ))}
        <Person M={M} x={-0.38} y={0.14} s={1.08} />
        <Person M={M} x={0.24} y={0.12} s={1} rein />
        <mesh geometry={G.rail} material={M.b} />
        <mesh geometry={G.box} material={M.a} />
        <mesh geometry={G.shaft} material={M.b} />
      </group>
      <group ref={wheel} position={[0, -0.32, 0.02]}>
        <mesh geometry={G.ring} material={M.a} />
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i} geometry={G.spoke} material={M.a} rotation-z={(i / 14) * Math.PI * 2} />
        ))}
        <mesh geometry={G.hub} material={M.b} />
        <mesh geometry={G.pin} material={M.a} />
      </group>
    </group>
  )
}

function Bird({ M, x, y, s, phase, clock, flip = false }: { M: Mats; x: number; y: number; s: number; phase: number; clock: { t: number }; flip?: boolean }) {
  const g = useRef<THREE.Group>(null)
  const wing = useRef<THREE.Mesh>(null)
  const G = useGeo(() => ({
    body: cut(smooth([[-0.5, -0.02], [-0.2, 0.07], [0.12, 0.1], [0.3, 0.2], [0.44, 0.2], [0.6, 0.12], [0.44, 0.1], [0.32, -0.02], [0.05, -0.1], [-0.24, -0.08]])),
    tail: [0.16, 0, -0.16].map((a) => brush([[-0.42, 0], [-0.62, a * 0.6], [-0.86, a * 1.5]], [0.04, 0.045, 0.012])),
    wing: cut(smooth([[0.12, 0.02], [0.02, 0.3], [-0.16, 0.56], [-0.42, 0.66], [-0.34, 0.44], [-0.36, 0.3], [-0.24, 0.24], [-0.2, 0.06]]), 0.03),
  }))
  useFrame(() => {
    const a = clock.t * 1.1 + phase
    g.current!.position.set(x + Math.sin(a * 0.6) * 0.09, y + Math.sin(a) * 0.05, 0)
    wing.current!.scale.y = 0.72 + 0.4 * Math.sin(a * 3.1)
  })
  return (
    <group ref={g} scale={[flip ? -s : s, s, 1]}>
      {G.tail.map((t, i) => (
        <mesh key={i} geometry={t} material={M.b} />
      ))}
      <mesh geometry={G.body} material={M.a} />
      <mesh ref={wing} geometry={G.wing} material={M.b} />
    </group>
  )
}

function Fish({ M, x, clock, phase }: { M: Mats; x: number; clock: { t: number }; phase: number }) {
  const g = useRef<THREE.Group>(null)
  const G = useGeo(() => ({
    body: cut(smooth([[-0.42, 0], [-0.2, 0.12], [0.12, 0.15], [0.4, 0.05], [0.46, 0], [0.4, -0.05], [0.12, -0.13], [-0.2, -0.1]])),
    tail: cut(smooth([[-0.36, 0], [-0.6, 0.17], [-0.54, 0], [-0.6, -0.17]])),
    fin: cut(smooth([[-0.1, 0.12], [0.02, 0.24], [0.14, 0.14]])),
    gill: brush([[0.24, 0.11], [0.19, 0], [0.24, -0.09]], [0.012, 0.014, 0.012], 0.05),
    eye: disc(0.33, 0.03, 0.022, 0.05),
  }))
  useFrame(() => {
    g.current!.position.x = x + Math.sin(clock.t * 0.7 + phase) * 0.1
    g.current!.rotation.z = Math.sin(clock.t * 1.6 + phase) * 0.05
  })
  return (
    <group ref={g} position={[x, -1.86, 0]} scale={[0.92, 0.92, 1]}>
      <mesh geometry={G.tail} material={M.b} />
      <mesh geometry={G.fin} material={M.b} />
      <mesh geometry={G.body} material={M.a} />
      <mesh geometry={G.gill} material={M.stone} />
      <mesh geometry={G.eye} material={M.stone} />
    </group>
  )
}

const W = 3.55
function Slab({ M }: { M: Mats }) {
  const G = useGeo(() => {
    const bar = (x0: number, y0: number, x1: number, y1: number, z = 0) => cut(new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)]), z, 0.06)
    const drape = new THREE.Shape()
    drape.moveTo(0, 0)
    drape.lineTo(0.56, 0)
    drape.absarc(0.28, 0, 0.28, 0, Math.PI, true)
    const curl = (x: number, y: number, s: number, f: number) => {
      const p: P[] = []
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2.7
        const r = 0.04 + (1 - i / 16) * 0.2
        p.push([x + f * Math.cos(a) * r * s, y + Math.sin(a) * r * s])
      }
      return brush(p, [0.012, 0.03, 0.036, 0.04], 0, 0.06)
    }
    const crow = [
      cut(smooth([[-0.17, 0.0], [-0.02, 0.1], [0.1, 0.15], [0.2, 0.1], [0.1, 0.06], [0.03, -0.06], [-0.1, -0.08]]), 0.07),
      ...[-0.07, 0, 0.07].map((x) => brush([[x * 0.5, -0.05], [x, -0.13], [x * 1.2 + 0.03, -0.18]], [0.014, 0.01, 0.012], 0.07)),
    ]
    return {
      frame: [bar(-W, 2.3, W, 2.42), bar(-W, 1.72, W, 1.78), bar(-W, -1.54, W, -1.46), bar(-W, -2.36, W, -2.24), bar(-W, -2.24, -W + 0.1, 2.3), bar(W - 0.1, -2.24, W, 2.3)],
      drape: cut(drape, 0, 0.06),
      clouds: [curl(0.2, 0.78, 0.8, 1), curl(0.55, 0.84, 0.6, -1), curl(3.02, 0.12, 0.7, 1), curl(3.1, -0.28, 0.5, -1), curl(-3.05, 0.35, 0.7, 1), curl(-2.95, 0.78, 0.5, -1), brush([[-0.15, 0.6], [0.35, 0.56], [0.95, 0.66]], [0.008, 0.036, 0.008], 0, 0.06), brush([[2.75, -0.62], [3.0, -0.58], [3.3, -0.66]], [0.008, 0.034, 0.008], 0, 0.06)],
      sun: disc(2.85, 1.24, 0.33, 0, 0.05),
      crow,
    }
  })
  return (
    <group>
      <mesh material={M.stone} position-z={-0.2} receiveShadow castShadow>
        <boxGeometry args={[W * 2 + 0.34, 5.16, 0.4]} />
      </mesh>
      {G.frame.map((g, i) => (
        <mesh key={i} geometry={g} material={M.a} />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} geometry={G.drape} material={i % 2 ? M.a : M.b} position={[-W + 0.15 + i * 0.58, 2.3, 0]} />

      ))}
      {G.clouds.map((g, i) => (
        <mesh key={i} geometry={g} material={i % 2 ? M.b : M.a} />
      ))}
      <mesh geometry={G.sun} material={M.a} />
      {G.crow.map((g, i) => (
        <mesh key={i} geometry={g} material={M.stone} position={[2.83, 1.25, 0]} scale={[1.05, 1.05, 1]} />
      ))}
    </group>
  )
}

function Scene() {
  const M = useMats()
  const clock = useMemo(() => ({ t: 0.35 }), [])
  useFrame((_, dt) => {
    if (!POSTER) clock.t += Math.min(dt, 1 / 30)
  }, -0.5)
  return (
    <>
      <Slab M={M} />
      <group position={[-1.32, -0.42, 0]}>
        <Carriage M={M} clock={clock} />
      </group>
      <group position={[1.32, -0.46, 0.0]} scale={[1.06, 1.06, 1]}>
        <Horse M={M} clock={clock} />
      </group>
      <Bird M={M} x={0.45} y={1.3} s={0.62} phase={0} clock={clock} />
      <Bird M={M} x={-2.35} y={1.32} s={0.55} phase={2} clock={clock} />
      <Bird M={M} x={-3.0} y={-0.45} s={0.42} phase={4} clock={clock} />
      {[-2.7, -1.35, 0, 1.35, 2.7].map((x, i) => (
        <Fish key={x} M={M} x={x} phase={i * 1.3} clock={clock} />
      ))}
    </>
  )
}

export default function InkRubbing() {
  const fx = useMemo(createRubbingEffect, [])
  const [mode, setMode] = useState<RubbingMode>('wujin')
  const [wear, setWear] = useState(0.4)
  useEffect(() => {
    if (POSTER) restartRubbing(fx, 1.05)
  }, [fx])
  useEffect(() => setRubbingMode(fx, mode), [fx, mode])
  useEffect(() => setRubbingWear(fx, wear), [fx, wear])
  return (
    <StylePage
      fx={fx}
      background={rubbingMeta.background}
      soft="#ece6d8"
      accent="#a8261b"
      modes={rubbingModes}
      mode={mode}
      onMode={(m) => {
        // another ink means another sheet
        setMode(m)
        restartRubbing(fx)
      }}
      param={{ label: '石面', items: [{ value: 0, label: '新刻' }, { value: 0.4, label: '旧石' }, { value: 0.95, label: '残碑' }], value: wear, onChange: setWear }}
      kicker="拓片 · 车马出行"
      title={
        <>
          把石头上的画
          <br />
          请到纸上
        </>
      }
      text="湿纸覆在石刻上，拓包蘸墨，一下一下扑。凸起处吃墨变黑，刻线凹下去就留白，石头上的坑和裂纹也一起印了下来。"
      note={NOTE[mode]}
      hint="拖动转动石板"
      camera={{ y: 0.05, z: 15.6, look: 0, posterZ: 11, phone: 1.24 }}
      lights={
        <>
          <ambientLight intensity={1.1} />
          <directionalLight position={[-3, 5, 7]} intensity={1.7} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0005} />
        </>
      }
    >
      {(spin) => (
        <Turntable spin={spin} speed={0.18} sway={0.13}>
          <Scene />
        </Turntable>
      )}
    </StylePage>
  )
}
