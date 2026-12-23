import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { createDunhuangEffect, dunhuangMeta, dunhuangModes, setDunhuangAge, setDunhuangMode, type DunhuangMode } from './effects/dunhuang'
import { StylePage, Turntable } from './StylePage'

/* 敦煌壁画 showcase — the nine-coloured deer (莫高窟 257 窟) before a nimbus, ribbons in the wind, layered hills. */

const NOTE: Record<DunhuangMode, string> = {
  tang: '石青石绿配朱砂，层层叠晕',
  wei: '土红作底，用色更沉，轮廓更硬',
  line: '只剩起稿的线，像画工的粉本',
}
const M = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide })

function Ribbon({ color, seed, from }: { color: string; seed: number; from: [number, number, number] }) {
  const N = 60
  const t = useRef(seed)
  const S = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)
    pos.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', pos)
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3))
    const idx: number[] = []
    for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    g.setIndex(idx)
    return { g, pos, mat: M(color) }
  }, [color])
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const a = u * 7.5 - t.current * 1.5 + seed
      const x = from[0] - u * 3.1 + Math.sin(a) * 0.16 * u
      const y = from[1] + u * (0.55 + seed * 0.22) + Math.sin(a * 0.8) * 0.36 * u
      const z = from[2] + Math.cos(a * 0.9) * 0.3 * u
      const w = 0.13 * (1 - 0.55 * u)
      const tw = Math.sin(a * 0.9 + 0.7) * 0.8
      S.pos.setXYZ(i * 2, x, y - w * Math.cos(tw), z - w * Math.sin(tw))
      S.pos.setXYZ(i * 2 + 1, x, y + w * Math.cos(tw), z + w * Math.sin(tw))
    }
    S.pos.needsUpdate = true
    S.g.computeVertexNormals()
  })
  return <mesh geometry={S.g} material={S.mat} frustumCulled={false} castShadow />
}

