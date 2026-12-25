import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { createFeltEffect, feltMeta, feltModes, setFeltFuzz, setFeltMode, type FeltMode } from './effects/felt'
import { StylePage, Turntable } from './StylePage'

/* 羊毛毡 showcase — counting sheep: they trot in, hop the fence one after another, and trot off. */

const NOTE: Record<FeltMode, string> = {
  needle: '一针针戳紧，越戳越结实，边上总有几根毛不听话',
  patch: '整片毛毡剪出形状，再沿边走一圈线',
  natural: '不染色，只用羊身上本来的颜色',
}
const M = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1 })
const HERD = 4
const SPAN = 9.2
const LAP = 7.6 // seconds from one side to the other

function useStuff() {
  return useMemo(() => {
    const ball = new THREE.SphereGeometry(1, 28, 20)
    // a fleece: overlapping balls on an egg
    const curls: [number, number, number, number][] = [[0, 0, 0, 0.62]]
    for (let i = 0; i < 22; i++) {
      const y = 1 - ((i + 0.5) / 22) * 2
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.39996
      curls.push([Math.cos(a) * r * 0.62, y * 0.4, Math.sin(a) * r * 0.42, 0.25 + 0.05 * Math.sin(i * 5)])
    }
    return { ball, curls, wool: M('#f7efe2'), wool2: M('#e8d2c4'), dark: M('#4a3f45'), pink: M('#eba79c'), eye: M('#fffaf0'), wood: M('#c98a5e'), wood2: M('#b0744c'), leg: new THREE.CapsuleGeometry(0.07, 0.3, 6, 12).translate(0, -0.18, 0) }
  }, [])
}
type Stuff = ReturnType<typeof useStuff>

function Sheep({ S, i, clock }: { S: Stuff; i: number; clock: { t: number } }) {
  const g = useRef<THREE.Group>(null)
  const legs = useRef<(THREE.Mesh | null)[]>([])
  const head = useRef<THREE.Group>(null)
  const dark = i === 2
  useFrame(() => {
    const u = (((clock.t / LAP + i / HERD) % 1) + 1) % 1
    const x = (u - 0.5) * SPAN
    // the leap over the fence at x = 0
    const j = Math.min(1, Math.max(0, (x + 1.15) / 2.3))
    const up = 4 * j * (1 - j)
    const air = j > 0 && j < 1
    const step = clock.t * 9 + i * 2
    const o = g.current!
    o.position.set(x, 0.72 + up * 1.28 + (air ? 0 : Math.abs(Math.sin(step)) * 0.07), 0.15 + Math.sin(i * 2.1) * 0.12)
    o.rotation.z = air ? (0.5 - j) * 0.9 : Math.sin(step) * 0.04
    const edge = Math.min(1, Math.min(u, 1 - u) / 0.07)
    o.scale.setScalar(Math.max(0.001, edge * edge * (3 - 2 * edge)) * 0.92)
    legs.current.forEach((l, k) => {
      if (l) l.rotation.z = air ? (k < 2 ? 1.0 - j * 1.1 : -0.9 + (1 - j) * 0.2 + j * 0.9) : Math.sin(step + (k % 2 ? Math.PI : 0) + (k > 1 ? 1.2 : 0)) * 0.6
    })
    head.current!.rotation.z = air ? 0.25 - j * 0.5 : Math.sin(step * 0.5) * 0.08
  })
  return (
    <group ref={g}>
      {S.curls.map(([x, y, z, r], k) => (
        <mesh key={k} geometry={S.ball} material={dark ? S.dark : k % 5 === 3 ? S.wool2 : S.wool} position={[x, y, z]} scale={k ? r : [0.72, 0.5, 0.52]} castShadow receiveShadow />
      ))}
      {[[0.38, 0.2], [0.34, -0.2], [-0.38, 0.2], [-0.34, -0.2]].map(([x, z], k) => (
        <mesh key={k} ref={(m) => void (legs.current[k] = m)} geometry={S.leg} material={dark ? S.wool2 : S.dark} position={[x, -0.34, z]} castShadow />
      ))}
      <group ref={head} position={[0.78, 0.24, 0]} scale={1.28}>
        <mesh geometry={S.ball} material={dark ? S.wool2 : S.dark} position={[0.1, 0, 0]} rotation-z={-0.5} scale={[0.3, 0.22, 0.21]} castShadow />
        {[-0.14, 0, 0.14].map((z) => (
          <mesh key={z} geometry={S.ball} material={dark ? S.dark : S.wool} position={[-0.02, 0.2, z]} scale={z ? 0.13 : 0.16} castShadow />
        ))}
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh geometry={S.ball} material={dark ? S.wool2 : S.dark} position={[-0.04, 0.06, s * 0.27]} rotation={[s * 0.5, 0, 0.3]} scale={[0.08, 0.05, 0.15]} castShadow />
            <mesh geometry={S.ball} material={S.eye} position={[0.18, 0.06, s * 0.165]} scale={[0.075, 0.08, 0.035]} />
            <mesh geometry={S.ball} material={dark ? S.dark : S.dark} position={[0.205, 0.055, s * 0.194]} scale={0.036} />
            <mesh geometry={S.ball} material={S.pink} position={[0.24, -0.06, s * 0.14]} scale={[0.05, 0.035, 0.03]} />
          </group>
        ))}
      </group>
      <mesh geometry={S.ball} material={dark ? S.dark : S.wool} position={[-0.88, 0.1, 0]} scale={0.14} castShadow />
    </group>
  )
}

