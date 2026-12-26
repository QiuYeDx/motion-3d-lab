import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, animate, motion, useMotionValue, useSpring, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { STUDIO, type Softbox } from './studioEnv'
import { useStagedStudio } from './stagedStudio'
import { AXIS, B, BAL, C, DEG, DIAL_R, E5, F4, MOD, PAL, ROLLER, STONES, T3, TEETH, dial, escapeWheel, finger, forkShape, gear, hull, perlage, pose, solid, spiral, stripes, type Angles, type P2 } from './watchParts'

/*
 * 机械机芯 — one number drives everything: how many beats have passed since midnight. watchParts.ts turns it into the
 * angle of every wheel through the real tooth counts, so the small seconds and the hands come out right by themselves.
 * In slow motion the clock simply counts beats more slowly; going back to real time it hurries until it has caught up.
 */

type Speed = 'real' | 'slow' | 'fast'
const SPEEDS: { value: Speed; label: string }[] = [
  { value: 'real', label: '实时' },
  { value: 'slow', label: '慢放' },
  { value: 'fast', label: '快进' },
]
const RATE: Record<Speed, number> = { real: 1, slow: 1 / 22, fast: 240 }
const SPEED_NOTE: Record<Speed, string> = {
  real: '每秒五下，走的就是现在的时间',
  slow: '慢了 22 倍：看红宝石怎样放过一个齿，再卡住下一个',
  fast: '一秒走四分钟，看得见中心轮在转了',
}
type Part = 'barrel' | 'centre' | 'third' | 'fourth' | 'escape' | 'fork' | 'balance' | 'spring' | 'bridge' | 'plate' | 'crown' | 'dial'
const PARTS: Record<Part, [string, string]> = {
  barrel: ['发条盒', '里面盘着一条拧紧的钢带，整块表的力气都从这儿来。六小时才转一圈'],
  centre: ['中心轮', '一小时转一圈，分针就插在它的轴上'],
  third: ['过轮', '不指示任何东西，只负责把速度再提七倍多'],
  fourth: ['秒轮', '一分钟一圈，轴的另一头装着小秒针'],
  escape: ['擒纵轮', '十五个齿，嘀嗒两声才放过一个'],
  fork: ['擒纵叉', '两块红宝石轮流卡住擒纵轮。你听见的嘀嗒声就是它'],
  balance: ['摆轮', '每一下都要转大半圈再回来，不管幅度大小，用时都一样'],
  spring: ['游丝', '比头发还细，一张一收，把摆轮拉回来'],
  bridge: ['夹板', '压住齿轮的上轴。表面的条纹是打磨出来的，光一转就流动'],
  plate: ['主夹板', '所有零件都站在它上面，鱼鳞纹一圈一圈磨满'],
  crown: ['表冠', '每天拧一拧，把发条重新上紧'],
  dial: ['表盘', '左边的小圈是秒针。时间和你电脑上的一样'],
}
type Ctl = { rate: MotionValue<number>; speed: Speed; open: MotionValue<number>; flip: MotionValue<number>; spin: MotionValue<number>; tilt: MotionValue<number> }

const ENV: Softbox[] = [
  ...STUDIO,
  { pos: [0, 9, -2], size: [12, 5], intensity: 1.5 },
  { pos: [-7, 5, -5], size: [5, 5], intensity: 1.1, color: '#cfe0ff' },
  { pos: [8, 5, -3], size: [4, 7], intensity: 1.0, color: '#ffe2bd' },
  { pos: [0, 5.5, -10], size: [24, 6], intensity: 0.9, color: '#f3f0ff' },
  { pos: [0, 3, 12], size: [26, 9], intensity: 0.7, color: '#e9edff' },
  { pos: [12, 1, 0], size: [20, 6], intensity: 0.5, color: '#ffe9cf' },
  { pos: [-12, 1, 0], size: [20, 6], intensity: 0.5, color: '#dbe6ff' },
]
/** how far each layer moves when the watch is taken apart */
const LAYER = { hands: -3.3, dial: -2.5, plate: -1.25, barrel: -0.6, centre: 0.1, third: -0.1, fourth: 0.45, escape: 0.2, fork: 0.62, bridge: 1.35, balance: 1.75, cock: 2.35 }
type Layer = keyof typeof LAYER

const secondsNow = () => {
  const d = new Date()
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000
}