function Deer() {
  const head = useRef<THREE.Group>(null)
  const t = useRef(0)
  const G = useMemo(() => {
    const v = (p: number[][]) => new THREE.CatmullRomCurve3(p.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
    const tube = (p: number[][], r: number) => new THREE.TubeGeometry(v(p), 20, r, 8)
    return {
      white: M('#f3ead8'),
      red: M('#b8452e'),
      dark: M('#3a2a26'),
      spots: ['#3f8f80', '#c0482e', '#2f669c', '#d8a545', '#4f9a78', '#a03c50', '#3a7ba0', '#c9793a', '#6a5a86'].map(M),
      antler: [tube([[0, 0, 0], [-0.1, 0.35, 0.02], [0.02, 0.75, 0.1], [0.2, 1.0, 0.16]], 0.036), tube([[-0.08, 0.28, 0.02], [0.14, 0.42, 0.05], [0.26, 0.62, 0.1]], 0.028), tube([[-0.03, 0.6, 0.06], [-0.2, 0.78, 0.1], [-0.2, 0.98, 0.16]], 0.026)],
      back: tube([[-0.98, 0.18, 0], [-0.4, 0.4, 0], [0.3, 0.38, 0], [0.72, 0.62, 0], [0.98, 1.12, 0]], 0.045),
    }
  }, [])
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    head.current!.rotation.z = Math.sin(t.current * 0.7) * 0.07
    head.current!.rotation.y = Math.sin(t.current * 0.43) * 0.22
  })
  const spot = (i: number, p: [number, number, number], s: number) => (
    <mesh key={i} material={G.spots[i % 9]} position={p} scale={[s, s * 0.85, 0.05]}>
      <sphereGeometry args={[1, 18, 12]} />
    </mesh>
  )
  const leg = (x: number, z: number, bend: number) => (
    <group key={`${x}${z}`} position={[x, -0.28, z]} rotation-z={bend}>
      <mesh material={G.white} position-y={-0.32} castShadow>
        <cylinderGeometry args={[0.15, 0.075, 0.72, 14]} />
      </mesh>
      <group position-y={-0.66} rotation-z={-bend * 1.7}>
        <mesh material={G.white} position-y={-0.32} castShadow>
          <cylinderGeometry args={[0.07, 0.05, 0.68, 12]} />
        </mesh>
        <mesh material={G.dark} position={[0.02, -0.7, 0]}>
          <cylinderGeometry args={[0.06, 0.085, 0.13, 12]} />
        </mesh>
      </group>
    </group>
  )
  return (
    <group position={[0, 1.72, 0]}>
      <mesh material={G.white} rotation-z={Math.PI / 2 + 0.06} scale={[1, 1, 0.86]} castShadow receiveShadow>
        <capsuleGeometry args={[0.42, 1.15, 14, 36]} />
      </mesh>
      <mesh material={G.white} position={[0.86, 0.62, 0]} rotation-z={-0.42} castShadow>
        <cylinderGeometry args={[0.17, 0.33, 1.15, 24]} />
      </mesh>
      <mesh geometry={G.back} material={G.red} />
      {leg(0.72, 0.2, 0.05)}
      {leg(0.62, -0.2, -0.5)}
      {leg(-0.72, 0.2, -0.16)}
      {leg(-0.62, -0.2, 0.2)}
      {[-1, 1].map((s) => [
        [-0.72, 0.1, 0.13],
        [-0.42, -0.12, 0.11],
        [-0.3, 0.2, 0.12],
        [0.02, 0.02, 0.14],
        [0.26, 0.24, 0.1],
        [0.36, -0.14, 0.12],
        [0.62, 0.12, 0.12],
      ].map(([x, y, r], i) => spot(i + (s > 0 ? 0 : 3), [x, y, s * (0.355 - Math.abs(y) * 0.32)], r)))}
      {[-1, 1].map((s) => [spot(7, [0.87, 0.52, s * 0.235], 0.1), spot(2, [0.98, 0.85, s * 0.19], 0.075)])}
      <mesh material={G.white} position={[-1.05, 0.14, 0]} rotation-z={0.9} scale={[0.09, 0.24, 0.1]}>
        <sphereGeometry args={[1, 16, 12]} />
      </mesh>
      <group ref={head} position={[1.12, 1.16, 0]}>
        <mesh material={G.white} position={[0.14, 0.02, 0]} rotation-z={-0.35} scale={[0.36, 0.17, 0.16]} castShadow>
          <sphereGeometry args={[1, 28, 20]} />
        </mesh>
        <mesh material={G.dark} position={[0.46, -0.11, 0]} scale={[0.045, 0.04, 0.05]}>
          <sphereGeometry args={[1, 12, 10]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh material={G.dark} position={[0.16, 0.06, s * 0.145]} scale={[0.05, 0.028, 0.02]}>
              <sphereGeometry args={[1, 12, 10]} />
            </mesh>
            <mesh material={G.white} position={[-0.17, 0.13, s * 0.19]} rotation={[s * 1.0, 0, 0.6]} scale={[0.07, 0.19, 0.03]}>
              <sphereGeometry args={[1, 14, 10]} />
            </mesh>
            {G.antler.map((g, i) => (
              <mesh key={i} geometry={g} material={G.red} position={[-0.03, 0.14, s * 0.07]} rotation-x={s * 0.3} scale={[1, 1, s]} castShadow />
            ))}
          </group>
        ))}
      </group>
    </group>
  )
}

