import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { createLedEffect, ledMeta, ledModes, setLedMode, setLedPitch, type LedMode } from './effects/led'
import { StylePage, Turntable } from './StylePage'

/* LED 大屏 showcase — a goldfish the size of a building swims past behind a scrolling ticker. */

const NOTE: Record<LedMode, string> = {
  full: '每个点里站着红、绿、蓝三颗灯，退远才混成颜色',
  amber: '公交站牌那种单色屏，只有亮、半亮和不亮',
  flip: '没有灯，是一片片会翻身的小圆片，正面黄背面黑',
}
const M = (color: string, emissive = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide, emissive: color, emissiveIntensity: emissive })

/** a fin: a fan of cloth that waves more the further out it gets */
function Fin({ mat, at, rot, size, spread, seed, flare = 1 }: { mat: THREE.Material; at: [number, number, number]; rot: [number, number, number]; size: number; spread: number; seed: number; flare?: number }) {
  const NU = 22
  const NV = 26
  const t = useRef(seed)
  const g = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1, NU, NV)
    ;(geo.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage)
    return geo
  }, [])
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    const p = g.attributes.position
    for (let j = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++) {
        const u = i / NU - 0.5
        const v = j / NV
        const a = u * spread
        const len = size * (0.72 + 0.28 * Math.cos(u * 9.0) ** 2 + 0.2 * flare * Math.abs(u) * 2) * v
        const w = v * v
        const x = -Math.cos(a) * len
        const y = Math.sin(a) * len
        const z = (Math.sin(t.current * 2.3 - v * 3.6 + u * 3.2) * 0.34 + Math.sin(t.current * 3.7 - v * 6 + u * 9) * 0.09) * w * size
        p.setXYZ(j * (NU + 1) + i, x - w * 0.16 * size * Math.sin(t.current * 1.1), y - w * 0.12 * size, z)
      }
    p.needsUpdate = true
    g.computeVertexNormals()
  })
  return <mesh geometry={g} material={mat} position={at} rotation={rot} frustumCulled={false} castShadow />
}

function Goldfish({ look }: { look: { x: number; y: number } }) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(0)
  const G = useMemo(() => {
    const body = new THREE.SphereGeometry(1, 64, 44)
    const p = body.attributes.position
    const col = new Float32Array(p.count * 3)
    const red = new THREE.Color('#ff4a17')
    const white = new THREE.Color('#fff3e2')
    const c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      const z = p.getZ(i)
      // a full belly tapering into the tail
      const k = x < 0 ? 1 - 0.52 * Math.pow(-x, 1.5) : 1 - 0.1 * x * x
      const s = Math.sin(x * 3.1 + 1.1) + Math.sin(y * 4.2 + x * 2.3) * 0.7 + Math.sin(z * 5 + y * 2) * 0.35 + y * 0.9
      c.copy(white).lerp(red, THREE.MathUtils.smoothstep(s, 0.12, 0.3))
      if (y < -0.45) c.lerp(white, 0.75)
      col.set([c.r, c.g, c.b], i * 3)
      p.setXYZ(i, x * 1.32, y * k * 0.98 + (y < 0 ? y * 0.1 : 0), z * k * 0.74)
    }
    body.setAttribute('color', new THREE.BufferAttribute(col, 3))
    body.computeVertexNormals()
    return { body, skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05 }), fin: M('#ff7a38', 0.12), fin2: M('#ffd9b8', 0.1), eye: M('#fffdf4'), iris: M('#141014'), glow: new THREE.MeshBasicMaterial({ color: '#ffffff' }), lip: M('#ff8f6a') }
  }, [])
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    const a = t.current
    g.current!.position.set(Math.sin(a * 0.4) * 0.35, 2.6 + Math.sin(a * 0.9) * 0.16, 0)
    g.current!.rotation.set(Math.sin(a * 0.7) * 0.06, -0.32 + Math.sin(a * 0.4 + 1.4) * 0.22 + (POSTER ? 0 : look.x * 0.16), Math.sin(a * 0.9 + 1) * 0.07 + (POSTER ? 0 : look.y * 0.1))
  })
  return (
    <group ref={g} scale={1.18}>
      <mesh geometry={G.body} material={G.skin} castShadow receiveShadow />
      {[-1, 1].map((s) => (
        <group key={s} position={[0.86, 0.3, s * 0.5]} rotation-y={s * -0.55}>
          <mesh material={G.eye} scale={[0.33, 0.33, 0.2]}>
            <sphereGeometry args={[1, 24, 18]} />
          </mesh>
          <mesh material={G.iris} position={[0.03, 0, s * 0.125]} scale={[0.19, 0.19, 0.1]}>
            <sphereGeometry args={[1, 20, 14]} />
          </mesh>
          <mesh material={G.glow} position={[0.09, 0.09, s * 0.21]} scale={0.06}>
            <sphereGeometry args={[1, 12, 10]} />
          </mesh>
        </group>
      ))}
      <mesh material={G.lip} position={[1.29, -0.05, 0]} rotation-y={Math.PI / 2}>
        <torusGeometry args={[0.1, 0.045, 12, 24]} />
      </mesh>
      {/* a veil tail in three layers, back fin, and the paddles below */}
      <Fin mat={G.fin} at={[-1.12, 0.1, 0]} rot={[0.25, 0.16, -0.32]} size={2.2} spread={1.15} seed={0} />
      <Fin mat={G.fin} at={[-1.12, -0.02, 0.05]} rot={[-0.35, -0.2, 0.42]} size={2.05} spread={1.1} seed={1.3} />
      <Fin mat={G.fin2} at={[-1.1, 0.04, -0.05]} rot={[0, 0, 0.05]} size={2.35} spread={0.8} seed={2.4} />
      <Fin mat={G.fin} at={[0.15, 0.85, 0]} rot={[0, 0, -1.05]} size={1.05} spread={1.3} seed={0.7} flare={0.4} />
      <Fin mat={G.fin2} at={[0.45, -0.5, 0.42]} rot={[0.7, 0.3, 0.72]} size={0.85} spread={1.0} seed={1.9} />
      <Fin mat={G.fin2} at={[0.45, -0.5, -0.42]} rot={[-0.7, -0.3, 0.72]} size={0.85} spread={1.0} seed={3.1} />
      <Fin mat={G.fin} at={[-0.45, -0.72, 0]} rot={[0, 0, 0.95]} size={0.85} spread={0.9} seed={2.2} />
    </group>
  )
}

