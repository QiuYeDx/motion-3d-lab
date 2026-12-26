import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { bambooMeta, bambooModes, createBambooEffect, setBambooLight, setBambooMode, setBambooPitch, type BambooMode } from './effects/bamboo'
import { StylePage, Turntable } from './StylePage'

/* 竹编 showcase — a panda eating the very stuff it is woven from. Black, white and one green: made for two strips. */

const NOTE: Record<BambooMode, string> = {
  twill: '深篾竖着走，浅篾横着走，人字纹是编出来的',
  dyed: '竖着的篾片先下染缸，再编进去，颜色就跟着走',
  hex: '三个方向互相穿插，中间留出六角形的眼，竹篮竹笼都这么编',
}
const M = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 })
type V3 = [number, number, number]

function Panda() {
  const t = useRef(POSTER ? 1.1 : 0)
  const arm = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const jaw = useRef<THREE.Mesh>(null)
  const ears = useRef<(THREE.Mesh | null)[]>([])
  const foot = useRef<(THREE.Group | null)[]>([])
  const eyes = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const S = useMemo(() => ({ white: M('#fffaf0'), black: M('#17130f'), pad: M('#5a463a'), shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }), stem: M('#6fae3a'), leaf: new THREE.MeshStandardMaterial({ color: '#4f9a34', roughness: 0.7, side: THREE.DoubleSide }), ball: new THREE.SphereGeometry(1, 40, 28), node: M('#3f7a28') }), [])
  useFrame((_, raw) => {
    if (!POSTER) t.current += Math.min(raw, 1 / 30)
    const a = t.current
    // brings the cane up, takes a few bites, lets it down to look around
    const c = (a % 8) / 8
    const up = THREE.MathUtils.smoothstep(c, 0.04, 0.16) * (1 - THREE.MathUtils.smoothstep(c, 0.66, 0.8))
    const chew = up > 0.9 || (c > 0.66 && c < 0.94) ? Math.sin(a * 11) : 0
    arm.current!.rotation.x = -0.95 - up * 0.62
    arm.current!.rotation.z = 0.34 + up * 0.1
    jaw.current!.position.y = -0.5 - Math.max(0, chew) * 0.045
    head.current!.rotation.set(0.05 + up * 0.09 + chew * 0.012, (1 - up) * 0.34 * Math.sin(a * 0.8), 0.05 * Math.sin(a * 0.9))
    ears.current.forEach((e, i) => e && (e.rotation.z = (i ? -1 : 1) * 0.22 * Math.max(0, Math.sin(a * 1.3 + i * 2)) ** 12))
    foot.current.forEach((f, i) => f && (f.rotation.z = (i ? -1 : 1) * (0.2 + 0.13 * Math.sin(a * 2.2 + i * 1.6))))
    eyes.current!.scale.y = a % 3.7 < 0.13 && !POSTER ? 0.12 : 1
    body.current!.scale.set(1 + 0.008 * Math.sin(a * 1.8), 1 + 0.014 * Math.sin(a * 1.8), 1)
  })
  const E = ({ m, p, s, r }: { m: THREE.Material; p: V3; s: V3; r?: V3 }) => <mesh geometry={S.ball} material={m} position={p} scale={s} rotation={r} castShadow receiveShadow />
  return (
    <group position-y={-0.1}>
      <group ref={body}>
        <E m={S.white} p={[0, 1.15, 0]} s={[1.22, 1.28, 1.02]} />
        <E m={S.black} p={[0, 1.95, -0.05]} s={[1.0, 0.44, 0.84]} />
      </group>
      {/* legs stretched out, soles towards us */}
      {[-1, 1].map((k, i) => (
        <group key={k} position={[k * 0.82, 0.42, 0.55]} rotation={[0, k * 0.36, 0]}>
          <E m={S.black} p={[0, 0, 0.32]} s={[0.44, 0.42, 0.74]} />
          <group ref={(g) => void (foot.current[i] = g)} position={[0, 0.08, 0.98]}>
            <E m={S.black} p={[0, 0.02, 0]} s={[0.41, 0.47, 0.27]} />
            <E m={S.pad} p={[0, -0.08, 0.22]} s={[0.21, 0.2, 0.08]} />
            {[-0.2, 0, 0.2].map((x) => (
              <E key={x} m={S.pad} p={[x, 0.24 - Math.abs(x) * 0.35, 0.21]} s={[0.078, 0.09, 0.05]} />
            ))}
          </group>
        </group>
      ))}
      {/* resting arm */}
      <group position={[-0.95, 1.86, 0.2]} rotation={[-0.72, 0, -0.42]}>
        <E m={S.black} p={[0, -0.46, 0.04]} s={[0.32, 0.72, 0.33]} />
      </group>
      {/* arm with the cane */}
      <group ref={arm} position={[0.95, 1.86, 0.24]}>
        <E m={S.black} p={[0, -0.5, 0.02]} s={[0.33, 0.76, 0.34]} />
        <group position={[-0.16, -1.06, 0.12]} rotation={[1.15, 0.2, 1.02]}>
          {[-0.62, 0.02, 0.66].map((y, i) => (
            <group key={y} position-y={y}>
              <mesh material={S.stem} castShadow>
                <cylinderGeometry args={[0.092, 0.1, 0.6, 18]} />
              </mesh>
              <mesh material={S.node} position-y={0.31}>
                <cylinderGeometry args={[0.112, 0.112, 0.05, 18]} />
              </mesh>
              {i !== 1 && (
                <group position-y={0.3} rotation-y={i * 1.4}>
                  {[0.5, 1.15].map((r, j) => (
                    <mesh key={r} material={S.leaf} position={[0.3 + j * 0.05, 0.2 - j * 0.2, 0]} rotation-z={r * -1} scale={[0.1, 0.42, 0.03]} castShadow>
                      <sphereGeometry args={[1, 14, 10]} />
                    </mesh>
                  ))}
                </group>
              )}
            </group>
          ))}
        </group>
      </group>
      <group ref={head} position={[0, 2.78, 0.22]}>
        <E m={S.white} p={[0, 0, 0]} s={[1.06, 0.92, 0.9]} />
        <E m={S.white} p={[-0.52, -0.3, 0.32]} s={[0.46, 0.42, 0.44]} />
        <E m={S.white} p={[0.52, -0.3, 0.32]} s={[0.46, 0.42, 0.44]} />
        {[-1, 1].map((k, i) => (
          <mesh key={k} ref={(m) => void (ears.current[i] = m)} geometry={S.ball} material={S.black} position={[k * 0.76, 0.72, -0.08]} scale={[0.33, 0.34, 0.19]} castShadow />
        ))}
        {[-1, 1].map((k) => (
          <E key={k} m={S.black} p={[k * 0.4, 0.05, 0.75]} s={[0.21, 0.29, 0.14]} r={[0, k * 0.4, k * 0.5]} />
        ))}
        <group ref={eyes} position-y={0.09}>
          {[-1, 1].map((k) => (
            <group key={k}>
              <mesh geometry={S.ball} material={S.shine} position={[k * 0.37, 0, 0.885]} scale={0.082} />
              <mesh geometry={S.ball} material={S.black} position={[k * 0.362, -0.006, 0.938]} scale={0.05} />
            </group>
          ))}
        </group>
        <E m={S.white} p={[0, -0.3, 0.72]} s={[0.4, 0.29, 0.33]} />
        <E m={S.black} p={[0, -0.16, 1.02]} s={[0.155, 0.1, 0.08]} />
        <mesh ref={jaw} geometry={S.ball} material={S.black} position={[0, -0.5, 0.93]} scale={[0.14, 0.055, 0.06]} />
      </group>
    </group>
  )
}