function Movement({ ctl, onPick }: { ctl: Ctl; onPick: (p: Part) => void }) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const layers = useRef<Partial<Record<Layer, THREE.Group | null>>>({})
  const turn = useRef<Record<string, THREE.Object3D | null>>({})
  useStagedStudio(root, () => {}, ENV)
  const S = useMemo(() => {
    const metal = (color: string, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, ...extra })
    const st = stripes()
    const pl = perlage()
    const hair = spiral(620, 0.05)
    const main = spiral(420, 0.1)
    main.set(0.2, 0.98, 9, 0, 0, 0.8)
    const rimShape = new THREE.Shape().absarc(0, 0, 1.05, 0, Math.PI * 2, false)
    rimShape.holes.push(new THREE.Path().absarc(0, 0, 0.92, 0, Math.PI * 2, true))
    const plate = new THREE.Shape().absarc(0, 0, 2.94, 0, Math.PI * 2, false)
    for (const [x, y, r] of [[BAL[0], BAL[1], 0.36], [-2.15, -0.95, 0.34], [0.5, 2.25, 0.3]]) plate.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true))
    const drum = new THREE.Shape().absarc(0, 0, 1.04, 0, Math.PI * 2, false)
    drum.holes.push(new THREE.Path().absarc(0, 0, 1.0, 0, Math.PI * 2, true))
    const hand = (l: number, w: number, tail: number) => {
      // a Breguet hand: thin blade with an open moon near the tip
      const s = new THREE.Shape()
      const m = l * 0.72
      const q = w * 2.6
      s.moveTo(-w * 0.55, -tail)
      s.lineTo(w * 0.55, -tail)
      s.lineTo(w * 0.42, m - q * 0.9)
      s.absarc(0, m, q, -1.2, Math.PI / 2 - 0.25, false)
      s.lineTo(0, l)
      s.absarc(0, m, q, Math.PI / 2 + 0.25, Math.PI + 1.2, false)
      s.lineTo(-w * 0.42, m - q * 0.9)
      s.holes.push(new THREE.Path().absarc(w * 0.35, m, q * 0.62, 0, Math.PI * 2, true))
      return solid(s, 0.028, 0, 24)
    }
    const thin = new THREE.Shape([new THREE.Vector2(-0.022, -0.2), new THREE.Vector2(0.022, -0.2), new THREE.Vector2(0.008, 0.66), new THREE.Vector2(-0.008, 0.66)])
    return {
      brass: metal('#dcaa55', 0.28),
      gold: metal('#e6b765', 0.2),
      steel: metal('#cfd3da', 0.2),
      dark: metal('#7e838d', 0.3),
      nickel: metal('#dcdee3', 0.3, { map: st }),
      floor: metal('#a8a49d', 0.4, { map: pl }),
      blue: metal('#2b57d9', 0.24),
      hair: metal('#3d6bf0', 0.3, { side: THREE.DoubleSide }),
      springSteel: metal('#b9bec8', 0.3, { side: THREE.DoubleSide }),
      ruby: new THREE.MeshStandardMaterial({ color: '#e0103f', roughness: 0.08, metalness: 0.1, emissive: '#7a0018', emissiveIntensity: 0.32 }),
      enamel: new THREE.MeshStandardMaterial({ map: dial(), roughness: 0.28 }),
      slot: new THREE.MeshStandardMaterial({ color: '#0b0d12', roughness: 0.8 }),
      hairG: hair,
      mainG: main,
      G: {
        plate: solid(plate, 0.14, 0.012, 96),
        barrel: gear(TEETH.barrel, MOD.M1, 0.05, 0, 0, 0),
        drum: solid(drum, 0.17, 0.006, 64),
        cp: gear(TEETH.cp, MOD.M1, 0.1),
        centre: gear(TEETH.centre, MOD.M2, 0.045, 5, 0.17),
        tp: gear(TEETH.tp, MOD.M2, 0.12),
        third: gear(TEETH.third, MOD.M3, 0.04, 5, 0.14),
        fp: gear(TEETH.fp, MOD.M3, 0.12),
        fourth: gear(TEETH.fourth, MOD.M4, 0.036, 5, 0.12),
        ep: gear(TEETH.ep, MOD.M4, 0.12),
        escape: escapeWheel(),
        fork: forkShape(),
        rim: solid(rimShape, 0.1, 0.014, 96),
        roller: solid(new THREE.Shape().absarc(0, 0, ROLLER + 0.07, 0, Math.PI * 2, false), 0.03, 0.005, 40),
        barrelBridge: solid(hull([[B[0], B[1], 1.16], [C[0], C[1], 0.28]], [[B[0], B[1], 0.86]]), 0.1, 0.018, 64),
        f3: solid(finger(T3, 0.2, [0.98, 2.32], 0.3, 0.075), 0.1, 0.018),
        f4: solid(finger(F4, 0.2, [2.5, 0.72], 0.3, 0.075), 0.1, 0.018),
        f5: solid(finger(E5, 0.18, [2.42, -0.92], 0.28, 0.07), 0.1, 0.018),
        cock: solid(finger(BAL, 0.2, [-1.72, -1.72], 0.42, 0.1), 0.11, 0.02),
        cylinder: new THREE.CylinderGeometry(1, 1, 1, 40),
        ball: new THREE.SphereGeometry(1, 24, 16),
        box: new THREE.BoxGeometry(1, 1, 1),
        dome: new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        ring: new THREE.TorusGeometry(1, 0.16, 12, 48).rotateX(Math.PI / 2),
        band: new THREE.LatheGeometry([[2.98, -0.42], [3.12, -0.4], [3.2, -0.2], [3.2, 0.3], [3.12, 0.46], [3.0, 0.48], [2.97, 0.42], [2.97, -0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 160),
        crown: (() => {
          const s = new THREE.Shape()
          for (let i = 0; i < 120; i++) {
            const r = 0.27 + (i % 4 < 2 ? 0.022 : 0)
            const a = (i / 120) * Math.PI * 2
            if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
            else s.moveTo(r, 0)
          }
          return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 3 }).rotateY(-Math.PI / 2)
        })(),
        hour: hand(1.42, 0.075, 0.3),
        minute: hand(2.3, 0.062, 0.36),
        second: solid(thin, 0.02),
      },
      a: { barrel: 0, centre: 0, third: 0, fourth: 0, escape: 0, fork: 0, balance: 0 } as Angles,
      sec: secondsNow(),
      phase: 0,
      t: 0,
    }
  }, [])

  useFrame(({ camera, size }, raw) => {
    const dt = Math.min(raw, 1 / 20)
    S.t += dt
    if (POSTER) S.sec = 10 * 3600 + 8 * 60 + 36.13
    else {
      S.sec += dt * ctl.rate.get()
      if (ctl.speed === 'real') {
        // hurry (or hold back) until it shows the right time again
        const now = secondsNow()
        let gap = now - S.sec
        if (gap > 43200) gap -= 86400
        if (gap < -43200) gap += 86400
        if (Math.abs(gap) > 0.02) S.sec += gap * Math.min(1, dt * (Math.abs(gap) > 0.5 ? 3 : 1.2))
      }
      S.sec = ((S.sec % 86400) + 86400) % 86400
    }
    const beat = S.sec * 5
    // beyond real speed the balance would only strobe, so it keeps its own pace
    if (Math.abs(ctl.rate.get()) > 1.5) S.phase += dt * 5
    else S.phase = beat
    pose(beat, S.phase, S.a)
    const A = S.a
    const r = turn.current
    r.barrel!.rotation.y = A.barrel
    r.centre!.rotation.y = A.centre
    r.third!.rotation.y = A.third
    r.fourth!.rotation.y = A.fourth
    r.escape!.rotation.y = A.escape
    r.fork!.rotation.y = AXIS + A.fork
    r.balance!.rotation.y = AXIS + Math.PI + A.balance
    S.hairG.set(0.12, 0.66, 11, 170 * DEG, A.balance)
    // seen from the back, clockwise on the dial runs the other way
    r.minute!.rotation.y = (S.sec / 3600) * Math.PI * 2
    r.hour!.rotation.y = (S.sec / 43200) * Math.PI * 2
    r.second!.rotation.y = ((Math.floor(beat) / 5) % 60) * 6 * DEG

    const o = ctl.open.get()
    for (const k in LAYER) layers.current[k as Layer]!.position.y = LAYER[k as Layer] * o
    const f = ctl.flip.get()
    body.current!.rotation.z = f * Math.PI
    body.current!.position.y = Math.sin(Math.min(1, Math.max(0, f)) * Math.PI) * 1.2
    const mobile = size.width < 760
    const cam = camera as THREE.PerspectiveCamera
    const az = 0.32 * (1 - f) + ctl.spin.get() + (POSTER ? 0 : Math.sin(S.t * 0.22) * 0.1)
    const el = THREE.MathUtils.clamp(THREE.MathUtils.lerp(0.98, 0.5, o) + f * (1 - o) * 0.24 + ctl.tilt.get(), 0.08, 1.45)
    const fit = Math.max(1, (mobile ? 0.93 : 1.5) / (size.width / size.height))
    const d = THREE.MathUtils.lerp(POSTER ? 14.6 : 15.6, mobile ? 17.5 : 18.6, o) * fit
    cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
    cam.lookAt(0, 0.1, 0)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.18 * size.width, mobile && !POSTER ? 0.14 * size.height : 0, size.width, size.height)
  })

  const L = (k: Layer) => (g: THREE.Group | null) => void (layers.current[k] = g)
  const R = (k: string) => (g: THREE.Object3D | null) => void (turn.current[k] = g)
  const on = (p: Part) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      if (e.delta < 6) onPick(p)
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => (e.stopPropagation(), void (document.body.style.cursor = 'pointer')),
    onPointerOut: () => void (document.body.style.cursor = ''),
  })
  const at = (p: P2, y = 0): [number, number, number] => [p[0], y, -p[1]]
  const G = S.G
  const Arbor = ({ p, y0, y1, r = 0.035 }: { p: P2; y0: number; y1: number; r?: number }) => <mesh geometry={G.cylinder} material={S.steel} position={at(p, (y0 + y1) / 2)} scale={[r, y1 - y0, r]} />
  const Jewel = ({ p, y, r = 0.085 }: { p: P2; y: number; r?: number }) => (
    <group position={at(p, y)}>
      <mesh geometry={G.cylinder} material={S.gold} scale={[r * 1.45, 0.012, r * 1.45]} />
      <mesh geometry={G.dome} material={S.ruby} scale={[r, r * 0.4, r]} position-y={0.005} />
      <mesh geometry={G.cylinder} material={S.steel} scale={[r * 0.24, 0.03, r * 0.24]} position-y={r * 0.38} />
    </group>
  )
  const Screw = ({ p, y, r = 0.12, a = 0 }: { p: P2; y: number; r?: number; a?: number }) => (
    <group position={at(p, y)} rotation-y={a}>
      <mesh geometry={G.cylinder} material={S.blue} scale={[r, 0.05, r]} castShadow />
      <mesh geometry={G.box} material={S.slot} scale={[r * 1.8, 0.012, r * 0.26]} position-y={0.022} />
    </group>
  )
  const Post = ({ p, y0, y1, r }: { p: P2; y0: number; y1: number; r: number }) => <mesh geometry={G.cylinder} material={S.nickel} position={at(p, (y0 + y1) / 2)} scale={[r, y1 - y0, r]} castShadow />
  return (
    <group ref={root}>
      <group ref={body}>
        {/* case ring and main plate */}
        <group ref={L('plate')}>
          <mesh geometry={G.plate} material={S.floor} receiveShadow {...on('plate')} />
          <mesh geometry={G.band} material={S.steel} position-y={0.1} />
          <group {...on('crown')} position={[-3.2, 0.1, 0]}>
            <mesh geometry={G.crown} material={S.gold} />
            <mesh geometry={G.cylinder} material={S.steel} rotation-z={Math.PI / 2} scale={[0.1, 0.24, 0.1]} />
          </group>
          {([[-0.75, -2.55], [2.1, 1.75], [-2.55, 0.75], [1.35, -2.42]] as P2[]).map((p, i) => (
            <Screw key={i} p={p} y={0.16} r={0.1} a={i} />
          ))}
        </group>

        {/* going train */}
        <group ref={L('barrel')}>
          <group ref={R('barrel')} position={at(B, 0.17)} {...on('barrel')}>
            <mesh geometry={G.barrel} material={S.brass} castShadow receiveShadow />
            <mesh geometry={G.drum} material={S.brass} position-y={0.04} castShadow receiveShadow />
            <mesh geometry={S.mainG.g} material={S.springSteel} position-y={0.08} castShadow receiveShadow />
            <mesh geometry={G.cylinder} material={S.steel} scale={[0.2, 0.2, 0.2]} position-y={0.13} castShadow />
            <mesh geometry={G.box} material={S.slot} scale={[0.2, 0.012, 0.05]} position-y={0.231} />
          </group>
        </group>
        <group ref={L('centre')}>
          <Arbor p={C} y0={-0.42} y1={0.9} r={0.05} />
          <group ref={R('centre')} position={at(C)} {...on('centre')}>
            <mesh geometry={G.cp} material={S.steel} position-y={0.15} castShadow />
            <mesh geometry={G.centre} material={S.gold} position-y={0.54} castShadow receiveShadow />
            <mesh geometry={G.cylinder} material={S.steel} scale={[0.1, 0.07, 0.1]} position-y={0.58} />
          </group>
        </group>
        <group ref={L('third')}>
          <Arbor p={T3} y0={0.14} y1={0.86} />
          <group ref={R('third')} position={at(T3)} {...on('third')}>
            <mesh geometry={G.third} material={S.gold} position-y={0.38} castShadow receiveShadow />
            <mesh geometry={G.tp} material={S.steel} position-y={0.5} castShadow />
          </group>
        </group>
        <group ref={L('fourth')}>
          <Arbor p={F4} y0={-0.42} y1={0.86} />
          <group ref={R('fourth')} position={at(F4)} {...on('fourth')}>
            <mesh geometry={G.fp} material={S.steel} position-y={0.34} castShadow />
            <mesh geometry={G.fourth} material={S.gold} position-y={0.66} castShadow receiveShadow />
          </group>
        </group>
        <group ref={L('escape')}>
          <Arbor p={E5} y0={0.14} y1={0.86} r={0.026} />
          <group ref={R('escape')} position={at(E5)} {...on('escape')}>
            <mesh geometry={G.escape} material={S.steel} position-y={0.42} castShadow receiveShadow />
            <mesh geometry={G.ep} material={S.dark} position-y={0.6} castShadow />
          </group>
        </group>
        <group ref={L('fork')}>
          <group ref={R('fork')} position={at(PAL)} {...on('fork')}>
            <mesh geometry={G.fork} material={S.steel} position-y={0.42} castShadow receiveShadow />
            <mesh geometry={G.cylinder} material={S.dark} scale={[0.03, 0.3, 0.03]} position-y={0.42} />
            <mesh geometry={G.cylinder} material={S.gold} scale={[0.055, 0.02, 0.055]} position-y={0.48} />
            {STONES.map((s, i) => (
              <mesh key={i} geometry={G.box} material={S.ruby} position={at(s.at, 0.445)} rotation-y={s.turn} scale={[0.13, 0.062, 0.052]} castShadow />
            ))}
          </group>
        </group>

        {/* bridges */}
        <group ref={L('bridge')} {...on('bridge')}>
          <mesh geometry={G.barrelBridge} material={S.nickel} position-y={0.78} castShadow receiveShadow />
          {[G.f3, G.f4, G.f5].map((g, i) => (
            <mesh key={i} geometry={g} material={S.nickel} position-y={0.78} castShadow receiveShadow />
          ))}
          {([[0.98, 2.32], [2.5, 0.72], [2.42, -0.92]] as P2[]).map((p, i) => (
            <group key={i}>
              <Post p={p} y0={0.13} y1={0.8} r={0.22} />
              <Screw p={p} y={0.9} r={0.14} a={i * 1.1 + 0.4} />
            </group>
          ))}
          {([[-1.75, 1.56], [-1.62, 0.04], [-0.16, 1.32]] as P2[]).map((p, i) => (
            <Screw key={i} p={[B[0] + (p[0] - B[0]) * 1.0, B[1] + (p[1] - B[1]) * 1.0]} y={0.9} r={0.11} a={i * 0.9} />
          ))}
          <Jewel p={C} y={0.89} r={0.1} />
          <Jewel p={T3} y={0.89} />
          <Jewel p={F4} y={0.89} />
          <Jewel p={E5} y={0.89} r={0.075} />
        </group>

        {/* balance, hairspring, cock */}
        <group ref={L('balance')}>
          <group position={at(BAL)}>
            <group ref={R('balance')} {...on('balance')}>
              <mesh geometry={G.rim} material={S.gold} position-y={0.93} castShadow receiveShadow />
              {[0, 1, 2].map((i) => (
                <mesh key={i} geometry={G.box} material={S.gold} rotation-y={(i * Math.PI * 2) / 3} position={[Math.cos((i * Math.PI * 2) / 3) * 0.48, 0.965, -Math.sin((i * Math.PI * 2) / 3) * 0.48]} scale={[0.96, 0.05, 0.075]} castShadow />
              ))}
              {Array.from({ length: 12 }, (_, i) => {
                const a = ((i + 0.5) / 12) * Math.PI * 2
                return <mesh key={i} geometry={G.cylinder} material={i % 3 ? S.gold : S.blue} position={[Math.cos(a) * 1.075, 0.98, -Math.sin(a) * 1.075]} rotation={[0, a, Math.PI / 2]} scale={[0.036, 0.075, 0.036]} castShadow />
              })}
              <mesh geometry={G.cylinder} material={S.steel} scale={[0.035, 0.86, 0.035]} position-y={0.78} />
              <mesh geometry={G.cylinder} material={S.gold} scale={[0.12, 0.09, 0.12]} position-y={1.03} />
              <mesh geometry={G.roller} material={S.steel} position-y={0.56} castShadow />
              <mesh geometry={G.cylinder} material={S.ruby} position={[ROLLER, 0.49, 0]} scale={[0.03, 0.14, 0.03]} />
            </group>
            <mesh geometry={S.hairG.g} material={S.hair} position-y={1.06} castShadow frustumCulled={false} {...on('spring')} />
          </group>
        </group>
        <group ref={L('cock')} {...on('bridge')}>
          <mesh geometry={G.cock} material={S.nickel} position-y={1.17} castShadow receiveShadow />
          <Post p={[-1.72, -1.72]} y0={0.13} y1={1.19} r={0.36} />
          <Screw p={[-1.72, -1.72]} y={1.3} r={0.18} a={0.5} />
          <mesh geometry={G.ring} material={S.gold} position={at(BAL, 1.285)} scale={[0.15, 0.1, 0.15]} />
          <Jewel p={BAL} y={1.285} r={0.085} />
          {/* stud that holds the outer end of the hairspring */}
          <mesh geometry={G.cylinder} material={S.gold} position={[BAL[0] + Math.cos(170 * DEG) * 0.66, 1.12, -(BAL[1] + Math.sin(170 * DEG) * 0.66)]} scale={[0.035, 0.13, 0.035]} />
        </group>

        {/* the other side */}
        <group ref={L('dial')}>
          <mesh position-y={-0.27} rotation={[Math.PI / 2, 0, Math.PI]} material={S.enamel} receiveShadow {...on('dial')}>
            <circleGeometry args={[DIAL_R, 128]} />
          </mesh>
          <mesh geometry={G.cylinder} material={S.steel} position-y={-0.24} scale={[DIAL_R, 0.05, DIAL_R]} />
        </group>
        <group ref={L('hands')}>
          <group position-y={-0.33} rotation-x={0}>
            <group ref={R('hour')} position-y={-0.02}>
              <mesh geometry={G.hour} material={S.blue} castShadow />
            </group>
            <group ref={R('minute')} position-y={-0.08}>
              <mesh geometry={G.minute} material={S.blue} castShadow />
            </group>
            <mesh geometry={G.cylinder} material={S.blue} scale={[0.1, 0.14, 0.1]} position-y={-0.04} />
          </group>
          <group ref={R('second')} position={at(F4, -0.33)}>
            <mesh geometry={G.second} material={S.blue} castShadow />
            <mesh geometry={G.cylinder} material={S.blue} scale={[0.05, 0.05, 0.05]} />
          </group>
        </group>
      </group>
    </group>
  )
}

