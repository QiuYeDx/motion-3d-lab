import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { POSTER } from '../../lib/iso'
import { createScratchEffect, scratchMeta, scratchModes, setScratchMode, type ScratchMode } from './effects/scratch'
import { StylePage, Turntable } from './StylePage'

/* 刮画 showcase — an owl on a branch in front of the moon. Dragging scratches the coat; the owl watches the hand. */

const NOTE: Record<ScratchMode, string> = {
  rainbow: '小时候那种彩虹刮画纸，刮开才知道底下是什么颜色',
  gold: '底下换成金箔，移动鼠标，光泽会跟着走',
  white: '插画师用的刮板：白瓷土涂黑，用刀尖刮出毛发和羽毛',
}
const M = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })

/** the hand-made scratches: a canvas that slowly forgets */
function createPad() {
  const c = document.createElement('canvas')
  c.width = Math.round(window.innerWidth * 0.75)
  c.height = Math.round(window.innerHeight * 0.75)
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  const tex = new THREE.CanvasTexture(c)
  tex.generateMipmaps = false
  tex.minFilter = THREE.LinearFilter
  let life = 0
  let t = 0
  return {
    tex,
    stroke(x0: number, y0: number, x1: number, y1: number) {
      const W = c.width
      const H = c.height
      const dx = (x1 - x0) * W
      const dy = (y1 - y0) * H
      const l = Math.hypot(dx, dy)
      g.strokeStyle = '#fff'
      g.lineCap = 'round'
      // a fast hand presses less; the nib leaves two finer lines beside the main one
      const w = Math.max(2.6, 6.5 - l * 0.06)
      const nx = l ? -dy / l : 0
      const ny = l ? dx / l : 1
      for (const [off, k] of [[0, 1], [w * 1.15, 0.28], [-w * 1.3, 0.2]]) {
        g.lineWidth = w * k
        g.beginPath()
        g.moveTo(x0 * W + nx * off, y0 * H + ny * off)
        g.lineTo(x1 * W + nx * off + 0.01, y1 * H + ny * off)
        g.stroke()
      }
      tex.needsUpdate = true
      life = 26
    },
    tick(dt: number) {
      if (life <= 0) return
      life -= dt
      t += dt
      if (t < 0.2) return
      t = 0
      g.fillStyle = life <= 0 ? '#000' : 'rgba(0,0,0,.022)'
      g.fillRect(0, 0, c.width, c.height)
      tex.needsUpdate = true
    },
  }
}
type Pad = ReturnType<typeof createPad>

