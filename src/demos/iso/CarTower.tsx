import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Seg } from '../../components/Seg'
import { IsoRig, POSTER } from '../../lib/iso'
import { COLS, EDGE, IN_X, OUT_X, PITCH, RISE, ROWS, Z, arrive, colX, createTower, parked, request, rowY, slotName, stepTower, type Car, type Tower } from './carTowerCore'
import { useScreenWarmup } from './isoWarmup'
import { useBakeStatic } from './staticMerge'

/*
 * 立体车库 — a stacker crane in a cut-open parking tower. The logic lives in carTowerCore.ts (one queue, one crane, every
 * car attached to exactly one thing); this file only draws its state.
 */

const C = { wall: '#f6f3ee', slab: '#d9d6ea', deep: '#4b4fa8', deep2: '#6a6ec6', steel: '#8d90b8', coral: '#f2745f', yellow: '#fcc84f', leaf: '#6fb08a', leaf2: '#93c9a1', road: '#8f91ac', line: '#fbfaf5', plaza: '#ece9f4', plaza2: '#dcd8ea', glass: '#3c4270', skin: '#f2c9a5' }
const PAINTS = ['#f2745f', '#4fa6a0', '#fdfbf6', '#6a8fe0', '#f29bb0', '#3f4668']
type V3 = [number, number, number]

function Box({ min, max, c, shadow = true }: { min: V3; max: V3; c: string; shadow?: boolean }) {
  return (
    <mesh position={[(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]} castShadow={shadow} receiveShadow>
      <boxGeometry args={[max[0] - min[0], max[1] - min[1], max[2] - min[2]]} />
      <meshLambertMaterial color={c} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ cars */

/** side profile extruded across the width, wheels and windows added; nose towards +z, wheels on y = 0 */
function carGeometry(kind: number, paint: string) {
  const parts: THREE.BufferGeometry[] = []
  const col = new THREE.Color()
  const add = (g: THREE.BufferGeometry, c: string) => {
    const n = g.index ? g.toNonIndexed() : g
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k)
    n.clearGroups()
    col.set(c)
    n.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n.attributes.position.count * 3 }, (_, i) => [col.r, col.g, col.b][i % 3]), 3))
    parts.push(n)
  }
  const profile = (pts: [number, number][], w: number, r = 0.05) => {
    // rounded corners: walk the polygon and cut each corner with a curve
    const s = new THREE.Shape()
    pts.forEach((p, i) => {
      const a = pts[(i + pts.length - 1) % pts.length]
      const b = pts[(i + 1) % pts.length]
      const cut = (q: [number, number]) => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1])
        const k = Math.min(0.45, r / l)
        return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] as const
      }
      const u = cut(a)
      const v = cut(b)
      if (i === 0) s.moveTo(u[0], u[1])
      else s.lineTo(u[0], u[1])
      s.quadraticCurveTo(p[0], p[1], v[0], v[1])
    })
    const bev = 0.035
    return new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -w / 2 + bev).rotateY(-Math.PI / 2)
  }
  const W = 0.86
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c)
  if (kind === 1) {
    // van
    add(profile([[-0.9, 0.14], [0.92, 0.14], [0.93, 0.42], [0.72, 0.52], [0.52, 0.86], [-0.9, 0.86]], W, 0.07), paint)
    add(profile([[0.44, 0.52], [0.7, 0.54], [0.52, 0.8], [0.44, 0.8]], W + 0.03, 0.02), C.glass)
    box(W + 0.03, 0.22, 0.42, 0, 0.67, 0.12, C.glass)
    box(W + 0.012, 0.07, 1.66, 0, 0.32, -0.02, '#fdfbf6')
  } else if (kind === 2) {
    // small hatchback
    add(profile([[-0.72, 0.14], [0.74, 0.14], [0.76, 0.42], [0.46, 0.5], [-0.72, 0.52]], W, 0.08), paint)
    add(profile([[-0.68, 0.46], [0.42, 0.46], [0.16, 0.84], [-0.56, 0.84]], W - 0.1, 0.09), C.glass)
    add(profile([[-0.6, 0.78], [0.2, 0.78], [0.13, 0.87], [-0.54, 0.87]], W - 0.07, 0.03), paint)
    box(W - 0.06, 0.36, 0.06, 0, 0.64, -0.2, paint)
  } else {
    // saloon, or taxi with a sign
    add(profile([[-0.94, 0.14], [0.94, 0.14], [0.95, 0.4], [0.52, 0.47], [-0.92, 0.49]], W, 0.07), kind === 3 ? C.yellow : paint)
    add(profile([[-0.68, 0.44], [0.46, 0.44], [0.2, 0.78], [-0.46, 0.78]], W - 0.1, 0.08), C.glass)
    add(profile([[-0.5, 0.73], [0.24, 0.73], [0.17, 0.81], [-0.43, 0.81]], W - 0.07, 0.03), kind === 3 ? C.yellow : paint)
    box(W - 0.06, 0.32, 0.06, 0, 0.6, -0.12, kind === 3 ? C.yellow : paint)
    if (kind === 3) {
      box(0.3, 0.1, 0.14, 0, 0.86, -0.12, '#fdfbf6')
      box(W + 0.012, 0.08, 0.9, 0, 0.32, -0.05, C.glass)
    }
  }
  const nose = kind === 2 ? 0.76 : 0.95
  const tail = kind === 2 ? -0.72 : kind === 1 ? -0.9 : -0.94
  for (const s of [-1, 1]) {
    box(0.17, 0.09, 0.03, s * 0.29, 0.33, nose, '#fff6d8')
    box(0.15, 0.09, 0.03, s * 0.3, 0.36, tail - 0.03, '#d8453a')
    for (const z of [nose - 0.36, tail + 0.36]) {
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.13, 18).rotateZ(Math.PI / 2).translate(s * 0.375, 0.17, z), '#2e3150')
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12).rotateZ(Math.PI / 2).translate(s * 0.377, 0.17, z), '#e8e6f2')
    }
  }
  const g = mergeGeometries(parts)!
  parts.forEach((p) => p.dispose())
  return g
}