/** canes behind, swaying a little, and the moon-pale ground they stand on */
function Grove() {
  const g = useRef<(THREE.Group | null)[]>([])
  const t = useRef(0)
  const S = useMemo(() => ({ stem: M('#86b84a'), stem2: M('#b9cf7a'), node: M('#4c7a2c'), leaf: new THREE.MeshStandardMaterial({ color: '#5c9c3c', roughness: 0.8, side: THREE.DoubleSide }), leafG: new THREE.SphereGeometry(1, 12, 8), list: [[-4.3, -2.6, 0.17, 0], [-2.9, -3.4, 0.14, 1], [2.7, -3.1, 0.16, 0], [4.1, -2.4, 0.18, 0], [5.4, -3.6, 0.13, 1], [-5.9, -3.7, 0.13, 1]] as [number, number, number, number][] }), [])
  useFrame((_, raw) => {
    if (!POSTER) t.current += Math.min(raw, 1 / 30)
    g.current.forEach((c, i) => c && (c.rotation.z = 0.022 * Math.sin(t.current * 0.8 + i * 1.7) + (i % 2 ? 0.03 : -0.03)))
  })
  return (
    <>
      {S.list.map(([x, z, r, pale], i) => (
        <group key={i} ref={(o) => void (g.current[i] = o)} position={[x, -0.1, z]}>
          {Array.from({ length: 6 }, (_, k) => (
            <group key={k} position-y={0.62 + k * 1.2}>
              <mesh material={pale ? S.stem2 : S.stem} castShadow>
                <cylinderGeometry args={[r, r * 1.05, 1.15, 16]} />
              </mesh>
              <mesh material={S.node} position-y={0.59}>
                <cylinderGeometry args={[r * 1.16, r * 1.16, 0.06, 16]} />
              </mesh>
              {k > 1 &&
                [0, 1, 2].map((j) => {
                  const s = (k + i) % 2 ? 1 : -1
                  return <mesh key={j} geometry={S.leafG} material={S.leaf} position={[s * (r + 0.3 + j * 0.09), 0.5 - j * 0.24, 0.05]} rotation-z={s * (-0.8 - j * 0.45)} scale={[0.1, 0.44, 0.03]} castShadow />
                })}
            </group>
          ))}
        </group>
      ))}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.1} receiveShadow>
        <circleGeometry args={[4.2, 64]} />
        <meshStandardMaterial color="#cbbb8a" roughness={0.95} />
      </mesh>
    </>
  )
}

