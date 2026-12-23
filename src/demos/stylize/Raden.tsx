import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { createRadenEffect, radenMeta, radenModes, setRadenCell, setRadenLight, setRadenMode, type RadenMode } from './effects/raden'
import { StylePage, Turntable } from './StylePage'

/* 螺钿 showcase — two cranes circling a full moon over 青海波 waves: big pale shapes for the shell, thin ones for gold. */

const NOTE: Record<RadenMode, string> = {
  shell: '亮处嵌贝片，颜色随光的角度变',
  makie: '金粉从浓到淡撒进黑漆，只留几点贝光',
  cinnabar: '朱漆作地，贝片与金线更醒目',
}

/** the copy's backdrop takes the colour of the lacquer */
const SOFT: Record<RadenMode, string> = { shell: '#0b0810', makie: '#0e0a09', cinnabar: '#5a100a' }

/** a wing in the x (chord) – z (span) plane, feather tips along the trailing edge */
function wing(from: number, to: number, chord0: number, chord1: number, feathers: number) {
  const s = new THREE.Shape()
  s.moveTo(chord0 * 0.42, from)
  s.quadraticCurveTo(chord0 * 0.55, (from + to) / 2, chord1 * 0.45, to)
  for (let i = 0; i < feathers; i++) {
    const a = to - ((to - from) * i) / feathers
    const b = to - ((to - from) * (i + 1)) / feathers
    const c = (z: number) => -(chord1 + ((chord0 - chord1) * (to - z)) / (to - from)) * 0.62
    s.quadraticCurveTo(c(a) * 1.25, (a * 2 + b) / 3, c(b), (a + b * 2) / 3)
    s.lineTo(c(b) * 0.72, b)
  }
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2)
}

function Crane({ phase, scale }: { phase: number; scale: number }) {
  const wings = useRef<(THREE.Group | null)[]>([])
  const tips = useRef<(THREE.Group | null)[]>([])
  const body = useRef<THREE.Group>(null)
  const G = useMemo(
    () => ({
      inner: wing(0, 0.95, 0.62, 0.52, 5),
      outer: wing(0, 0.85, 0.52, 0.16, 6),
      neck: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.38, 0.02, 0), new THREE.Vector3(0.72, 0.0, 0), new THREE.Vector3(1.02, 0.12, 0), new THREE.Vector3(1.3, 0.2, 0)]), 24, 0.055, 10),
      white: new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.5, side: THREE.DoubleSide }),
      tip: new THREE.MeshStandardMaterial({ color: '#8b7d5c', roughness: 0.6, side: THREE.DoubleSide }),
      dark: new THREE.MeshStandardMaterial({ color: '#3c3a40', roughness: 0.6, side: THREE.DoubleSide }),
      red: new THREE.MeshStandardMaterial({ color: '#e0402c', roughness: 0.5 }),
    }),
    [],
  )
  const t = useRef(phase)
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30) * 2.6
    const f = Math.sin(t.current)
    wings.current.forEach((g, i) => g && (g.rotation.x = (i ? 1 : -1) * (0.28 + f * 0.5)))
    tips.current.forEach((g, i) => g && (g.rotation.x = (i ? 1 : -1) * (-0.15 + Math.sin(t.current - 0.9) * 0.42)))
    body.current!.position.y = -f * 0.07
  })
  return (
    <group ref={body} scale={scale} rotation-x={0.62}>
      <mesh material={G.white} scale={[0.52, 0.17, 0.19]} castShadow>
        <sphereGeometry args={[1, 32, 20]} />
      </mesh>
      <mesh geometry={G.neck} material={G.dark} castShadow />
      <mesh material={G.white} position={[1.34, 0.215, 0]} scale={[0.11, 0.075, 0.07]}>
        <sphereGeometry args={[1, 20, 14]} />
      </mesh>
      <mesh material={G.red} position={[1.35, 0.275, 0]} scale={[0.07, 0.035, 0.05]}>
        <sphereGeometry args={[1, 16, 10]} />
      </mesh>
      <mesh material={G.dark} position={[1.57, 0.2, 0]} rotation-z={-Math.PI / 2}>
        <coneGeometry args={[0.028, 0.3, 10]} />
      </mesh>
      <mesh material={G.dark} position={[-0.6, 0, 0]} rotation-z={Math.PI / 2 + 0.12} scale={[1, 1, 1.7]} castShadow>
        <coneGeometry args={[0.1, 0.46, 12]} />
      </mesh>
      {[-0.05, 0.05].map((z) => (
        <mesh key={z} material={G.dark} position={[-0.95, -0.09, z]} rotation-z={Math.PI / 2 - 0.05}>
          <cylinderGeometry args={[0.014, 0.018, 1.1, 8]} />
        </mesh>
      ))}
      {[1, -1].map((s, i) => (
        <group key={s} ref={(g) => void (wings.current[i] = g)} position={[0.08, 0.08, s * 0.1]}>
          <mesh geometry={G.inner} material={G.white} scale={[1, 1, s]} castShadow />
          <group ref={(g) => void (tips.current[i] = g)} position={[0, 0, s * 0.95]}>
            <mesh geometry={G.outer} material={G.tip} scale={[1, 1, s]} castShadow />
          </group>
        </group>
      ))}
    </group>
  )
}