function Tank() {
  const bubbles = useRef<(THREE.Mesh | null)[]>([])
  const weeds = useRef<(THREE.Group | null)[]>([])
  const strip = useRef<THREE.Mesh>(null)
  const t = useRef(POSTER ? 3.1 : 0)
  const S = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 2048
    c.height = 128
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.fillStyle = '#0a0410'
    g.fillRect(0, 0, 2048, 128)
    g.font = '800 104px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif'
    g.textBaseline = 'middle'
    const words: [string, string][] = [['今晚八点', '#ffe14a'], ['金鱼从楼上游过', '#ff5a7a'], ['请抬头', '#5cf0d0']]
    let x = 40
    for (const [w, k] of words) {
      g.fillStyle = k
      g.fillText(w, x, 68)
      x += g.measureText(w).width + 130
    }
    const map = new THREE.CanvasTexture(c)
    map.wrapS = THREE.RepeatWrapping
    map.repeat.set(24 / 0.92 / 16, 1)
    map.colorSpace = THREE.SRGBColorSpace
    const back = new THREE.ShaderMaterial({
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float t; varying vec2 vUv; void main() { float r = 0.5 + 0.5 * sin(vUv.x * 26.0 + sin(t * 0.3) * 2.0 + vUv.y * 6.0); vec3 c = mix(vec3(0.004, 0.020, 0.075), vec3(0.010, 0.170, 0.330), pow(vUv.y, 1.5)); c += vec3(0.02, 0.20, 0.27) * r * r * pow(vUv.y, 3.0); gl_FragColor = vec4(c, 1.0); }',
      uniforms: { t: { value: 0 } },
    })
    return { map, back, ring: M('#9fe8ff', 0.5), weed: M('#1fb37a', 0.12), weed2: M('#7ad84f', 0.12), coral: M('#ff4d8d', 0.18), list: Array.from({ length: 16 }, (_, i) => ({ x: -4 + ((i * 2.399) % 8.6), z: -1.8 + ((i * 1.7) % 3), r: 0.07 + ((i * 0.37) % 1) * 0.15, v: 0.55 + ((i * 0.73) % 1) * 0.5, o: (i * 0.61) % 1 })) }
  }, [])
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    S.back.uniforms.t.value = t.current
    S.map.offset.x = t.current * 0.05
    S.list.forEach((b, i) => {
      const u = (t.current * b.v * 0.16 + b.o) % 1
      bubbles.current[i]!.position.set(b.x + Math.sin(u * 14 + i) * 0.14, -0.4 + u * 6.4, b.z)
    })
    weeds.current.forEach((w, i) => w && w.children.forEach((c, k) => (c.rotation.z = Math.sin(t.current * 1.1 + i + k * 0.7) * 0.1 * (k + 1) * 0.6)))
  })
  return (
    <>
      <mesh material={S.back} position={[0, 2.6, -6]}>
        <planeGeometry args={[34, 15]} />
      </mesh>
      {S.list.map((b, i) => (
        <mesh key={i} ref={(m) => void (bubbles.current[i] = m)} material={S.ring}>
          <torusGeometry args={[b.r, b.r * 0.22, 10, 24]} />
        </mesh>
      ))}
      {[-3.6, -2.7, 2.6, 3.5, 4.3].map((x, i) => (
        <group key={x} ref={(g) => void (weeds.current[i] = g)} position={[x, 0.15, -1.4 + (i % 2) * 0.6]}>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} material={i % 2 ? S.weed2 : S.weed} position={[Math.sin(k * 2 + i) * 0.1, 0.45 + k * 0.52, 0]} scale={[0.17 - k * 0.025, 0.42, 0.07]}>
              <sphereGeometry args={[1, 16, 12]} />
            </mesh>
          ))}
        </group>
      ))}
      {[[-1.9, 0.3], [-1.45, 0.42], [1.7, 0.34], [2.05, 0.24]].map(([x, s], i) => (
        <mesh key={i} material={S.coral} position={[x, 0.12 + s * 0.5, -0.8]} scale={[s * 0.8, s, s * 0.7]}>
          <icosahedronGeometry args={[1, 2]} />
        </mesh>
      ))}
      <mesh ref={strip} position={[0, -0.12, 1.0]}>
        <planeGeometry args={[24, 0.92]} />
        <meshBasicMaterial map={S.map} toneMapped={false} />
      </mesh>
    </>
  )
}