function Tell({ k, children }: { k: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div key={k} initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
        {children}
      </motion.div>
    </AnimatePresence>
  )
}

export default function WatchMovement() {
  const [speed, setSpeed] = useState<Speed>('real')
  const [open, setOpen] = useState(false)
  const [front, setFront] = useState(false)
  const [part, setPart] = useState<Part | null>(null)
  const rate = useMotionValue(1)
  const openTo = useMotionValue(0)
  const flipTo = useMotionValue(0)
  const spin = useMotionValue(0)
  const tilt = useMotionValue(0)
  const openS = useSpring(openTo, { stiffness: 60, damping: 17 })
  const flipS = useSpring(flipTo, { stiffness: 55, damping: 14 })
  const ctl = useMemo<Ctl>(() => ({ rate, speed: 'real', open: openS, flip: flipS, spin, tilt }), [rate, openS, flipS, spin, tilt])
  useEffect(() => {
    ctl.speed = speed
    const a = animate(rate, RATE[speed], { duration: speed === 'fast' ? 1.4 : 0.8, ease: [0.4, 0, 0.2, 1] })
    return () => a.stop()
  }, [speed, ctl, rate])
  useEffect(() => openTo.set(open ? 1 : 0), [open, openTo])
  useEffect(() => flipTo.set(front ? 1 : 0), [front, flipTo])
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const glide = useRef<{ stop: () => void } | null>(null)
  const up = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    glide.current = animate(spin, spin.get(), { type: 'inertia', velocity: spin.getVelocity(), power: 0.4, timeConstant: 500 })
    animate(tilt, Math.max(-0.4, Math.min(0.3, tilt.get())), { duration: 0.4 })
  }
  const note = part ? PARTS[part] : null
  return (
    <div
      className="stage wmv"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        glide.current?.stop()
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d?.id !== e.pointerId) return
        spin.set(spin.get() - (e.clientX - d.x) * 0.007)
        tilt.set(Math.max(-0.7, Math.min(0.5, tilt.get() + (e.clientY - d.y) * 0.004)))
        d.x = e.clientX
        d.y = e.clientY
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={up}
    >
      <style>{css}</style>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 27, near: 1, far: 80 }} gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}>
        <directionalLight position={[-4, 9, -3]} intensity={1.35} color="#fff4e2" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4.4} shadow-camera-right={4.4} shadow-camera-top={4.4} shadow-camera-bottom={-4.4} shadow-camera-near={2} shadow-camera-far={20} shadow-bias={-0.0005} shadow-normalBias={0.012} shadow-radius={2.5} />
        <directionalLight position={[5, 4, 9]} intensity={0.7} color="#dfe8ff" />
        <Movement ctl={ctl} onPick={setPart} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            嘀嗒声
            <br />
            是怎么来的
          </h1>
          <p className="wmv-text">发条想一口气转完，擒纵叉不让：每次只放过半个齿。摆轮来回一趟，齿轮走一小格，秒针跳五分之一秒。</p>
          <div className="wmv-tell">
            <Tell k={part ?? speed}>
              {note ? (
                <>
                  <b>{note[0]}</b>
                  <p>{note[1]}</p>
                </>
              ) : (
                <p>{SPEED_NOTE[speed]}</p>
              )}
            </Tell>
          </div>
        </motion.div>
        <div className="dock">
          <Seg
            items={SPEEDS}
            value={speed}
            onChange={(s) => {
              setPart(null)
              setSpeed(s)
            }}
          />
          <span className="dock-sep" />
          <button className="seg" aria-pressed={open} onClick={() => setOpen((x) => !x)}>
            {open && <motion.span layoutId="wmv-open" className="seg-bg" />}
            <span>拆开</span>
          </button>
          <button className="seg" aria-pressed={front} onClick={() => setFront((x) => !x)}>
            {front && <motion.span layoutId="wmv-front" className="seg-bg" />}
            <span>看正面</span>
          </button>
        </div>
        <p className="hint">拖动旋转 · 点零件看它管什么</p>
      </div>
    </div>
  )
}
const css = `
.wmv { background: radial-gradient(90% 80% at 66% 46%, #2a3040 0%, #171b25 48%, #0d0f15 100%); --soft-bg: #12151d; cursor: grab; touch-action: none; }
.wmv:active { cursor: grabbing; }
.wmv canvas { display: block; }
.wmv .hero-copy { width: min(390px, calc(100% - 48px)); pointer-events: none; }
.wmv-tell { min-height: 104px; margin-top: 26px; }
.wmv-tell b { display: block; font: 600 19px/1.3 var(--display); color: #f0c479; }
.wmv-tell p { margin-top: 0; font-size: 14px; line-height: 1.7; color: var(--fg); }
.wmv-tell b + p { margin-top: 6px; }
@media (max-width: 760px) {
  .wmv .hero-copy h1 { font-size: 30px; }
  .wmv .hero-copy h1 br, .wmv-text { display: none; }
  .wmv-tell { margin-top: 12px; min-height: 76px; }
}
`
