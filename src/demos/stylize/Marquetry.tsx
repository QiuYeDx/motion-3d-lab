import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { createMarquetryEffect, marquetryMeta, marquetryModes, setMarquetryGrain, setMarquetryMode, type MarquetryMode } from './effects/marquetry'
import { StylePage, Turntable } from './StylePage'

/* 木镶嵌 showcase — a Dutch flower piece: tulips in a banded vase, with a butterfly, over a herringbone floor. */

const NOTE: Record<MarquetryMode, string> = {
  natural: '樱桃木、胡桃木、冬青木，只用木头本来的颜色',
  ebony: '乌木与冬青木对比，像一幅深色剪影',
  dyed: '十八世纪的做法：木皮先染色再拼',
}
const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide })

function Tulip({ from, to, color, inner, size = 1 }: { from: [number, number, number]; to: [number, number, number]; color: string; inner: string; size?: number }) {
  const S = useMemo(() => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const c = new THREE.QuadraticBezierCurve3(a, new THREE.Vector3(a.x + (b.x - a.x) * 0.25, a.y + (b.y - a.y) * 0.7, a.z + (b.z - a.z) * 0.25), b)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.getTangent(1).lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize())
    // a petal: half an egg, pointed at the tip
    const petal = new THREE.SphereGeometry(1, 28, 24, 0, Math.PI)
    const p = petal.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      const k = y > 0 ? 1 - 0.62 * y * y : 1 - 0.25 * y * y
      p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k)
    }
    petal.computeVertexNormals()
    return { stem: new THREE.TubeGeometry(c, 32, 0.042, 10), q, petal, m: [mat(color), mat(inner)], green: mat('#5f8f45') }
  }, [])
  const g = useRef<THREE.Group>(null)
  const t = useRef(to[0] * 3)
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    g.current!.rotation.set(Math.sin(t.current * 0.9) * 0.05, 0, Math.cos(t.current * 0.7) * 0.05)
  })
  return (
    <>
      <mesh geometry={S.stem} material={S.green} castShadow />
      <group ref={g} position={to}>
        <group quaternion={S.q} scale={size}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2
            const out = i % 2 === 0
            return (
              <group key={i} rotation-y={a}>
                <mesh geometry={S.petal} material={S.m[out ? 0 : 1]} position={[0, 0.42, out ? 0.1 : 0.05]} rotation-x={out ? 0.14 : 0.05} scale={[0.27, 0.46, 0.2]} castShadow />
              </group>
            )
          })}
        </group>
      </group>
    </>
  )
}

function Leaf({ p, rot, tilt, len }: { p: [number, number, number]; rot: number; tilt: number; len: number }) {
  const S = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.36, len, 6, 24).translate(0, len / 2, 0)
    const a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      const u = a.getY(i) / len
      const w = Math.sin(Math.min(1, u * 1.05) * Math.PI * 0.94 + 0.12) ** 0.8
      const x = a.getX(i) * w
      a.setXYZ(i, x, a.getY(i) * (1 - 0.18 * u), Math.abs(x) * 0.55 + u * u * len * 0.42)
    }
    g.computeVertexNormals()
    return { g, m: mat('#6f9a4a') }
  }, [len])
  return <mesh geometry={S.g} material={S.m} position={p} rotation={[tilt, rot, 0, 'YXZ']} castShadow />
}

function Butterfly() {
  const g = useRef<THREE.Group>(null)
  const w = useRef<(THREE.Group | null)[]>([])
  const t = useRef(1.2)
  const S = useMemo(() => {
    const sh = (f: (s: THREE.Shape) => void) => {
      const s = new THREE.Shape()
      f(s)
      return new THREE.ShapeGeometry(s, 20).rotateX(-Math.PI / 2)
    }
    return {
      up: sh((s) => (s.moveTo(0, 0), s.bezierCurveTo(0.2, 0.5, 0.75, 0.62, 0.72, 0.3), s.bezierCurveTo(0.7, 0.05, 0.3, -0.05, 0, 0))),
      low: sh((s) => (s.moveTo(0, 0), s.bezierCurveTo(0.35, -0.02, 0.55, -0.15, 0.5, -0.36), s.bezierCurveTo(0.42, -0.58, 0.12, -0.42, 0, 0))),
      eye: new THREE.CircleGeometry(0.09, 24).rotateX(-Math.PI / 2),
      a: mat('#e08a2e'),
      b: mat('#2f6fae'),
      c: mat('#f3e6c4'),
      d: mat('#33241e'),
    }
  }, [])
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    const k = t.current
    g.current!.position.set(Math.cos(k * 0.5) * 1.55, 3.55 + Math.sin(k * 1.3) * 0.22, Math.sin(k * 0.5) * 1.1 + 0.55)
    g.current!.rotation.set(0.5, -k * 0.5 + Math.PI, 0.1)
    w.current.forEach((x, i) => x && (x.rotation.z = (i ? -1 : 1) * (0.35 + Math.sin(k * 7) * 0.62)))
  })
  return (
    <group ref={g} scale={0.92}>
      <mesh material={S.d} rotation-x={Math.PI / 2}>
        <capsuleGeometry args={[0.035, 0.42, 6, 12]} />
      </mesh>
      {[1, -1].map((s, i) => (
        <group key={s} ref={(x) => void (w.current[i] = x)}>
          <group scale={[s, 1, 1]}>
            <mesh geometry={S.up} material={S.a} />
            <mesh geometry={S.low} material={S.b} />
            <mesh geometry={S.eye} material={S.c} position={[0.48, 0.006, -0.32]} />
            <mesh geometry={S.eye} material={S.c} position={[0.33, 0.006, 0.26]} scale={0.8} />
          </group>
        </group>
      ))}
    </group>
  )
}