const PITCH = [
  { value: 5, label: '密' },
  { value: 9, label: '中' },
  { value: 15, label: '疏' },
]

export default function LedWall() {
  const fx = useMemo(createLedEffect, [])
  const look = useMemo(() => ({ x: 0, y: 0 }), [])
  const [mode, setMode] = useState<LedMode>('full')
  const [pitch, setPitch] = useState(9)
  useEffect(() => setLedMode(fx, mode), [fx, mode])
  useEffect(() => setLedPitch(fx, pitch), [fx, pitch])
  return (
    <StylePage
      fx={fx}
      background={ledMeta.background}
      soft="#07101f"
      accent="#ff4d6d"
      modes={ledModes}
      mode={mode}
      onMode={setMode}
      param={{ label: '点距', items: PITCH, value: pitch, onChange: setPitch }}
      kicker="LED 大屏 · 金鱼巡游"
      title={
        <>
          走得太近，
          <br />
          只剩一粒粒光
        </>
      }
      text="远看是一条鱼，凑近了是几万个独立的点。每个点只管自己那一小块画面的平均颜色，模组和模组之间还留着一道缝。"
      note={NOTE[mode]}
      hint="拖动转动画面"
      onPointer={(x, y) => {
        look.x = x
        look.y = y
      }}
      camera={{ y: 2.4, z: 13.4, look: 2.15, posterZ: 11.8, phone: 1.45 }}
      lights={
        <>
          <ambientLight intensity={0.7} />
          <hemisphereLight args={['#dff4ff', '#3a2a5a', 1.0]} />
          <directionalLight position={[3, 8, 6]} intensity={2.7} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={6} shadow-camera-bottom={-4} shadow-bias={-0.0006} />
        </>
      }
    >
      {(spin) => (
        <>
          <Tank />
          <Turntable spin={spin} speed={0.16} sway={0.22}>
            <Goldfish look={look} />
          </Turntable>
        </>
      )}
    </StylePage>
  )
}