const PITCH = [
  { value: 4.5, label: '细' },
  { value: 6, label: '中' },
  { value: 10, label: '粗' },
]

export default function BambooWeave() {
  const fx = useMemo(createBambooEffect, [])
  const [mode, setMode] = useState<BambooMode>('twill')
  const [pitch, setPitch] = useState(() => (window.innerWidth < 760 ? 4.5 : 6))
  useEffect(() => setBambooMode(fx, mode), [fx, mode])
  useEffect(() => setBambooPitch(fx, pitch), [fx, pitch])
  return (
    <StylePage
      fx={fx}
      background={bambooMeta.background}
      soft="#f3e6c6"
      accent="#6a8f2c"
      modes={bambooModes}
      mode={mode}
      onMode={setMode}
      param={{ label: '篾宽', items: PITCH, value: pitch, onChange: setPitch }}
      kicker="竹编 · 挑一压一"
      title={
        <>
          横的压竖的，
          <br />
          就有了画
        </>
      }
      text="篾匠手里只有深浅两种竹片。每碰上一次交叉，就决定一次谁在上面；几万次决定连起来，远看是一只熊猫。"
      note={NOTE[mode]}
      hint="拖动转动 · 移动鼠标看反光"
      onPointer={(x, y) => setBambooLight(fx, x, y)}
      camera={{ y: 2.6, z: 13.2, look: 1.95, posterZ: 11.2, phone: 1.0 }}
      lights={
        <>
          <ambientLight intensity={0.85} />
          <hemisphereLight args={['#fffdf4', '#b79a5c', 1.0]} />
          <directionalLight position={[-3.5, 7, 6]} intensity={2.5} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={6} shadow-camera-bottom={-3} shadow-bias={-0.0006} />
        </>
      }
    >
      {(spin) => (
        <>
          <Grove />
          <Turntable spin={spin} speed={0.17} sway={0.26}>
            <Panda />
          </Turntable>
        </>
      )}
    </StylePage>
  )
}