function Cars({ tower, onAsk }: { tower: Tower; onAsk: (c: Car) => void }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const pins = useRef<(THREE.Group | null)[]>([])
  const hover = useRef(-1)
  const t = useRef(0)
  const S = useMemo(() => ({ geos: tower.cars.map((c) => carGeometry(c.kind, PAINTS[c.paint])), mat: new THREE.MeshLambertMaterial({ vertexColors: true }), up: tower.cars.map(() => 0) }), [tower])
  useEffect(() => () => (S.geos.forEach((g) => g.dispose()), S.mat.dispose()), [S])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    t.current += dt
    tower.cars.forEach((c, i) => {
      const m = refs.current[i]!
      m.visible = c.at !== 'away'
      m.position.set(c.x, c.y, c.z)
      m.rotation.y = c.yaw
      const want = hover.current === i && c.at === 'slot' ? 1 : 0
      S.up[i] += (want - S.up[i]) * (1 - Math.exp(-dt * 14))
      // grows in and out at the edge of the plot
      const edge = Math.min(1, Math.max(0, (EDGE - Math.abs(c.x)) / 0.9))
      m.scale.setScalar(Math.max(0.001, edge) * (1 + S.up[i] * 0.09))
      const p = pins.current[i]!
      const k = c.wanted ? 1 : 0
      const s = p.scale.x + (k - p.scale.x) * (1 - Math.exp(-dt * 12))
      p.scale.setScalar(Math.max(0.0001, s))
      p.visible = s > 0.02
      // in front of the slot, above the bonnet
      p.position.set(c.x, c.y + 1.02 + Math.sin(t.current * 5) * 0.05, c.z + 0.75)
      p.rotation.y = t.current * 2
    })
  })
  const over = (i: number) => (e: ThreeEvent<PointerEvent>) => {
    if (tower.cars[i].at !== 'slot') return
    e.stopPropagation()
    hover.current = i
    document.body.style.cursor = tower.cars[i].wanted ? '' : 'pointer'
  }
  return (
    <>
      {tower.cars.map((c, i) => (
        <group key={c.id}>
          <mesh
            ref={(m) => void (refs.current[i] = m)}
            geometry={S.geos[i]}
            material={S.mat}
            castShadow
            receiveShadow
            onPointerOver={over(i)}
            onPointerOut={() => {
              if (hover.current === i) hover.current = -1
              document.body.style.cursor = ''
            }}
            onClick={(e) => {
              if (c.at !== 'slot') return
              e.stopPropagation()
              document.body.style.cursor = ''
              onAsk(c)
            }}
          />
          <group ref={(g) => void (pins.current[i] = g)} scale={0.0001}>
            <mesh rotation-x={Math.PI} position-y={0.02}>
              <coneGeometry args={[0.15, 0.24, 4]} />
              <meshBasicMaterial color={C.coral} />
            </mesh>
          </group>
        </group>
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ building */

const LEFT = colX(0) - PITCH / 2
const RIGHT = colX(COLS - 1) + PITCH / 2
const BACK = Z.rack - 1.15
const TOP = rowY(ROWS - 1) + RISE

function Tree({ x, z, s = 1, c = C.leaf }: { x: number; z: number; s?: number; c?: string }) {
  return (
    <group position={[x, 0.06, z]} scale={s}>
      <mesh position-y={0.28} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 0.56, 8]} />
        <meshLambertMaterial color="#a98467" />
      </mesh>
      <mesh position-y={0.95} scale={[0.52, 0.62, 0.52]} castShadow receiveShadow>
        <sphereGeometry args={[1, 20, 16]} />
        <meshLambertMaterial color={c} />
      </mesh>
    </group>
  )
}

function Building() {
  const g = useRef<THREE.Group>(null)
  useBakeStatic(g)
  const xs = Array.from({ length: COLS + 1 }, (_, i) => LEFT + i * PITCH)
  return (
    <group ref={g}>
      {/* ground */}
      <Box min={[-8.4, -0.5, -4.4]} max={[8.4, 0, 7.4]} c={C.plaza} />
      <Box min={[-8.4, 0, 4.72]} max={[8.4, 0.03, 6.8]} c={C.road} shadow={false} />
      {Array.from({ length: 12 }, (_, i) => (
        <Box key={i} min={[-7.9 + i * 1.4, 0.03, 6.62]} max={[-7.2 + i * 1.4, 0.04, 6.68]} c={C.line} shadow={false} />
      ))}
      {[IN_X, OUT_X].map((x, i) => (
        <group key={x}>
          {/* pads and the drives leading to them */}
          <Box min={[x - 0.72, 0, 2.15]} max={[x + 0.72, 0.06, 4.75]} c={i ? '#f7c9bd' : '#c9e3d8'} shadow={false} />
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[x, 0.066, 4.45 - k * 0.12 - (i ? 0.05 : 0)]} rotation={[-Math.PI / 2, 0, i ? Math.PI : 0]} visible={k === 0}>
              <circleGeometry args={[0.2, 3, Math.PI / 2]} />
              <meshLambertMaterial color={i ? C.coral : C.leaf} />
            </mesh>
          ))}
          {/* a light portal over each pad */}
          {[-1, 1].map((s) => (
            <Box key={s} min={[x + s * 0.8 - 0.05, 0, 4.2]} max={[x + s * 0.8 + 0.05, 1.35, 4.3]} c={i ? C.coral : C.leaf} />
          ))}
          <Box min={[x - 0.85, 1.35, 4.16]} max={[x + 0.85, 1.52, 4.34]} c={i ? C.coral : C.leaf} />
        </group>
      ))}
      {/* the machine's lane */}
      <Box min={[LEFT, 0, 0.0]} max={[RIGHT, 0.05, 1.95]} c={C.plaza2} shadow={false} />
      {[0.35, 1.55].map((z) => (
        <Box key={z} min={[LEFT - 0.1, 0.05, z - 0.04]} max={[RIGHT + 0.1, 0.1, z + 0.04]} c={C.steel} shadow={false} />
      ))}
      {/* rack: back wall, side wall, decks, posts */}
      <Box min={[LEFT - 0.12, 0, BACK - 0.14]} max={[RIGHT + 0.12, TOP + 0.1, BACK]} c={C.deep} />
      <Box min={[LEFT - 0.14, 0, BACK]} max={[LEFT, TOP + 0.1, -0.12]} c={C.deep2} />
      {Array.from({ length: ROWS }, (_, r) => (
        <group key={r}>
          {/* open racking: two rails per car, so the cars below stay in sight */}
          <Box min={[LEFT, rowY(r) - 0.1, BACK]} max={[RIGHT, rowY(r), BACK + 0.5]} c={C.slab} />
          <Box min={[LEFT, rowY(r) - 0.14, -0.24]} max={[RIGHT, rowY(r) - 0.03, -0.14]} c={C.deep2} />
          {Array.from({ length: COLS * 2 }, (_, i) => {
            const x = colX(i >> 1) + (i % 2 ? 0.375 : -0.375)
            return <Box key={i} min={[x - 0.1, rowY(r) - 0.08, BACK + 0.4]} max={[x + 0.1, rowY(r), -0.16]} c={C.slab} />
          })}
        </group>
      ))}
      {xs.map((x) => (
        <group key={x}>
          <Box min={[x - 0.045, 0, -0.24]} max={[x + 0.045, TOP, -0.14]} c={C.wall} />
          <Box min={[x - 0.045, 0, BACK]} max={[x + 0.045, TOP, BACK + 0.1]} c={C.wall} />
        </group>
      ))}
      {/* roof with a garden */}
      <Box min={[LEFT - 0.2, TOP, BACK - 0.2]} max={[RIGHT + 0.2, TOP + 0.16, 0.02]} c={C.wall} />
      <Box min={[LEFT + 0.05, TOP + 0.16, BACK + 0.05]} max={[RIGHT - 0.05, TOP + 0.22, -0.23]} c={C.leaf2} shadow={false} />
      {[-3.4, -2.5, 3.2].map((x, i) => (
        <mesh key={x} position={[x, TOP + 0.55, -1.5 + i * 0.25]} scale={[0.42, 0.46, 0.42]} castShadow receiveShadow>
          <sphereGeometry args={[1, 18, 14]} />
          <meshLambertMaterial color={i % 2 ? C.leaf2 : C.leaf} />
        </mesh>
      ))}
      <Box min={[1.4, TOP + 0.22, -2.1]} max={[2.5, TOP + 0.75, -1.1]} c={C.wall} />
      <Box min={[1.55, TOP + 0.75, -1.95]} max={[2.35, TOP + 0.8, -1.25]} c={C.steel} />
      {/* top rail the crane hangs from */}
      <Box min={[LEFT - 0.05, TOP + 0.02, 0.9]} max={[RIGHT + 0.05, TOP + 0.14, 1.0]} c={C.steel} />
      {[LEFT, RIGHT].map((x) => (
        <Box key={x} min={[x - 0.05, TOP + 0.02, -0.1]} max={[x + 0.05, TOP + 0.14, 1.0]} c={C.steel} />
      ))}
      <Tree x={-6.7} z={-2.4} s={1.5} />
      <Tree x={-5.7} z={-3.4} s={1.15} c={C.leaf2} />
      <Tree x={6.6} z={-2.6} s={1.35} />
      <Tree x={7.3} z={-1.2} s={1.0} c={C.leaf2} />
      <Tree x={-7.3} z={2.4} s={1.0} c={C.leaf2} />
      <Tree x={-0.75} z={3.7} s={0.85} />
      <Tree x={0.85} z={3.7} s={0.95} c={C.leaf2} />
      <Box min={[-1.7, 0, 3.2]} max={[1.7, 0.12, 4.2]} c={C.wall} />
      <Box min={[-1.6, 0.12, 3.3]} max={[1.6, 0.15, 4.1]} c={C.leaf2} shadow={false} />
      <Box min={[-6.9, 0.18, 1.0]} max={[-6.5, 0.26, 2.2]} c={C.coral} />
      <Box min={[-6.85, 0, 1.1]} max={[-6.55, 0.18, 1.2]} c={C.steel} />
      <Box min={[-6.85, 0, 2.0]} max={[-6.55, 0.18, 2.1]} c={C.steel} />
    </group>
  )
}