function Waves() {
  const rows = useRef<(THREE.Group | null)[]>([])
  const t = useRef(0)
  const G = useMemo(
    () => ({
      rings: [0.62, 0.47, 0.32, 0.17].map((r) => new THREE.CylinderGeometry(r, r, 0.05, 48).rotateX(Math.PI / 2)),
      mats: ['#cfe3e2', '#2a2622', '#8a7440', '#dfe9ea'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 })),
    }),
    [],
  )
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    rows.current.forEach((g, i) => g && g.position.set(Math.sin(t.current * 0.5 + i * 1.3) * 0.14, Math.sin(t.current * 0.8 + i) * 0.05, 0))
  })
  return (
    <>
      {[0, 1, 2].map((row) => (
        <group key={row} ref={(g) => void (rows.current[row] = g)}>
          {Array.from({ length: 13 }, (_, i) => (
            <group key={i} position={[(i - 6 + (row % 2) * 0.5) * 1.12, -0.92 - row * 0.4, 0.5 + row * 0.32]}>
              {G.rings.map((g, k) => (
                <mesh key={k} geometry={g} material={G.mats[k]} position-z={k * 0.03} castShadow={k === 0} />
              ))}
            </group>
          ))}
        </group>
      ))}
    </>
  )
}

export default function Raden() {
  const fx = useMemo(createRadenEffect, [])
  const [mode, setMode] = useState<RadenMode>('shell')
  const [cell, setCell] = useState(13)
  useEffect(() => setRadenMode(fx, mode), [fx, mode])
  useEffect(() => setRadenCell(fx, cell), [fx, cell])
  return (
    <StylePage
      fx={fx}
      background={radenMeta.background}
      soft={SOFT[mode]}
      accent="#8fe0d0"
      modes={radenModes}
      mode={mode}
      onMode={setMode}
      param={{ label: '贝片', items: [{ value: 9, label: '细' }, { value: 13, label: '中' }, { value: 20, label: '大' }], value: cell, onChange: setCell }}
      kicker="螺钿 · Mother-of-pearl"
      title={
        <>
          一片贝壳，
          <br />
          藏着整道虹光
        </>
      }
      text="把磨薄的贝片一片片嵌进黑漆，勾上金线，撒上金粉。每片的厚薄和倾角都不同，光一移动，绿和粉就在上面流过去。"
      note={NOTE[mode]}
      hint="移动鼠标转动光线 · 拖动让仙鹤绕飞"
      onPointer={(x, y) => setRadenLight(fx, x, y)}
      camera={{ y: 1.9, z: 11, look: 1.15, posterZ: 9.4 }}
      lights={
        <>
          <ambientLight intensity={1.15} />
          <hemisphereLight args={['#ffffff', '#c8c0b0', 0.9]} />
          <directionalLight position={[-3, 6, 6]} intensity={1.9} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
          <directionalLight position={[4, 1, 3]} intensity={0.5} color="#bcd4ff" />
        </>
      }
    >
      {(spin) => (
        <>
          <mesh position={[0, 1.55, 0]} scale={[1, 1, 0.35]}>
            <sphereGeometry args={[1.45, 72, 48]} />
            <meshStandardMaterial color="#f6efdc" roughness={0.7} />
          </mesh>
          <group position={[0, 1.5, 0]} rotation={[0.14, 0, -0.16]}>
            <Turntable spin={spin} speed={0.22} start={POSTER ? 1.05 : 0.35}>
              <group position={[0, 0.1, 1.95]}>
                <Crane phase={0.4} scale={1.12} />
              </group>
              <group position={[-0.3, 0.55, -2.05]} rotation-y={Math.PI}>
                <Crane phase={2.6} scale={0.85} />
              </group>
            </Turntable>
          </group>
          <Waves />
        </>
      )}
    </StylePage>
  )
}