function Fields({ S, clock }: { S: Stuff; clock: { t: number } }) {
  const sky = useRef<THREE.Group>(null)
  const zed = useRef<(THREE.Group | null)[]>([])
  const G = useMemo(() => {
    const hill = (f: (x: number) => number, w: number) => {
      const s = new THREE.Shape()
      s.moveTo(-w, -0.7)
      for (let i = 0; i <= 60; i++) {
        const x = -w + (2 * w * i) / 60
        s.lineTo(x, f(x))
      }
      s.lineTo(w, -0.7)
      return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 4 })
    }
    const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin((i / 10) * Math.PI * 2), Math.cos((i / 10) * Math.PI * 2)).multiplyScalar(i % 2 ? 0.48 : 1)))
    const moon = new THREE.Shape(new THREE.CatmullRomCurve3([[0.16, 0.96], [-0.5, 0.84], [-0.94, 0.2], [-0.86, -0.46], [-0.3, -0.94], [0.36, -0.92], [-0.12, -0.52], [-0.26, 0.04], [-0.14, 0.58]].map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(60).map((p) => new THREE.Vector2(p.x, p.y)))
    const puffy = { depth: 0.12, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 5 }
    return {
      back: hill((x) => 0.75 + 0.5 * Math.sin(x * 0.7 + 0.6) + 0.18 * Math.sin(x * 1.7), 4.6),
      mid: hill((x) => 0.18 + 0.34 * Math.sin(x * 0.8 + 2.6), 4.7),
      ground: new THREE.CylinderGeometry(4.9, 5.0, 0.4, 80).scale(1, 1, 0.42),
      star: new THREE.ExtrudeGeometry(star, puffy),
      moon: new THREE.ExtrudeGeometry(moon, puffy),
      sage: M('#8fb39a'),
      moss: M('#6f9a84'),
      grass: M('#a9c48f'),
      gold: M('#f0c36a'),
      cloud: M('#f4f1ea'),
      coral: M('#e58a76'),
      blue: M('#7f9fbd'),
    }
  }, [])
  useFrame(() => {
    sky.current!.children.forEach((c, i) => (c.position.y = c.userData.y + Math.sin(clock.t * 0.8 + i * 1.7) * 0.07))
    zed.current.forEach((z, i) => {
      if (!z) return
      const u = (clock.t * 0.13 + i / 2) % 1
      z.position.set(2.7 + u * 0.9 + Math.sin(u * 7) * 0.1, 3.45 + u * 1.7, -1.2)
      z.scale.setScalar((1.2 + u * 0.9) * Math.min(1, Math.min(u, 1 - u) * 6))
    })
  })
  const puff = (p: [number, number, number], s: number, key: number) => (
    <group key={key} position={p} scale={s} userData={{ y: p[1] }}>
      {[[0, 0, 0.42], [0.46, -0.06, 0.32], [-0.46, -0.05, 0.34], [0.2, 0.2, 0.32], [-0.2, 0.18, 0.3]].map(([x, y, r], k) => (
        <mesh key={k} geometry={S.ball} material={G.cloud} position={[x, y, 0]} scale={[r, r * 0.92, r * 0.6]} castShadow />
      ))}
    </group>
  )
  const tree = (x: number, z: number, s: number, m: THREE.Material) => (
    <group key={x} position={[x, 0, z]} scale={s}>
      <mesh material={S.wood} position-y={0.4} castShadow>
        <cylinderGeometry args={[0.09, 0.12, 0.9, 14]} />
      </mesh>
      <mesh geometry={S.ball} material={m} position-y={1.2} scale={[0.52, 0.66, 0.5]} castShadow receiveShadow />
      <mesh geometry={S.ball} material={m} position={[0.32, 0.95, 0.1]} scale={0.34} castShadow />
    </group>
  )
  return (
    <>
      <mesh geometry={G.ground} material={G.grass} position={[0, -0.2, 0.3]} receiveShadow />
      <mesh geometry={G.back} material={G.sage} position={[0, 0.1, -1.9]} receiveShadow castShadow />
      <mesh geometry={G.mid} material={G.moss} position={[0, 0.1, -1.35]} receiveShadow castShadow />
      {tree(-3.3, -0.85, 1.15, G.coral)}
      {tree(3.4, -0.9, 1.0, G.gold)}
      {tree(-2.5, -1.0, 0.8, G.gold)}
      {/* the fence */}
      <group position={[0, 0, 0.1]}>
        {[-0.95, 0, 0.95].map((z) => (
          <mesh key={z} material={S.wood} position={[0, 0.48, z]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 1.05, 0.2]} />
          </mesh>
        ))}
        {[0.38, 0.74].map((y) => (
          <mesh key={y} material={S.wood2} position={[0.03, y, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.13, 0.17, 2.3]} />
          </mesh>
        ))}
      </group>
      {[[-1.9, 1.3, 0.14], [1.7, 1.45, 0.13], [2.7, 0.95, 0.12], [-3.1, 1.0, 0.13], [0.8, 1.7, 0.12]].map(([x, z, s], i) => (
        <group key={i} position={[x, 0.02, z]}>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} geometry={S.ball} material={i % 2 ? G.coral : G.cloud} position={[Math.cos(k * 1.2566) * s, 0.08, Math.sin(k * 1.2566) * s]} scale={[s * 0.72, s * 0.5, s * 0.72]} />
          ))}
          <mesh geometry={S.ball} material={G.gold} position-y={0.12} scale={s * 0.6} />
        </group>
      ))}
      <group ref={sky}>
        <mesh geometry={G.moon} material={G.gold} position={[2.15, 3.5, -1.5]} rotation-z={0.25} scale={0.8} userData={{ y: 3.5 }} castShadow />
        {[[-2.9, 3.7, 0.24], [-0.75, 4.35, 0.2], [0.75, 3.55, 0.16], [3.4, 4.6, 0.17], [-1.9, 2.75, 0.15]].map(([x, y, s], i) => (
          <mesh key={i} geometry={G.star} material={i % 2 ? G.cloud : G.gold} position={[x, y, -1.5]} rotation-z={i * 0.4} scale={[s, s, 0.6]} userData={{ y }} castShadow />
        ))}
        {puff([-1.75, 3.45, -1.5], 1.0, 1)}
        {puff([0.35, 2.75, -1.7], 0.75, 2)}
      </group>
      {[0, 1].map((i) => (
        <group key={i} ref={(g) => void (zed.current[i] = g)}>
          {[[0, 0.17, 0, 0.36], [0, 0, 0.75, 0.42], [0, -0.17, 0, 0.36]].map(([x, y, r, w], k) => (
            <mesh key={k} material={G.blue} position={[x, y, 0]} rotation-z={r}>
              <boxGeometry args={[w, 0.1, 0.1]} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  )
}

function Scene({ onCount }: { onCount: (n: number) => void }) {
  const S = useStuff()
  const clock = useMemo(() => ({ t: POSTER ? LAP * 0.49 : 1.2 }), [])
  const n = useRef(-1)
  useFrame((_, dt) => {
    if (!POSTER) clock.t += Math.min(dt, 1 / 30)
    // one more every time somebody clears the fence
    const c = Math.floor((clock.t / LAP) * HERD - 0.04 * HERD) + 1
    if (c !== n.current) {
      n.current = c
      onCount(c)
    }
  }, -0.5)
  return (
    <>
      <Fields S={S} clock={clock} />
      {Array.from({ length: HERD }, (_, i) => (
        <Sheep key={i} S={S} i={i} clock={clock} />
      ))}
    </>
  )
}

export default function NeedleFelt() {
  const fx = useMemo(createFeltEffect, [])
  const [mode, setMode] = useState<FeltMode>('needle')
  const [fuzz, setFuzz] = useState(1)
  const [count, setCount] = useState(0)
  useEffect(() => setFeltMode(fx, mode), [fx, mode])
  useEffect(() => setFeltFuzz(fx, fuzz), [fx, fuzz])
  return (
    <StylePage
      fx={fx}
      background={feltMeta.background}
      soft="#d3e0de"
      accent="#d97c68"
      modes={feltModes}
      mode={mode}
      onMode={setMode}
      param={{ label: '毛长', items: [{ value: 0.6, label: '短' }, { value: 1, label: '中' }, { value: 1.5, label: '长' }], value: fuzz, onChange: setFuzz }}
      kicker={`羊毛毡 · 数到第 ${Math.max(1, count)} 只`}
      title={
        <>
          数着数着，
          <br />
          就想睡了
        </>
      }
      text="整个画面由一根根弯曲的羊毛纤维铺成，每根只认自己根部的颜色，伸到别人地盘上，边缘就毛茸茸的。"
      note={NOTE[mode]}
      hint="拖动转动画面"
      camera={{ y: 3.1, z: 17, look: 2.15, posterZ: 13.6, phone: 1.18 }}
      lights={
        <>
          <ambientLight intensity={0.95} />
          <hemisphereLight args={['#ffffff', '#cdb8a4', 0.9]} />
          <directionalLight position={[-4, 7, 6]} intensity={1.9} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-4} shadow-bias={-0.0005} />
        </>
      }
    >
      {(spin) => (
        <Turntable spin={spin} speed={0.17} sway={0.2} start={-0.32}>
          <Scene onCount={setCount} />
        </Turntable>
      )}
    </StylePage>
  )
}