function Owl({ look, pad }: { look: { x: number; y: number }; pad: Pad }) {
  const head = useRef<THREE.Group>(null)
  const lids = useRef<(THREE.Mesh | null)[]>([])
  const body = useRef<THREE.Group>(null)
  const t = useRef(0)
  const G = useMemo(() => {
    const mats = { brown: M('#a98a6c'), pale: M('#efe3cf'), mid: M('#86684f'), dark: new THREE.MeshBasicMaterial({ color: '#000000' }), eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 2, 2) }), beak: M('#d9c39a'), ring: M('#c9b393') }
    const feather = new THREE.SphereGeometry(1, 12, 10).scale(0.13, 0.2, 0.05)
    const mk = (n: number, mat: THREE.Material, put: (i: number, m: THREE.Matrix4) => void) => {
      const mesh = new THREE.InstancedMesh(feather, mat, n)
      const m = new THREE.Matrix4()
      for (let i = 0; i < n; i++) {
        put(i, m.identity())
        mesh.setMatrixAt(i, m)
      }
      mesh.castShadow = mesh.receiveShadow = true
      return mesh
    }
    const e = new THREE.Euler()
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    const s = new THREE.Vector3()
    // breast feathers in rows like roof tiles
    const rows: [number, number][] = []
    for (let r = 0; r < 8; r++) for (let k = 0; k < 9; k++) rows.push([r, k])
    const breast = mk(rows.length, mats.pale, (i, m) => {
      const [r, k] = rows[i]
      const a = (k - 4 + (r % 2 ? 0.5 : 0)) * 0.24
      const y = 0.52 - r * 0.19
      const rad = Math.sqrt(Math.max(0.05, 1 - (y / 1.28) ** 2)) * 0.9
      v.set(Math.sin(a) * rad, y, Math.cos(a) * rad * 0.94 + 0.02)
      q.setFromEuler(e.set(0.22 - y * 0.35, a, 0, 'YXZ'))
      m.compose(v, q, s.set(1, 1, 1))
    })
    const wing = (side: number) =>
      mk(33, mats.mid, (i, m) => {
        const r = Math.floor(i / 3)
        const k = i % 3
        const u = r / 10
        v.set(side * (0.86 - k * 0.05 + 0.08 * Math.sin(u * 3)), 0.5 - u * 1.5, 0.22 - k * 0.3 - u * 0.12)
        q.setFromEuler(e.set(0.1, side * (1.25 + k * 0.3), side * 0.1, 'YXZ'))
        m.compose(v, q, s.set(1.05, 1.3 + u * 0.5, 1))
      })
    return { ...mats, breast, wings: [wing(-1), wing(1)] }
  }, [])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    if (!POSTER) t.current += dt
    pad.tick(dt)
    const k = 1 - Math.exp(-dt * 5)
    const h = head.current!
    const idle = Math.sin(t.current * 0.45) * 0.25
    h.rotation.y += ((POSTER ? 0.1 : look.x * 0.85 + idle * 0.4) - h.rotation.y) * k
    h.rotation.x += ((POSTER ? 0 : -look.y * 0.3) - h.rotation.x) * k
    h.rotation.z += ((POSTER ? 0.06 : Math.sin(t.current * 0.31) * 0.14) - h.rotation.z) * k
    body.current!.scale.x = body.current!.scale.z = 1 + Math.sin(t.current * 1.7) * 0.012
    // a blink every few seconds
    const b = t.current % 4.3
    const shut = b < 0.26 ? Math.sin((b / 0.26) * Math.PI) : 0
    lids.current.forEach((l) => l && (l.scale.y = 0.001 + shut))
  })
  return (
    <group position={[0, 2.1, 0]}>
      <group ref={body}>
        <mesh material={G.brown} scale={[0.92, 1.28, 0.86]} castShadow receiveShadow>
          <sphereGeometry args={[1, 48, 36]} />
        </mesh>
        <primitive object={G.breast} />
        <primitive object={G.wings[0]} />
        <primitive object={G.wings[1]} />
        {[-0.3, 0, 0.3].map((x, i) => (
          <mesh key={i} material={G.mid} position={[x * 0.8, -1.5, -0.32]} rotation={[-0.22, 0, x * 0.35]} scale={[0.17, 0.62, 0.06]} castShadow>
            <sphereGeometry args={[1, 16, 12]} />
          </mesh>
        ))}
      </group>
      <group ref={head} position={[0, 1.08, 0.1]}>
        <mesh material={G.brown} scale={[0.86, 0.7, 0.72]} castShadow receiveShadow>
          <sphereGeometry args={[1, 40, 30]} />
        </mesh>
        {[-1, 1].map((s, i) => (
          <group key={s}>
            <mesh material={G.brown} position={[s * 0.56, 0.6, 0.02]} rotation={[0.1, 0, -s * 0.5]} castShadow>
              <coneGeometry args={[0.19, 0.62, 14]} />
            </mesh>
            {/* facial disc, ray by ray */}
            {Array.from({ length: 13 }, (_, k) => {
              const a = (k / 13) * Math.PI * 2
              return (
                <mesh key={k} material={G.pale} position={[s * 0.33 + Math.cos(a) * 0.31, 0.03 + Math.sin(a) * 0.31, 0.56 - Math.abs(Math.cos(a)) * 0.05]} rotation-z={a - Math.PI / 2} scale={[0.075, 0.17, 0.05]}>
                  <sphereGeometry args={[1, 10, 8]} />
                </mesh>
              )
            })}
            <group position={[s * 0.33, 0.03, 0.62]} rotation-y={s * 0.16}>
              <mesh material={G.eye} rotation-x={Math.PI / 2}>
                <cylinderGeometry args={[0.24, 0.26, 0.1, 40]} />
              </mesh>
              <mesh material={G.dark} position-z={0.055} rotation-x={Math.PI / 2}>
                <cylinderGeometry args={[0.135, 0.135, 0.02, 32]} />
              </mesh>
              <mesh material={G.eye} position={[0.05, 0.055, 0.072]}>
                <sphereGeometry args={[0.032, 12, 10]} />
              </mesh>
              <mesh ref={(m) => void (lids.current[i] = m)} material={G.mid} position-z={0.075} rotation-x={0}>
                <circleGeometry args={[0.25, 32]} />
              </mesh>
            </group>
          </group>
        ))}
        <mesh material={G.beak} position={[0, -0.12, 0.76]} rotation-x={2.75} castShadow>
          <coneGeometry args={[0.09, 0.3, 4]} />
        </mesh>
      </group>
      {[-0.32, 0.32].map((x) => (
        <group key={x} position={[x, -1.28, 0.42]}>
          {[-0.1, 0, 0.1].map((d) => (
            <mesh key={d} material={G.beak} position={[d, 0, 0.04]} scale={[0.05, 0.14, 0.09]} castShadow>
              <sphereGeometry args={[1, 12, 10]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Night() {
  const S = useMemo(() => {
    const branch = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-3.4, 0.35, -0.2], [-2, 0.62, 0.1], [-0.6, 0.68, 0.22], [0.9, 0.7, 0.2], [2.2, 0.95, 0], [3.3, 1.5, -0.3]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 60, 0.2, 14)
    const twig = (p: number[][], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...(q as [number, number, number])))), 24, r, 8)
    const twigs = [twig([[1.9, 0.9, 0], [2.3, 1.5, 0.2], [2.9, 1.9, 0.3]], 0.07), twig([[-2.1, 0.62, 0.1], [-2.7, 1.1, 0.3], [-3.0, 1.7, 0.2]], 0.07), twig([[-1.5, 0.62, 0.2], [-1.8, 0.2, 0.4], [-2.4, -0.1, 0.4]], 0.055)]
    const leaf = new THREE.SphereGeometry(1, 14, 10).scale(0.13, 0.32, 0.03).translate(0, 0.3, 0)
    const leaves: [number, number, number, number, number][] = [[2.9, 1.9, 0.3, -0.7, 1], [2.65, 1.78, 0.3, 0.4, 0.9], [2.3, 1.5, 0.2, 0.9, 0.8], [2.35, 1.5, 0.2, -1.2, 0.85], [3.2, 1.45, -0.2, -1.1, 1], [-3.0, 1.7, 0.2, 0.3, 1], [-2.9, 1.45, 0.25, 1.4, 0.9], [-2.7, 1.12, 0.3, -0.7, 0.8], [-2.4, -0.1, 0.4, 1.9, 0.9], [-2.1, 0.02, 0.4, 2.9, 0.8], [-3.2, 0.45, -0.1, 0.9, 1], [1.4, 0.78, 0.2, -2.6, 0.8]]
    return { branch, twigs, leaf, leaves, bark: M('#8d7360'), green: M('#b9c7a2'), moon: M('#fff8e6'), sea: M('#cfc6b4'), star: new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 2, 2) }) }
  }, [])
  const stars = useMemo(() => {
    const out: [number, number, number, number][] = []
    for (let i = 0; i < 46; i++) {
      const r = (k: number) => {
        const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
        return v - Math.floor(v)
      }
      const x = (r(1) - 0.5) * 11
      const y = -0.6 + r(2) * 6.2
      if (Math.hypot(x - 0.3, y - 2.9) < 2.75) continue
      out.push([x, y, -2.2 - r(3), 0.03 + r(4) * 0.05])
    }
    return out
  }, [])
  return (
    <>
      <mesh material={S.moon} position={[0.3, 2.9, -2.1]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[2.35, 2.35, 0.1, 96]} />
      </mesh>
      {[[1.25, 4.35, 0.34], [-1.35, 3.6, 0.42], [1.7, 2.2, 0.28], [-1.3, 1.9, 0.2], [2.05, 3.3, 0.16]].map(([x, y, r]) => (
        <mesh key={x} material={S.sea} position={[x, y, -2.06]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[r, r, 0.1, 32]} />
        </mesh>
      ))}
      {stars.map(([x, y, z, s], i) => (
        <mesh key={i} material={S.star} position={[x, y, z]} scale={[s, s, s]}>
          <octahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
      <mesh geometry={S.branch} material={S.bark} castShadow receiveShadow />
      {S.twigs.map((g, i) => (
        <mesh key={i} geometry={g} material={S.bark} castShadow />
      ))}
      {S.leaves.map(([x, y, z, r, s], i) => (
        <mesh key={i} geometry={S.leaf} material={S.green} position={[x, y, z]} rotation={[0.2, 0.3, r]} scale={s * 1.25} castShadow />
      ))}
    </>
  )
}

export default function ScratchArt() {
  const fx = useMemo(createScratchEffect, [])
  const pad = useMemo(createPad, [])
  const look = useMemo(() => ({ x: -0.2, y: 0 }), [])
  const [mode, setMode] = useState<ScratchMode>('rainbow')
  const [hand, setHand] = useState<'scratch' | 'turn'>('scratch')
  useEffect(() => setScratchMode(fx, mode), [fx, mode])
  useEffect(() => {
    fx.uniforms!.tMask.value = pad.tex
    if (POSTER) return
    // one loose scribble under the copy shows that the coat can be scratched
    const mobile = window.innerWidth < 760
    let i = 0
    let last: [number, number] | null = null
    const id = setInterval(() => {
      const u = i++ / 46
      const p: [number, number] = mobile ? [0.08 + u * 0.36, 0.645 + Math.sin(u * 22) * 0.018] : [0.062 + u * 0.2, 0.8 + Math.sin(u * 24) * 0.026 - u * 0.02]
      if (last) pad.stroke(...last, ...p)
      last = p
      if (i > 46) clearInterval(id)
    }, 24)
    return () => clearInterval(id)
  }, [fx, pad])
  return (
    <StylePage
      fx={fx}
      background={scratchMeta.background}
      soft="#0c0b0f"
      accent="#ff5fa2"
      modes={scratchModes}
      mode={mode}
      onMode={setMode}
      param={{ label: '拖动', items: [{ value: 'scratch' as const, label: '刮开' }, { value: 'turn' as const, label: '转动' }], value: hand, onChange: setHand }}
      onDraw={hand === 'scratch' ? pad.stroke : undefined}
      onPointer={(x, y) => {
        look.x = x - 0.3
        look.y = y
        ;(fx.uniforms!.uGlint.value as THREE.Vector2).set(x, y)
      }}
      kicker="刮画 · 夜里的猫头鹰"
      title={
        <>
          颜色一直在，
          <br />
          刮开就看见
        </>
      }
      text="整张画只有刮痕和没刮到的黑。越亮的地方刮得越密、越宽，每一笔都顺着羽毛和树枝的走向。按住拖动就能自己刮。"
      note={NOTE[mode]}
      hint={hand === 'scratch' ? '按住拖动刮开黑蜡 · 过一会儿会慢慢合上' : '拖动转动画面'}
      camera={{ y: 2.9, z: 13, look: 2.45, posterZ: 12.2 }}
      lights={
        <>
          <ambientLight intensity={0.35} />
          <hemisphereLight args={['#ffffff', '#3a3440', 0.5]} />
          <directionalLight position={[-4, 7, 6]} intensity={2.5} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={6} shadow-camera-bottom={-4} shadow-bias={-0.0005} />
        </>
      }
    >
      {(spin) => (
        <Turntable spin={spin} speed={0.17} sway={0.16}>
          <Night />
          <Owl look={look} pad={pad} />
        </Turntable>
      )}
    </StylePage>
  )
}