function Backdrop() {
  const bands = useMemo(() => [['#3f8f80', 1.95], ['#f0e2c4', 1.8], ['#2f669c', 1.7], ['#c0482e', 1.42], ['#e8c98c', 1.3], ['#ead9ba', 1.18]] as [string, number][], [])
  return (
    <>
      {bands.map(([c, r], i) => (
        <mesh key={c} position={[0.35, 2.3, -1.15 + i * 0.035]} receiveShadow>
          <circleGeometry args={[r, 96]} />
          <meshStandardMaterial color={c} roughness={0.9} />
        </mesh>
      ))}
      {/* flame points round the nimbus */}
      {Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2
        return (
          <mesh key={i} position={[0.35 + Math.cos(a) * 2.06, 2.3 + Math.sin(a) * 2.06, -1.16]} rotation-z={a - Math.PI / 2} scale={[1, 1, 0.2]}>
            <coneGeometry args={[0.17, 0.42, 4]} />
            <meshStandardMaterial color={i % 2 ? '#c0482e' : '#3a7ba0'} roughness={0.9} flatShading />
          </mesh>
        )
      })}
      {([[-2.7, -0.9, 0.95, '#2f669c'], [-2.0, -0.5, 0.7, '#4f9a78'], [-2.9, 0.1, 0.55, '#c9793a'], [2.6, -0.8, 1.05, '#4f9a78'], [2.95, -0.1, 0.6, '#3a7ba0'], [2.0, -0.2, 0.5, '#b8452e'], [-1.35, 0.95, 0.36, '#3f8f80'], [1.75, 1.05, 0.4, '#c9793a']] as [number, number, number, string][]).map(([x, z, s, c]) => (
        <group key={`${x}`} position={[x, 0, z]} scale={s}>
          <mesh position-y={0.62} castShadow>
            <coneGeometry args={[0.85, 1.3, 28]} />
            <meshStandardMaterial color={c} roughness={0.9} />
          </mesh>
          <mesh position={[0.48, 0.38, 0.32]} castShadow>
            <coneGeometry args={[0.55, 0.8, 24]} />
            <meshStandardMaterial color="#e3cda4" roughness={0.9} />
          </mesh>
        </group>
      ))}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.005} receiveShadow>
        <circleGeometry args={[3.4, 96]} />
        <meshStandardMaterial color="#b0603c" roughness={1} />
      </mesh>
    </>
  )
}

export default function Dunhuang() {
  const fx = useMemo(createDunhuangEffect, [])
  const [mode, setMode] = useState<DunhuangMode>('tang')
  const [age, setAge] = useState(0.62)
  useEffect(() => setDunhuangMode(fx, mode), [fx, mode])
  useEffect(() => setDunhuangAge(fx, age), [fx, age])
  return (
    <StylePage
      fx={fx}
      background={dunhuangMeta.background}
      soft="#e0cba8"
      accent="#b5432c"
      modes={dunhuangModes}
      mode={mode}
      onMode={setMode}
      param={{ label: '岁月', items: [{ value: 0, label: '当年' }, { value: 0.62, label: '百年' }, { value: 1, label: '千年' }], value: age, onChange: setAge }}
      kicker="敦煌 · 九色鹿"
      title={
        <>
          把墙倒回
          <br />
          画完的那一天
        </>
      }
      text="矿物颜料平涂在泥墙上，由浅到深分层叠晕，再用铁线描勾一圈。切换“岁月”，看它褪色、开裂、剥落，或者一点点长回去。"
      note={NOTE[mode]}
      hint="拖动转动画面"
      camera={{ y: 2.6, z: 13.2, look: 1.95, posterZ: 11.6 }}
      lights={
        <>
          <ambientLight intensity={0.9} />
          <hemisphereLight args={['#fff4e0', '#b08860', 0.6]} />
          <directionalLight position={[-4, 7, 6]} intensity={2.1} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-4} shadow-bias={-0.0005} />
        </>
      }
    >
      {(spin) => (
        <Turntable spin={spin} speed={0.2} sway={0.3} start={-0.12}>
          <Backdrop />
          <Deer />
          <Ribbon color="#c0482e" seed={0.4} from={[0.75, 2.5, 0.3]} />
          <Ribbon color="#2f7f92" seed={1.7} from={[0.7, 2.25, -0.3]} />
        </Turntable>
      )}
    </StylePage>
  )
}