function Vase() {
  const S = useMemo(() => {
    const prof: [number, number][] = [[0.42, 0], [0.5, 0.05], [0.48, 0.14], [0.66, 0.42], [0.8, 0.78], [0.76, 1.12], [0.52, 1.42], [0.36, 1.6], [0.36, 1.74], [0.5, 1.92]]
    const c = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new THREE.Vector3(r, y, 0)))
    const band = (a: number, b: number) => new THREE.LatheGeometry(Array.from({ length: 24 }, (_, i) => c.getPoint(a + ((b - a) * i) / 23)).map((p) => new THREE.Vector2(p.x, p.y)), 72)
    return [
      { g: band(0, 0.26), m: mat('#3a66b4') },
      { g: band(0.26, 0.34), m: mat('#f3e6c4') },
      { g: band(0.34, 0.56), m: mat('#c8452f') },
      { g: band(0.56, 0.64), m: mat('#f3e6c4') },
      { g: band(0.64, 1), m: mat('#3a66b4') },
    ]
  }, [])
  return (
    <>
      {S.map((s, i) => (
        <mesh key={i} geometry={s.g} material={s.m} castShadow receiveShadow />
      ))}
    </>
  )
}

export default function Marquetry() {
  const fx = useMemo(createMarquetryEffect, [])
  const [mode, setMode] = useState<MarquetryMode>('natural')
  const [grain, setGrain] = useState(1)
  useEffect(() => setMarquetryMode(fx, mode), [fx, mode])
  useEffect(() => setMarquetryGrain(fx, grain), [fx, grain])
  return (
    <StylePage
      fx={fx}
      background={marquetryMeta.background}
      soft="#3d2415"
      accent="#e0a860"
      modes={marquetryModes}
      mode={mode}
      onMode={setMode}
      param={{ label: '木纹', items: [{ value: 1.6, label: '细' }, { value: 1, label: '中' }, { value: 0.6, label: '粗' }], value: grain, onChange: setGrain }}
      kicker="木镶嵌 · Marquetry"
      title={
        <>
          不上颜料，
          <br />
          用木头拼花
        </>
      }
      text="每个面都是一片单独锯下来的木皮，木种不同，纹理方向也不同。光扫过去，顺纹的暗、横纹的亮，整幅画会跟着闪。"
      note={NOTE[mode]}
      hint="拖动转动花瓶"
      camera={{ y: 3.3, z: 11.2, look: 1.95, posterZ: 10 }}
      lights={
        <>
          <ambientLight intensity={0.55} />
          <directionalLight position={[-4, 7, 5]} intensity={2.9} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={5} shadow-camera-bottom={-3} shadow-bias={-0.0006} />
          <directionalLight position={[4, 2, 3]} intensity={0.6} />
        </>
      }
    >
      {(spin) => (
        <>
          <Turntable spin={spin}>
            <mesh position-y={-0.1} receiveShadow>
              <cylinderGeometry args={[1.75, 1.85, 0.2, 96]} />
              <meshStandardMaterial color="#efdcb4" roughness={0.8} />
            </mesh>
            <Vase />
            <Tulip from={[0, 1.6, 0]} to={[0.05, 3.35, 0.05]} color="#d23c2c" inner="#ef9a35" size={1.12} />
            <Tulip from={[0.1, 1.6, 0.05]} to={[1.0, 2.75, 0.35]} color="#e9b23a" inner="#e0702e" />
            <Tulip from={[-0.1, 1.6, 0.05]} to={[-1.02, 2.85, 0.2]} color="#8a3f8a" inner="#d05a80" />
            <Tulip from={[0, 1.6, 0.1]} to={[-0.35, 2.5, 0.95]} color="#e0702e" inner="#e9b23a" size={0.92} />
            <Tulip from={[0, 1.6, -0.1]} to={[0.3, 2.75, -0.95]} color="#d23c2c" inner="#e9b23a" size={0.95} />
            <Leaf p={[0.15, 1.6, 0.1]} rot={0.9} tilt={0.5} len={1.5} />
            <Leaf p={[-0.15, 1.6, 0.05]} rot={-1.2} tilt={0.42} len={1.65} />
            <Leaf p={[0, 1.6, -0.15]} rot={2.9} tilt={0.5} len={1.5} />
            <Leaf p={[0.05, 1.6, 0.15]} rot={-0.15} tilt={0.75} len={1.25} />
          </Turntable>
          <Butterfly />
        </>
      )}
    </StylePage>
  )
}
