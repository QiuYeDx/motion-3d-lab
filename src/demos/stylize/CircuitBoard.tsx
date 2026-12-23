import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { createPcbEffect, pcbMeta, pcbModes, setPcbMode, setPcbTile, type PcbMode } from './effects/pcb'
import { StylePage, Turntable } from './StylePage'

/* 电路板 showcase — a tin robot waving: pale plates become gold pours, joints and shadows thin green traces. */

const NOTE: Record<PcbMode, string> = {
  green: '最常见的绿色阻焊，铜线透出浅绿',
  black: '黑色阻焊配沉金，亮部像金饰',
  blue: '蓝色阻焊配喷锡，焊盘是银色的',
}

const SOFT: Record<PcbMode, string> = { green: '#052a1b', black: '#0a0b0d', blue: '#071d4c' }

function Robot() {
  const root = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const fore = useRef<THREE.Group>(null)
  const eyes = useRef<THREE.Group>(null)
  const t = useRef(POSTER ? 1.1 : 0)
  const M = useMemo(() => {
    const m = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
    return { pale: m('#eef0ee'), mid: m('#9fb0b4'), dark: m('#39444a'), accent: m('#e8743a'), eye: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.9 }) }
  }, [])
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    const k = t.current
    root.current!.position.y = Math.abs(Math.sin(k * 1.6)) * 0.07
    head.current!.rotation.set(Math.sin(k * 0.8) * 0.06, Math.sin(k * 0.55) * 0.35, Math.sin(k * 1.6) * 0.05)
    armL.current!.rotation.x = Math.sin(k * 1.6) * 0.3
    armR.current!.rotation.z = 2.25 + Math.sin(k * 0.9) * 0.08
    fore.current!.rotation.z = 0.35 + Math.sin(k * 5) * 0.4
    eyes.current!.scale.y = (k * 0.31) % 1 < 0.035 ? 0.12 : 1
  })
  const limb = (len: number, r = 0.13) => (
    <mesh material={M.mid} position-y={-len / 2} castShadow>
      <cylinderGeometry args={[r, r * 0.9, len, 20]} />
    </mesh>
  )
  const joint = (r = 0.19) => (
    <mesh material={M.dark} castShadow>
      <sphereGeometry args={[r, 28, 20]} />
    </mesh>
  )
  const claw = (
    <group position-y={-0.68}>
      {joint(0.17)}
      {[-1, 1].map((s) => (
        <mesh key={s} material={M.pale} position={[s * 0.13, -0.2, 0]} rotation-z={s * 0.3} castShadow>
          <boxGeometry args={[0.1, 0.32, 0.18]} />
        </mesh>
      ))}
    </group>
  )
  return (
    <group ref={root}>
      <RoundedBox args={[1.7, 1.5, 1.05]} radius={0.16} position={[0, 1.75, 0]} material={M.pale} castShadow receiveShadow />
      <RoundedBox args={[1.05, 0.72, 0.1]} radius={0.05} position={[0, 1.85, 0.53]} material={M.dark} />
      {[-0.3, 0, 0.3].map((x, i) => (
        <mesh key={x} position={[x, 1.98, 0.6]} rotation-x={Math.PI / 2} material={i === 1 ? M.accent : M.pale}>
          <cylinderGeometry args={[0.1, 0.1, 0.06, 28]} />
        </mesh>
      ))}
      <mesh position={[0, 1.68, 0.59]} material={M.mid}>
        <boxGeometry args={[0.8, 0.12, 0.04]} />
      </mesh>
      <mesh position-y={2.6} material={M.dark}>
        <cylinderGeometry args={[0.26, 0.3, 0.26, 28]} />
      </mesh>
      <group ref={head} position-y={2.7}>
        <RoundedBox args={[1.42, 1.05, 1]} radius={0.22} position={[0, 0.55, 0]} material={M.pale} castShadow />
        <RoundedBox args={[1.14, 0.58, 0.1]} radius={0.05} position={[0, 0.6, 0.49]} material={M.dark} />
        <group ref={eyes} position={[0, 0.63, 0.555]}>
          {[-0.28, 0.28].map((x) => (
            <mesh key={x} position-x={x} rotation-x={Math.PI / 2} material={M.eye}>
              <cylinderGeometry args={[0.13, 0.13, 0.03, 32]} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, 0.43, 0.555]} rotation-z={Math.PI} material={M.eye}>
          <torusGeometry args={[0.1, 0.02, 8, 24, Math.PI]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.76, 0.55, 0]} rotation-z={Math.PI / 2} material={M.accent} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.16, 28]} />
          </mesh>
        ))}
        <mesh position-y={1.3} material={M.mid}>
          <cylinderGeometry args={[0.03, 0.03, 0.5, 10]} />
        </mesh>
        <mesh position-y={1.6} material={M.accent}>
          <sphereGeometry args={[0.13, 24, 18]} />
        </mesh>
      </group>
      <group ref={armL} position={[-1.05, 2.25, 0]} rotation-z={-0.18}>
        {joint()}
        {limb(0.62)}
        <group position-y={-0.68}>
          {joint(0.15)}
          {limb(0.55, 0.11)}
          {claw}
        </group>
      </group>
      <group ref={armR} position={[1.05, 2.25, 0]}>
        {joint()}
        {limb(0.62)}
        <group ref={fore} position-y={-0.68}>
          {joint(0.15)}
          {limb(0.55, 0.11)}
          {claw}
        </group>
      </group>
      {[-0.44, 0.44].map((x) => (
        <group key={x} position={[x, 1.0, 0]}>
          {limb(0.55, 0.18)}
          <RoundedBox args={[0.56, 0.34, 0.92]} radius={0.12} position={[0, -0.72, 0.1]} material={M.dark} castShadow />
        </group>
      ))}
    </group>
  )
}

export default function CircuitBoard() {
  const fx = useMemo(createPcbEffect, [])
  const [mode, setMode] = useState<PcbMode>('green')
  const [tile, setTile] = useState(40)
  useEffect(() => setPcbMode(fx, mode), [fx, mode])
  useEffect(() => setPcbTile(fx, tile), [fx, tile])
  return (
    <StylePage
      fx={fx}
      background={pcbMeta.background}
      soft={SOFT[mode]}
      accent="#e2bd68"
      modes={pcbModes}
      mode={mode}
      onMode={setMode}
      param={{ label: '线距', items: [{ value: 30, label: '密' }, { value: 40, label: '中' }, { value: 56, label: '疏' }], value: tile, onChange: setTile }}
      kicker="电路板 · Circuit board"
      title={
        <>
          把一幅画
          <br />
          布成电路
        </>
      }
      text="暗处走细线，中间调走粗线，最亮的地方露出镀金的铜。走线在方格之间首尾相接，信号沿着它们跑；看不见的那一层，从板子背面透上来。"
      note={NOTE[mode]}
      hint="拖动转动机器人"
      camera={{ y: 2.9, z: 11.4, look: 2.15, posterZ: 10 }}
      lights={
        <>
          <ambientLight intensity={0.35} />
          <directionalLight position={[-4, 6, 6]} intensity={2.7} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={5} shadow-camera-bottom={-3} shadow-bias={-0.0006} />
          <directionalLight position={[5, 2, 2]} intensity={0.45} />
        </>
      }
    >
      {(spin) => (
        <Turntable spin={spin} speed={0.24} sway={0.5}>
          <Robot />
        </Turntable>
      )}
    </StylePage>
  )
}