/** the sign on the roof: P and the number of free places */
function Sign({ free }: { free: number }) {
  const S = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    return { c, map }
  }, [])
  useEffect(() => () => S.map.dispose(), [S])
  useEffect(() => {
    const g = S.c.getContext('2d', { willReadFrequently: true })!
    g.fillStyle = C.deep
    g.fillRect(0, 0, 512, 256)
    g.fillStyle = '#fff'
    g.font = '800 200px "SF Pro Display","Helvetica Neue",Arial,sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('P', 118, 136)
    g.fillStyle = free ? '#ffd766' : '#ff9d8a'
    g.font = '600 76px "PingFang SC","Microsoft YaHei",sans-serif'
    g.fillText('余', 250, 136)
    g.font = '700 150px "SF Pro Display","Helvetica Neue",Arial,sans-serif'
    g.fillText(String(free), 400, 138)
    S.map.needsUpdate = true
  }, [S, free])
  return (
    <group position={[-0.55, TOP + 0.95, -0.35]}>
      <mesh castShadow>
        <boxGeometry args={[2.5, 1.25, 0.16]} />
        <meshLambertMaterial color={C.deep2} />
      </mesh>
      <mesh position-z={0.085}>
        <planeGeometry args={[2.36, 1.12]} />
        <meshBasicMaterial map={S.map} toneMapped={false} />
      </mesh>
      {[-0.9, 0.9].map((x) => (
        <mesh key={x} position={[x, -0.72, 0]}>
          <boxGeometry args={[0.1, 0.4, 0.1]} />
          <meshLambertMaterial color={C.steel} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ crane and the person waiting */

function Crane({ tower }: { tower: Tower }) {
  const mast = useRef<THREE.Group>(null)
  const deck = useRef<THREE.Group>(null)
  const forks = useRef<(THREE.Mesh | null)[]>([])
  const plate = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const k = tower.crane
    mast.current!.position.x = k.x
    deck.current!.position.y = k.y
    // telescopic arms: two stages share the reach
    forks.current.forEach((f, i) => f && (f.position.z = k.fork * (i < 2 ? 0.5 : 1)))
    plate.current!.rotation.y = k.yaw
  })
  return (
    <group ref={mast} position-z={Z.lane}>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.68, TOP / 2 + 0.05, -0.86]} castShadow>
            <boxGeometry args={[0.1, TOP, 0.12]} />
            <meshLambertMaterial color={C.yellow} />
          </mesh>
          <mesh position={[s * 0.68, 0.17, 0]} castShadow>
            <boxGeometry args={[0.16, 0.14, 1.9]} />
            <meshLambertMaterial color={C.deep} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, TOP - 0.02, -0.86]} castShadow>
        <boxGeometry args={[1.46, 0.14, 0.16]} />
        <meshLambertMaterial color={C.yellow} />
      </mesh>
      <mesh position={[0, TOP + 0.08, -0.4]}>
        <boxGeometry args={[0.16, 0.1, 0.9]} />
        <meshLambertMaterial color={C.deep} />
      </mesh>
      <group ref={deck}>
        <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.3, 0.1, 1.85]} />
          <meshLambertMaterial color={C.coral} />
        </mesh>
        {/* cable to the head of the mast */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.68, 0.05, -0.76]} castShadow>
            <boxGeometry args={[0.2, 0.42, 0.12]} />
            <meshLambertMaterial color={C.coral} />
          </mesh>
        ))}
        <mesh ref={plate} position-y={-0.035} receiveShadow>
          <cylinderGeometry args={[0.6, 0.6, 0.04, 40]} />
          <meshLambertMaterial color={C.wall} />
        </mesh>
        {[-0.2, 0.2, -0.2, 0.2].map((x, i) => (
          <mesh key={i} ref={(m) => void (forks.current[i] = m)} position={[x, i < 2 ? -0.03 : -0.005, 0]}>
            <boxGeometry args={[0.14, 0.03, 1.5]} />
            <meshLambertMaterial color={i < 2 ? C.steel : C.glass} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Waiting({ tower }: { tower: Tower }) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current += Math.min(dt, 1 / 30)
    const k = tower.walker
    // walks in from the kerb; gone with the car
    g.current!.visible = k > 0.03
    g.current!.position.set(OUT_X + 1.25 + (1 - k) * 1.6, 0.06 + Math.abs(Math.sin(t.current * 9)) * 0.05 * (k < 0.93 ? 1 : 0), 3.3)
    g.current!.scale.setScalar(Math.min(1, k * 2.2) * 1.12)
    g.current!.rotation.y = -Math.PI / 2 + Math.sin(t.current * 0.9) * 0.35
  })
  return (
    <group ref={g}>
      <mesh position-y={0.17} castShadow>
        <cylinderGeometry args={[0.085, 0.075, 0.34, 10]} />
        <meshLambertMaterial color={C.glass} />
      </mesh>
      <mesh position-y={0.5} castShadow>
        <cylinderGeometry args={[0.1, 0.15, 0.4, 12]} />
        <meshLambertMaterial color={C.yellow} />
      </mesh>
      <mesh position-y={0.8} castShadow>
        <sphereGeometry args={[0.115, 16, 12]} />
        <meshLambertMaterial color={C.skin} />
      </mesh>
      <mesh position={[0, 0.84, -0.02]} castShadow>
        <sphereGeometry args={[0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshLambertMaterial color="#5b3f38" />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ page */

type Ui = { free: number; text: string; queue: string; wait: number }
const snap = (t: Tower): Ui => ({ free: COLS * ROWS - parked(t), text: t.text, queue: t.requests.map((c) => slotName(c.slot)).join('|'), wait: Math.round(t.lastWait) })

function Driver({ tower, speed, onUi }: { tower: Tower; speed: RefObject<number>; onUi: (u: Ui) => void }) {
  const last = useRef('')
  const warm = useRef(false)
  useScreenWarmup()
  useFrame((_, raw) => {
    if (!warm.current) {
      warm.current = true
      // open on a busy moment
      for (let i = 0; i < (POSTER ? 680 : 200); i++) stepTower(tower, 1 / 60)
    }
    if (!POSTER) {
      const dt = Math.min(raw, 1 / 20) * speed.current
      const n = Math.ceil(dt * 60)
      for (let i = 0; i < n; i++) stepTower(tower, dt / n)
    }
    const u = snap(tower)
    const key = JSON.stringify(u)
    if (key !== last.current) {
      last.current = key
      onUi(u)
    }
  })
  return null
}

export default function CarTower() {
  const tower = useMemo(createTower, [])
  const [ui, setUi] = useState<Ui>(() => snap(tower))
  const [mode, setMode] = useState<'auto' | 'manual'>('auto')
  const [fast, setFast] = useState(false)
  const [say, setSay] = useState<{ n: number; text: string } | null>(null)
  const speed = useRef(1)
  speed.current = fast ? 2.5 : 1
  useEffect(() => {
    if (!say) return
    const id = setTimeout(() => setSay(null), 2600)
    return () => clearTimeout(id)
  }, [say])
  useEffect(() => () => void (document.body.style.cursor = ''), [])
  const ask = (c: Car) => request(tower, c)
  const queue = ui.queue ? ui.queue.split('|') : []
  return (
    <div className="stage ctw">
      <style>{css}</style>
      <Canvas orthographic flat shadows="percentage" dpr={[1, 2]} camera={{ near: 0.1, far: 300 }} gl={{ antialias: true, alpha: true }}>
        <IsoRig fit={POSTER ? 18.5 : 22} mobileFit={18.5} mobileOffsetY={0.15} offset={[0.195, 0.015]} target={[0, 2.6, 1]} />
        <hemisphereLight args={['#ffffff', '#cfc6e6', 1.85]} />
        <directionalLight
          position={[7, 15, 11]}
          intensity={2.0}
          color="#fff4e2"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-11}
          shadow-camera-right={11}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
          shadow-camera-far={44}
          shadow-bias={-0.0005}
          shadow-normalBias={0.03}
          shadow-radius={3}
        />
        <Building />
        <Sign free={ui.free} />
        <Crane tower={tower} />
        <Cars tower={tower} onAsk={ask} />
        <Waiting tower={tower} />
        <Driver tower={tower} speed={speed} onUi={setUi} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            车停门口，
            <br />
            剩下的它来
          </h1>
          <p className="ctw-text">一台升降机管着 {COLS * ROWS} 个车位。横移和升降同时进行，路上还顺手给车掉个头，取车时就能直接开走。点一辆停着的车，把它叫下来。</p>
          <div className="ctw-card">
            <div className="ctw-now">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.b key={say ? `s${say.n}` : ui.text} className={say ? 'no' : ''} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
                  {say?.text ?? ui.text}
                </motion.b>
              </AnimatePresence>
            </div>
            <p className="ctw-row">
              <span>排队取车</span>
              {queue.length ? queue.slice(0, 3).map((q) => <em key={q}>{q}</em>) : <span className="dim">没有别的车</span>}
              {queue.length > 3 && <span className="dim">还有 {queue.length - 3} 辆</span>}
            </p>
            <p className="ctw-row">
              <span>上一位等了</span>
              {ui.wait ? <strong>{ui.wait} 秒</strong> : <span className="dim">还没有</span>}
            </p>
          </div>
        </motion.div>
        <div className="dock">
          <Seg
            items={[
              { value: 'auto' as const, label: '自动营业' },
              { value: 'manual' as const, label: '我来调度' },
            ]}
            value={mode}
            onChange={(m) => {
              tower.auto = m === 'auto'
              setMode(m)
            }}
          />
          <span className="dock-sep" />
          <button className="seg" onClick={() => !arrive(tower) && setSay({ n: Date.now(), text: ui.free <= 1 ? '快满了，先取走几辆' : '门口还有车，稍等' })}>
            <span>来一辆</span>
          </button>
          <button
            className="seg"
            onClick={() => {
              const c = tower.cars.filter((x) => x.at === 'slot' && !x.wanted)
              if (c.length) ask(c[Math.floor(Math.random() * c.length)])
              else setSay({ n: Date.now(), text: '库里没有能取的车了' })
            }}
          >
            <span>取一辆</span>
          </button>
          <span className="dock-sep" />
          <button className="seg" aria-pressed={fast} onClick={() => setFast((f) => !f)}>
            {fast && <motion.span layoutId="ctw-fast" className="seg-bg" />}
            <span>快进</span>
          </button>
        </div>
        <p className="hint">点停着的车，叫它下来</p>
      </div>
    </div>
  )
}

const css = `
.ctw { background: radial-gradient(110% 90% at 66% 40%, #f6f4fb 0%, #e6e3f3 55%, #d2cee6 100%); }
.ctw canvas { display: block; }
.ctw .scrim { --soft-bg: #ebe8f5; }
.ctw .hero-copy { width: min(390px, calc(100% - 48px)); }
.ctw .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.ctw-card { margin-top: 24px; }
.ctw-now { height: 28px; }
.ctw-now b { display: block; font: 600 18px/28px var(--display); white-space: nowrap; color: #4b4fa8; }
.ctw-now b.no { color: #c0432b; }
.hero-copy .ctw-row { display: flex; align-items: center; gap: 8px; margin: 8px 0 0; min-height: 26px; font: 500 13px/1 var(--sans); color: var(--fg); white-space: nowrap; }
.ctw-row > span:first-child { width: 74px; color: var(--fg-2); }
.ctw-row em { padding: 6px 9px; border-radius: 999px; background: #f2745f; color: #fff; }
.ctw-row em ~ em { background: rgba(75, 79, 168, .12); color: #4b4fa8; }
.ctw-row .dim { color: var(--fg-2); }
.ctw-row strong { font-weight: 600; font-variant-numeric: tabular-nums; }
@media (max-width: 760px) {
  .ctw .hero-copy h1 { font-size: 28px; }
  .ctw .hero-copy h1 br, .ctw-text { display: none; }
  .ctw-card { margin-top: 8px; }
  .ctw-now b { font-size: 16px; }
  .hero-copy .ctw-row { margin-top: 2px; }
  .ctw .dock .seg { padding: 0 10px; flex: none; }
}
`
