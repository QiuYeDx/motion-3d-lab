import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { IsoRig, POSTER } from '../../lib/iso'
import { GATE_X, RISE, advise, createLock, describe, ease, operate, stepLock, waterAt, type Lock, type Part } from './canalLockCore'
import { useScreenWarmup } from './isoWarmup'
import { useBakeStatic } from './staticMerge'

/*
 * 运河船闸 — a slice through a canal at a lock. The near bank is cut away, so the water is a block you look into: the
 * hulls, the gates and the two culverts that fill and empty the chamber are all visible. canalLockCore decides what
 * may move; this file only draws it.
 */

const Z1 = 1.15 // the cut face
const ZB = -1.15 // back wall of the narrow part
const ZW = -2.55 // back wall of the wide pools
const ZE = -6
const X0 = -10.4
const X1 = 10.4
const NARROW = 4.8
const UP = RISE + 0.36 // top of the upper bank
const LOW = 0.36
const BED = -0.95
const BASE = -2.3

const C = {
  stone: '#f1e4d2',
  stone2: '#e2cfb8',
  coping: '#fff8ec',
  grass: '#a5d0a0',
  grass2: '#8fc293',
  earth: '#d8a68a',
  earth2: '#bf8672',
  earth3: '#a26c62',
  path: '#f3dcbc',
  timber: '#3f5068',
  white: '#ffffff',
  coral: '#ef7b5f',
  coral2: '#d9614a',
  yellow: '#f6c453',
  teal: '#3f9aa6',
  trunk: '#9c6f5c',
  leaf: '#6db58a',
  leaf2: '#86c79a',
  window: '#5a7890',
}

type V3 = [number, number, number]

function Box({ min, max, c, shadow = true }: { min: V3; max: V3; c: string; shadow?: boolean }) {
  return (
    <mesh position={[(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]} castShadow={shadow} receiveShadow>
      <boxGeometry args={[max[0] - min[0], max[1] - min[1], max[2] - min[2]]} />
      <meshLambertMaterial color={c} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ ground */

/** earth in three strata under a bed at height `top`, flush with the cut */
function Strata({ x0, x1, top }: { x0: number; x1: number; top: number }) {
  const a = Math.min(top - 0.12, -1.35)
  return (
    <>
      <Box min={[x0, top - 0.12, ZE]} max={[x1, top, Z1]} c={C.stone2} />
      {top - 0.12 > a && <Box min={[x0, a, ZE]} max={[x1, top - 0.12, Z1]} c={C.earth} />}
      <Box min={[x0, -1.85, ZE]} max={[x1, a, Z1]} c={C.earth2} />
      <Box min={[x0, BASE, ZE]} max={[x1, -1.85, Z1]} c={C.earth3} />
    </>
  )
}

function Bank({ x0, x1, z1, top, from }: { x0: number; x1: number; z1: number; top: number; from: number }) {
  return (
    <>
      <Box min={[x0, from, ZE]} max={[x1, top - 0.1, z1]} c={C.stone} />
      <Box min={[x0, top - 0.1, ZE]} max={[x1, top, z1 - 0.34]} c={C.grass} />
      <Box min={[x0, top - 0.1, z1 - 0.34]} max={[x1, top + 0.03, z1 + 0.05]} c={C.coping} />
    </>
  )
}

function Tree({ p, s = 1, round = true }: { p: V3; s?: number; round?: boolean }) {
  return (
    <group position={p} scale={s}>
      <mesh position-y={0.35} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 0.7, 7]} />
        <meshLambertMaterial color={C.trunk} />
      </mesh>
      {round ? (
        <>
          <mesh position-y={1.05} castShadow>
            <icosahedronGeometry args={[0.55, 2]} />
            <meshLambertMaterial color={C.leaf} />
          </mesh>
          <mesh position={[0.28, 1.35, 0.18]} castShadow>
            <icosahedronGeometry args={[0.34, 2]} />
            <meshLambertMaterial color={C.leaf2} />
          </mesh>
        </>
      ) : (
        [0, 1, 2].map((i) => (
          <mesh key={i} position-y={0.75 + i * 0.42} castShadow>
            <coneGeometry args={[0.52 - i * 0.12, 0.66, 9]} />
            <meshLambertMaterial color={i % 2 ? C.leaf2 : C.leaf} />
          </mesh>
        ))
      )}
    </group>
  )
}

function Tunnel({ side }: { side: -1 | 1 }) {
  const base = side < 0 ? RISE : 0
  const x0 = side < 0 ? X0 : 7.75
  const x1 = side < 0 ? -7.75 : X1
  const top = base + 2.15
  return (
    <>
      <Box min={[x0, base - 0.95, ZE]} max={[x1, top, Z1]} c={C.stone} />
      <Box min={[x0, top, ZE]} max={[x1, top + 0.14, Z1 + 0.06]} c={C.coping} />
      <Box min={[x0, top + 0.14, ZE]} max={[x1 - (side < 0 ? 0.3 : 0), top + 0.42, Z1 - 0.3]} c={C.grass} />
      <Box min={[x0 + (side > 0 ? 0.6 : 0), top + 0.42, ZE]} max={[x1 - (side < 0 ? 0.9 : 0.4), top + 0.72, Z1 - 1.2]} c={C.grass2} />
      {/* courses of stone on the cut face */}
      {[0.35, 0.8, 1.25, 1.7].map((y, i) => (
        <Box key={y} min={[x0 + (i % 2 ? 0.3 : 0.7), base + y, Z1]} max={[x1 - (i % 2 ? 0.9 : 0.4), base + y + 0.05, Z1 + 0.02]} c={C.stone2} shadow={false} />
      ))}
    </>
  )
}

/** the mouth of the upper tunnel, the only one that faces the viewer */
function Arch() {
  const [hole, rim] = useMemo(() => {
    // drawn in (−z, y), then turned to face +x
    const shape = (g: number) => {
      const s = new THREE.Shape()
      s.moveTo(-0.98 - g, 0)
      s.lineTo(-0.98 - g, 0.72)
      s.bezierCurveTo(-0.98 - g, 1.62 + g, 2.4 + g, 1.62 + g, 2.4 + g, 0.72)
      s.lineTo(2.4 + g, 0)
      return new THREE.ShapeGeometry(s, 24).rotateY(Math.PI / 2)
    }
    return [shape(0), shape(0.14)]
  }, [])
  return (
    <group position={[-7.75, RISE, 0]}>
      <mesh geometry={rim} position-x={0.012} receiveShadow>
        <meshLambertMaterial color={C.coping} />
      </mesh>
      <mesh geometry={hole} position-x={0.024}>
        <meshLambertMaterial color="#33475a" />
      </mesh>
    </group>
  )
}

/** everything that never moves: baked into one mesh */
function Land() {
  const g = useRef<THREE.Group>(null)
  useBakeStatic(g)
  return (
    <group ref={g}>
      <Strata x0={X0} x1={-GATE_X - 0.12} top={RISE - 0.95} />
      <Strata x0={-GATE_X - 0.12} x1={X1} top={BED} />
      {/* banks: upper pool, the lock itself, lower pool */}
      <Bank x0={-7.75} x1={-NARROW} z1={ZW} top={UP} from={RISE - 0.95} />
      <Bank x0={-NARROW} x1={NARROW} z1={ZB} top={UP} from={BED} />
      <Bank x0={NARROW} x1={7.75} z1={ZW} top={LOW} from={BED} />
      <Tunnel side={-1} />
      <Tunnel side={1} />
      <Arch />
      {/* wall joints inside the chamber make the changing level readable */}
      {[-0.5, 0.05, 0.6, 1.15, 1.7].map((y) => (
        <Box key={y} min={[-GATE_X, y, ZB]} max={[NARROW, y + 0.035, ZB + 0.012]} c={C.stone2} shadow={false} />
      ))}
      {/* a ladder and a depth board */}
      {Array.from({ length: 9 }, (_, i) => (
        <Box key={i} min={[-1.95, -0.6 + i * 0.29, ZB]} max={[-1.6, -0.55 + i * 0.29, ZB + 0.07]} c={C.coral} shadow={false} />
      ))}
      <Box min={[-2.25, BED, ZB]} max={[-2.1, UP - 0.1, ZB + 0.02]} c={C.white} shadow={false} />
      {Array.from({ length: 7 }, (_, i) => (
        <Box key={i} min={[-2.25, BED + 0.2 + i * 0.4, ZB]} max={[-2.1, BED + 0.4 + i * 0.4, ZB + 0.03]} c={C.timber} shadow={false} />
      ))}
      {/* towpath and the steps down to the lower bank */}
      <Box min={[-7.4, UP - 0.02, -5.35]} max={[NARROW, UP + 0.015, -4.75]} c={C.path} shadow={false} />
      <Box min={[NARROW, LOW - 0.02, -5.35]} max={[7.75, LOW + 0.015, -4.75]} c={C.path} shadow={false} />
      {Array.from({ length: 6 }, (_, i) => (
        <Box key={i} min={[NARROW + i * 0.27, LOW, -5.35]} max={[NARROW + (i + 1) * 0.27, UP - (i + 1) * (RISE / 7), -4.75]} c={i % 2 ? C.stone : C.coping} />
      ))}
      <Cottage />
      <Mill />
      <Tree p={[-6.9, UP, -3.6]} s={1.05} />
      <Tree p={[-5.7, UP, -5.7]} round={false} s={1.1} />
      <Tree p={[0.1, UP, -5.75]} round={false} />
      <Tree p={[3.9, UP, -5.7]} s={1.1} />
      <Tree p={[6.9, LOW, -3.7]} round={false} s={1.15} />
      <Tree p={[7.2, LOW, -5.65]} s={0.95} />
      <Tree p={[-9.4, RISE + 2.6, -3.4]} s={0.9} />
      <Tree p={[-8.9, RISE + 2.55, -5.1]} round={false} s={0.9} />
      <Tree p={[9.3, 2.55, -4.3]} s={1.05} />
      <Tree p={[8.9, 2.55, -1.7]} round={false} s={0.8} />
      {/* mooring posts, lamps, flowers */}
      {[-7.2, -5.4].map((x) => (
        <Box key={x} min={[x - 0.07, UP, ZW - 0.24]} max={[x + 0.07, UP + 0.24, ZW - 0.1]} c={C.timber} />
      ))}
      {[5.4, 7.2].map((x) => (
        <Box key={x} min={[x - 0.07, LOW, ZW - 0.24]} max={[x + 0.07, LOW + 0.24, ZW - 0.1]} c={C.timber} />
      ))}
      {[-4.3, 0, 4.45].map((x) => (
        <group key={x} position={[x, UP, -4.5]}>
          <Box min={[-0.03, 0, -0.03]} max={[0.03, 1.15, 0.03]} c={C.timber} />
          <Box min={[-0.11, 1.15, -0.11]} max={[0.11, 1.38, 0.11]} c={C.yellow} />
          <Box min={[-0.14, 1.38, -0.14]} max={[0.14, 1.43, 0.14]} c={C.timber} />
        </group>
      ))}
      {Array.from({ length: 26 }, (_, i) => {
        const r = (n: number) => {
          const v = Math.sin((i + 1) * n) * 43758.5453
          return v - Math.floor(v)
        }
        const x = -7.4 + r(12.98) * 12
        return <Box key={i} min={[x, UP, -5.9 + r(78.2) * 0.45]} max={[x + 0.09, UP + 0.12, -5.81 + r(78.2) * 0.45]} c={[C.coral, C.yellow, C.white][i % 3]} shadow={false} />
      })}
    </group>
  )
}

function Cottage() {
  const roof = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(-0.82, 0), new THREE.Vector2(0.82, 0), new THREE.Vector2(0, 0.72)])
    return new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }).translate(0, 0, -1).rotateY(Math.PI / 2)
  }, [])
  return (
    <group position={[2.1, UP, -5.05]}>
      <Box min={[-0.85, 0, -0.65]} max={[0.85, 1.05, 0.65]} c={C.white} />
      <mesh geometry={roof} position-y={1.05} castShadow receiveShadow>
        <meshLambertMaterial color={C.coral} />
      </mesh>
      <Box min={[-0.55, 1.2, -0.42]} max={[-0.3, 1.98, -0.18]} c={C.stone2} />
      <Box min={[-0.16, 0, 0.65]} max={[0.2, 0.68, 0.68]} c={C.teal} />
      <Box min={[0.4, 0.38, 0.65]} max={[0.68, 0.72, 0.68]} c={C.window} />
      <Box min={[-0.64, 0.38, 0.65]} max={[-0.36, 0.72, 0.68]} c={C.window} />
      <Box min={[0.85, 0.38, -0.2]} max={[0.88, 0.72, 0.16]} c={C.window} />
    </group>
  )
}

const MILL: V3 = [-3.1, UP, -5.15]
function Mill() {
  return (
    <group position={MILL}>
      <mesh position-y={0.95} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.68, 1.9, 8]} />
        <meshLambertMaterial color={C.coping} />
      </mesh>
      <mesh position-y={2.12} castShadow>
        <coneGeometry args={[0.56, 0.5, 8]} />
        <meshLambertMaterial color={C.timber} />
      </mesh>
      <Box min={[-0.14, 0, 0.55]} max={[0.14, 0.5, 0.68]} c={C.timber} />
    </group>
  )
}

function Sails() {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => void (g.current && (g.current.rotation.z -= Math.min(dt, 0.05) * 0.55)))
  return (
    <group position={[MILL[0], MILL[1] + 1.78, MILL[2] + 0.62]}>
      <group ref={g}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-z={(i * Math.PI) / 2 + 0.4}>
            <Box min={[-0.025, 0, 0]} max={[0.025, 1.3, 0.04]} c={C.timber} />
            <Box min={[0.02, 0.28, 0.01]} max={[0.3, 1.26, 0.03]} c={C.white} />
          </group>
        ))}
      </group>
      <Box min={[-0.07, -0.07, -0.25]} max={[0.07, 0.07, 0.08]} c={C.coral} />
    </group>
  )
}

/* ------------------------------------------------------------------ water */

const TOP_VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const TOP_FRAG = /* glsl */ `
uniform float uTime;
uniform float uChurn;    // −1 draining … 1 filling
uniform vec3 uChop;      // x, z, strength of the inflow
uniform vec3 uBoat[3];   // x, z, speed
varying vec3 vW;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vW.xz;
  vec3 deep = vec3(0.235, 0.580, 0.655), light = vec3(0.435, 0.765, 0.790);
  float n = vn(p * vec2(0.8, 1.6) + vec2(uTime * 0.12, uTime * 0.05));
  vec3 col = mix(deep, light, n * 0.7 + 0.1);
  // drawn ripples: thin broken strokes along the canal
  float r = vn(p * vec2(1.1, 5.0) + vec2(uTime * 0.25, 0.0));
  col = mix(col, vec3(0.86, 0.96, 0.95), smoothstep(0.70, 0.74, r) * (1.0 - smoothstep(0.78, 0.84, r)) * 0.55);
  // white water where the culvert opens
  float d = length((p - uChop.xy) * vec2(0.75, 1.0));
  float boil = vn(p * 4.5 + vec2(uTime * 1.9, -uTime * 1.3)) * 0.6 + vn(p * 9.0 - uTime * 2.2) * 0.4;
  col = mix(col, vec3(1.0), smoothstep(0.42, 0.62, boil + 0.45 - d * 0.42) * uChop.z);
  // wakes
  for (int i = 0; i < 3; i++) {
    vec2 q = (p - uBoat[i].xy) * vec2(0.72, 1.9);
    float e = length(q);
    float w = smoothstep(0.10, 0.0, abs(e - 1.12 - 0.05 * sin(uTime * 3.0 + p.x * 4.0)));
    col = mix(col, vec3(0.95, 1.0, 1.0), w * (0.25 + 0.5 * min(1.0, abs(uBoat[i].z))));
  }
  gl_FragColor = vec4(col, 0.86);
}`
const CUT_VERT = /* glsl */ `
uniform float uTop;
uniform float uBed;
varying vec2 vP;
void main() {
  vec3 p = position;
  p.y = mix(uBed, uTop, position.y);
  vP = p.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`
const CUT_FRAG = /* glsl */ `
uniform float uTop;
uniform float uTime;
varying vec2 vP;
void main() {
  float d = uTop - vP.y;
  vec3 col = mix(vec3(0.42, 0.76, 0.79), vec3(0.17, 0.44, 0.55), smoothstep(0.0, 2.4, d));
  float a = mix(0.42, 0.62, smoothstep(0.0, 1.6, d));
  float line = 1.0 - smoothstep(0.02, 0.05, d);
  col = mix(col, vec3(0.93, 1.0, 0.99), line);
  gl_FragColor = vec4(col, max(a, line * 0.95));
}`
const PIPE_FRAG = /* glsl */ `
uniform float uOpen;
uniform float uTime;
uniform float uFull;     // water standing in the pipe
varying vec2 vU;
void main() {
  float e = abs(vU.y);
  vec3 wall = vec3(0.21, 0.27, 0.36);
  vec3 still = vec3(0.20, 0.46, 0.55);
  float s = fract(vU.x * 1.35 - uTime * 1.9);
  float dash = smoothstep(0.0, 0.12, s) * (1.0 - smoothstep(0.42, 0.6, s)) * (1.0 - smoothstep(0.35, 0.75, e));
  vec3 run = mix(vec3(0.33, 0.70, 0.76), vec3(0.94, 1.0, 1.0), dash);
  vec3 col = mix(mix(wall * 1.25, still, uFull), run, uOpen);
  col = mix(col, wall, smoothstep(0.80, 0.86, e));
  gl_FragColor = vec4(col, 1.0);
}`

/** flat ribbon with rounded corners on the cut face; u runs along it in world units */
function pipeGeometry(pts: [number, number][], w: number) {
  const path = new THREE.CurvePath<THREE.Vector2>()
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y))
  let from = v[0]
  for (let i = 1; i < v.length; i++) {
    if (i === v.length - 1) {
      path.add(new THREE.LineCurve(from, v[i]))
      break
    }
    const r = 0.3
    const a = v[i].clone().lerp(from, r / v[i].distanceTo(from))
    const b = v[i].clone().lerp(v[i + 1], r / v[i].distanceTo(v[i + 1]))
    path.add(new THREE.LineCurve(from, a))
    path.add(new THREE.QuadraticBezierCurve(a, v[i], b))
    from = b
  }
  const N = 90
  const P = path.getSpacedPoints(N)
  const len = path.getLength()
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  P.forEach((p, i) => {
    const t = P[Math.min(N, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize()
    for (const s of [-1, 1]) {
      pos.push(p.x - t.y * s * w, p.y + t.x * s * w, 0)
      uv.push((i / N) * len, s)
    }
    if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

const FILL_AT = -3.55
const DRAIN_AT = 1.55

function Water({ lock, onPart }: { lock: Lock; onPart: (p: Part) => void }) {
  const S = useMemo(() => {
    const time = { value: 0 }
    const boats = { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }
    const top = () =>
      new THREE.ShaderMaterial({ vertexShader: TOP_VERT, fragmentShader: TOP_FRAG, transparent: true, uniforms: { uTime: time, uChurn: { value: 0 }, uChop: { value: new THREE.Vector3() }, uBoat: boats } })
    const cut = (t: number, b: number) =>
      new THREE.ShaderMaterial({ vertexShader: CUT_VERT, fragmentShader: CUT_FRAG, transparent: true, depthWrite: false, uniforms: { uTime: time, uTop: { value: t }, uBed: { value: b } } })
    const pipe = () =>
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: PIPE_FRAG,
        side: THREE.DoubleSide,
        uniforms: { uOpen: { value: 0 }, uTime: time, uFull: { value: 1 } },
      })
    return {
      time,
      boats,
      up: top(),
      mid: top(),
      low: top(),
      cutUp: cut(RISE, RISE - 0.95),
      cutMid: cut(0, BED),
      cutLow: cut(0, BED),
      quad: new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      fill: pipe(),
      drain: pipe(),
      fillGeo: pipeGeometry([[FILL_AT, RISE - 0.95], [FILL_AT, -0.62], [-GATE_X + 0.02, -0.62]], 0.2),
      drainGeo: pipeGeometry([[DRAIN_AT, BED], [DRAIN_AT, -1.62], [3.6, -1.62], [3.6, BED]], 0.2),
      t: 0,
    }
  }, [])
  const mid = useRef<THREE.Mesh>(null)
  const paddles = useRef<(THREE.Group | null)[]>([])

  useFrame((_, raw) => {
    S.t += Math.min(raw, 1 / 30)
    S.time.value = S.t
    mid.current!.position.y = lock.level
    S.cutMid.uniforms.uTop.value = lock.level
    const f = Math.max(0, lock.flow)
    const d = Math.max(0, -lock.flow)
    S.mid.uniforms.uChop.value.set(f > d ? -2.1 : DRAIN_AT, 0.55, Math.min(1, f + d * 0.55))
    S.low.uniforms.uChop.value.set(3.6, 0.55, Math.min(1, d))
    S.up.uniforms.uChop.value.set(FILL_AT, 0.55, Math.min(1, f) * 0.5)
    S.fill.uniforms.uOpen.value = Math.min(1, f * 1.6)
    S.drain.uniforms.uOpen.value = Math.min(1, d * 1.6)
    lock.boats.forEach((b, i) => S.boats.value[i].set(b.phase === 'away' ? 99 : b.x, b.z, b.v))
    const [a, c] = paddles.current
    if (a) a.position.y = -0.1 + lock.valve.fill * 0.42
    if (c) c.position.y = -1.62 + lock.valve.drain * 0.42
  })

  const plane = (x0: number, x1: number, z0: number): ReactNode => (
    <planeGeometry args={[x1 - x0, Z1 - z0]} onUpdate={(g: THREE.PlaneGeometry) => void (g.userData.done || (g.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + Z1) / 2), (g.userData.done = true)))} />
  )
  const click = (p: Part) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta < 6) onPart(p)
  }
  const cursor = { onPointerOver: () => void (document.body.style.cursor = 'pointer'), onPointerOut: () => void (document.body.style.cursor = '') }
  return (
    <>
      <mesh position-y={RISE} material={S.up}>{plane(-7.75, -NARROW, ZW)}</mesh>
      <mesh position-y={RISE} material={S.up}>{plane(-NARROW, -GATE_X, ZB)}</mesh>
      <mesh ref={mid} material={S.mid}>{plane(-GATE_X, GATE_X, ZB)}</mesh>
      <mesh material={S.low}>{plane(GATE_X, NARROW, ZB)}</mesh>
      <mesh material={S.low}>{plane(NARROW, 7.75, ZW)}</mesh>
      <mesh geometry={S.quad} material={S.cutUp} position={[(-7.75 - GATE_X) / 2, 0, Z1]} scale-x={7.75 - GATE_X} renderOrder={5} frustumCulled={false} />
      <mesh geometry={S.quad} material={S.cutMid} position={[0, 0, Z1]} scale-x={GATE_X * 2} renderOrder={5} frustumCulled={false} />
      <mesh geometry={S.quad} material={S.cutLow} position={[(7.75 + GATE_X) / 2, 0, Z1]} scale-x={7.75 - GATE_X} renderOrder={5} frustumCulled={false} />
      {/* culverts, seen in the cut */}
      <mesh geometry={S.fillGeo} material={S.fill} position-z={Z1 + 0.012} onClick={click('fill')} {...cursor} />
      <mesh geometry={S.drainGeo} material={S.drain} position-z={Z1 + 0.012} onClick={click('drain')} {...cursor} />
      {/* paddles that slide out of the way */}
      {(['fill', 'drain'] as const).map((p, i) => (
        <group key={p} ref={(g) => void (paddles.current[i] = g)} position={[p === 'fill' ? FILL_AT : 2.6, 0, Z1 + 0.05]} onClick={click(p)} {...cursor}>
          <mesh>
            <boxGeometry args={p === 'fill' ? [0.62, 0.13, 0.07] : [0.13, 0.62, 0.07]} />
            <meshLambertMaterial color={C.coral} />
          </mesh>
          <mesh position={[0, p === 'fill' ? 0 : 0.42, 0]} visible={p === 'drain'}>
            <boxGeometry args={[0.05, 0.4, 0.05]} />
            <meshLambertMaterial color={C.coral2} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ gates + keeper */

function Gate({ lock, side, onPart }: { lock: Lock; side: 'up' | 'down'; onPart: (p: Part) => void }) {
  const g = useRef<THREE.Group>(null)
  const x = side === 'up' ? -GATE_X : GATE_X
  const bottom = side === 'up' ? RISE - 0.95 : BED
  useFrame(() => void (g.current!.rotation.y = (-Math.PI / 2) * ease(lock.gate[side])))
  const h = UP - bottom
  return (
    <group
      ref={g}
      position={[x, 0, ZB]}
      onClick={(e) => {
        e.stopPropagation()
        if (e.delta < 6) onPart(side === 'up' ? 'gateUp' : 'gateDown')
      }}
      onPointerOver={() => void (document.body.style.cursor = 'pointer')}
      onPointerOut={() => void (document.body.style.cursor = '')}
    >
      {/* the leaf: planks in a frame */}
      <Box min={[-0.06, bottom, 0.02]} max={[0.06, UP - 0.12, 2.26]} c={C.timber} />
      {Array.from({ length: Math.round(h / 0.62) }, (_, i) => (
        <Box key={i} min={[-0.1, bottom + 0.08 + i * 0.62, 0.02]} max={[0.1, bottom + 0.2 + i * 0.62, 2.27]} c="#56698a" />
      ))}
      <Box min={[-0.1, bottom, 2.14]} max={[0.1, UP + 0.02, 2.28]} c={C.white} />
      <Box min={[-0.1, bottom, -0.02]} max={[0.1, UP + 0.4, 0.14]} c={C.white} />
      <Box min={[-0.13, UP - 0.12, 0]} max={[0.13, UP - 0.02, 2.28]} c={C.coping} />
      {/* balance beam */}
      <Box min={[-0.1, UP + 0.32, -1.95]} max={[0.1, UP + 0.52, 0.75]} c={C.timber} />
      <Box min={[-0.115, UP + 0.305, -1.97]} max={[0.115, UP + 0.535, -1.55]} c={C.white} />
    </group>
  )
}

function Keeper({ lock }: { lock: Lock }) {
  const g = useRef<THREE.Group>(null)
  const legs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    const k = lock.keeper
    g.current!.position.set(k.x, UP + Math.abs(Math.sin(k.walk)) * 0.035, k.z)
    g.current!.rotation.y = k.yaw
    legs.current.forEach((l, i) => l && (l.rotation.x = Math.sin(k.walk + i * Math.PI) * 0.5))
  })
  return (
    <group ref={g} scale={1.15}>
      {[-0.06, 0.06].map((x, i) => (
        <mesh key={x} ref={(m) => void (legs.current[i] = m)} position={[x, 0.16, 0]} castShadow>
          <boxGeometry args={[0.08, 0.32, 0.09]} />
          <meshLambertMaterial color={C.timber} />
        </mesh>
      ))}
      <mesh position-y={0.46} castShadow>
        <cylinderGeometry args={[0.1, 0.14, 0.36, 12]} />
        <meshLambertMaterial color={C.coral} />
      </mesh>
      <mesh position-y={0.74} castShadow>
        <sphereGeometry args={[0.105, 16, 12]} />
        <meshLambertMaterial color="#f2c9a5" />
      </mesh>
      <mesh position-y={0.82} castShadow>
        <cylinderGeometry args={[0.1, 0.115, 0.07, 14]} />
        <meshLambertMaterial color={C.timber} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ boats */

function Hull({ c, trim, w = 0.46 }: { c: string; trim: string; w?: number }) {
  const [hull, deck] = useMemo(() => {
    const shape = (k: number) => {
      const s = new THREE.Shape()
      s.moveTo(-1.2 * k, -w * k)
      s.lineTo(0.72, -w * k)
      s.quadraticCurveTo(1.15, -w * 0.8 * k, 1.27 * k, 0)
      s.quadraticCurveTo(1.15, w * 0.8 * k, 0.72, w * k)
      s.lineTo(-1.2 * k, w * k)
      s.quadraticCurveTo(-1.28 * k, 0, -1.2 * k, -w * k)
      return s
    }
    const ex = (k: number, y0: number, y1: number) => new THREE.ExtrudeGeometry(shape(k), { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, y0, 0)
    return [ex(1, -0.28, 0.2), ex(1.03, 0.14, 0.22)]
  }, [w])
  return (
    <>
      <mesh geometry={hull} castShadow receiveShadow>
        <meshLambertMaterial color={c} />
      </mesh>
      <mesh geometry={deck} castShadow receiveShadow>
        <meshLambertMaterial color={trim} />
      </mesh>
    </>
  )
}

function NarrowBoat() {
  return (
    <>
      <Hull c={C.coral2} trim={C.coping} />
      <Box min={[-0.95, 0.2, -0.33]} max={[0.55, 0.62, 0.33]} c={C.teal} />
      <Box min={[-1.0, 0.62, -0.37]} max={[0.6, 0.68, 0.37]} c={C.white} />
      {[-0.72, -0.36, 0, 0.32].map((x) => (
        <Box key={x} min={[x - 0.1, 0.34, 0.33]} max={[x + 0.1, 0.52, 0.345]} c={C.coping} shadow={false} />
      ))}
      <Box min={[0.55, 0.3, -0.12]} max={[0.565, 0.58, 0.12]} c={C.yellow} shadow={false} />
      <Box min={[-0.72, 0.68, -0.18]} max={[-0.6, 0.92, -0.06]} c={C.timber} />
      <Box min={[0.0, 0.68, -0.1]} max={[0.36, 0.78, 0.12]} c={C.leaf} />
      <Box min={[0.06, 0.78, -0.04]} max={[0.14, 0.84, 0.04]} c={C.yellow} />
      <Box min={[0.22, 0.78, 0]} max={[0.3, 0.84, 0.08]} c={C.coral} />
    </>
  )
}

function Barge() {
  const box = (x: number, y: number, z: number, c: string) => <Box key={`${x}${y}${z}`} min={[x, y, z]} max={[x + 0.52, y + 0.3, z + 0.33]} c={c} />
  return (
    <>
      <Hull c={C.timber} trim={C.yellow} w={0.48} />
      {box(-0.35, 0.22, -0.35, C.coral)}
      {box(-0.35, 0.22, 0.02, C.yellow)}
      {box(0.21, 0.22, -0.35, C.teal)}
      {box(0.21, 0.22, 0.02, C.white)}
      {box(-0.08, 0.52, -0.18, C.leaf)}
      <Box min={[-1.1, 0.2, -0.3]} max={[-0.52, 0.72, 0.3]} c={C.white} />
      <Box min={[-0.52, 0.45, -0.22]} max={[-0.505, 0.63, 0.22]} c={C.window} shadow={false} />
      <Box min={[-1.0, 0.45, 0.3]} max={[-0.62, 0.63, 0.315]} c={C.window} shadow={false} />
      <Box min={[-1.16, 0.72, -0.35]} max={[-0.46, 0.79, 0.35]} c={C.coral} />
    </>
  )
}

function Duck() {
  const m = <meshLambertMaterial color="#fbd04e" />
  return (
    <>
      <mesh position={[-0.12, 0.2, 0]} scale={[0.95, 0.52, 0.52]} castShadow receiveShadow>
        <sphereGeometry args={[1, 40, 28]} />
        {m}
      </mesh>
      <mesh position={[-0.98, 0.5, 0]} rotation-z={0.75} scale={[0.32, 0.16, 0.24]} castShadow>
        <sphereGeometry args={[1, 24, 16]} />
        {m}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[-0.25, 0.34, s * 0.44]} rotation-z={0.2} scale={[0.44, 0.24, 0.13]} castShadow>
          <sphereGeometry args={[1, 24, 16]} />
          <meshLambertMaterial color="#f2bd35" />
        </mesh>
      ))}
      <mesh position={[0.45, 0.92, 0]} castShadow>
        <sphereGeometry args={[0.4, 32, 24]} />
        {m}
      </mesh>
      <mesh position={[0.86, 0.86, 0]} scale={[0.2, 0.07, 0.17]} castShadow>
        <sphereGeometry args={[1, 20, 14]} />
        <meshLambertMaterial color={C.coral} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0.7, 1.03, s * 0.24]}>
          <sphereGeometry args={[0.055, 14, 10]} />
          <meshLambertMaterial color="#33302c" />
        </mesh>
      ))}
    </>
  )
}

function Boats({ lock }: { lock: Lock }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const t = useRef(0)
  useFrame((_, raw) => {
    t.current += Math.min(raw, 1 / 30)
    lock.boats.forEach((b, i) => {
      const g = refs.current[i]
      if (!g) return
      // inside the tunnels the boat is simply hidden by solid stone
      g.visible = b.phase !== 'away'
      const churn = b.phase === 'inside' ? Math.abs(lock.flow) * 0.035 : 0
      g.position.set(b.x, waterAt(lock, b.x) + 0.02 + Math.sin(t.current * 1.7 + i * 2) * 0.018 + Math.sin(t.current * 7 + i) * churn, b.z)
      g.rotation.set(Math.sin(t.current * 1.3 + i) * 0.014 + Math.sin(t.current * 5.2) * churn * 0.7, b.yaw + (b.dir < 0 ? Math.PI : 0), 0)
    })
  })
  return (
    <>
      {[<NarrowBoat key="a" />, <Barge key="b" />, <Duck key="c" />].map((m, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)}>
          {m}
        </group>
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ driver */

type Ui = { step: number; text: string; level: number; next: Part | null; up: 0 | 1; down: 0 | 1; fill: 0 | 1; drain: 0 | 1; passed: number }
const snapshot = (l: Lock): Ui => ({ ...describe(l), level: Math.round((l.level / RISE) * 100), next: l.auto ? null : advise(l), up: l.gateTo.up, down: l.gateTo.down, fill: l.valveTo.fill, drain: l.valveTo.drain, passed: l.passed })

function Driver({ lock, speed, gauge, onUi }: { lock: Lock; speed: RefObject<number>; gauge: RefObject<HTMLElement | null>; onUi: (u: Ui) => void }) {
  const last = useRef('')
  const warmed = useRef(false)
  useScreenWarmup()
  useFrame((_, raw) => {
    if (!warmed.current) {
      warmed.current = true
      // posters catch the chamber half full with a boat in it
      if (POSTER) for (let i = 0; i < 3000 && !(lock.boats.some((b) => b.phase === 'inside') && lock.level > 0.85); i++) stepLock(lock, 1 / 60)
    }
    if (!POSTER) {
      const dt = Math.min(raw, 1 / 20) * speed.current
      const n = Math.ceil(dt / (1 / 50))
      for (let i = 0; i < n; i++) stepLock(lock, dt / n)
    }
    if (gauge.current) gauge.current.style.transform = `scaleX(${(lock.level / RISE).toFixed(4)})`
    const u = snapshot(lock)
    const key = JSON.stringify(u)
    if (key !== last.current) {
      last.current = key
      onUi(u)
    }
  })
  return null
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#ffffff', '#e9c9b4', 1.75]} />
      <directionalLight
        position={[-6, 16, 9]}
        intensity={2.1}
        color="#fff3df"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-far={44}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-radius={3}
      />
    </>
  )
}

/* ------------------------------------------------------------------ page */

const STEPS = ['进闸', '关门', '调水位', '开门', '出闸']
const PARTS: { id: Part; on: keyof Ui; open: string; close: string }[] = [
  { id: 'gateUp', on: 'up', open: '开上闸门', close: '关上闸门' },
  { id: 'fill', on: 'fill', open: '注水', close: '停止注水' },
  { id: 'drain', on: 'drain', open: '泄水', close: '停止泄水' },
  { id: 'gateDown', on: 'down', open: '开下闸门', close: '关下闸门' },
]

export default function CanalLock() {
  const lock = useMemo(createLock, [])
  const [ui, setUi] = useState<Ui>(() => snapshot(lock))
  const [mode, setMode] = useState<'auto' | 'manual'>('auto')
  const [fast, setFast] = useState(false)
  const [refusal, setRefusal] = useState<{ n: number; text: string; part: Part } | null>(null)
  const speed = useRef(1)
  speed.current = fast ? 2.5 : 1
  const gauge = useRef<HTMLElement>(null)

  const pickMode = (m: 'auto' | 'manual') => {
    lock.auto = m === 'auto'
    setMode(m)
    setRefusal(null)
  }
  const press = (p: Part) => {
    if (lock.auto) pickMode('manual')
    const no = operate(lock, p)
    setRefusal(no ? { n: Date.now(), text: no, part: p } : null)
  }
  useEffect(() => {
    if (!refusal) return
    const id = setTimeout(() => setRefusal(null), 3200)
    return () => clearTimeout(id)
  }, [refusal])
  useEffect(() => () => void (document.body.style.cursor = ''), [])

  return (
    <div className="stage cnl">
      <style>{css}</style>
      <Canvas orthographic flat shadows="percentage" dpr={[1, 2]} camera={{ near: 0.1, far: 300 }} gl={{ antialias: true, alpha: true }}>
        <IsoRig fit={POSTER ? 22 : 26} mobileFit={21} mobileOffsetY={0.17} offset={[0.19, 0.015]} target={[0, 0.5, -2.4]} />
        <Lights />
        <Land />
        <Sails />
        <Boats lock={lock} />
        <Gate lock={lock} side="up" onPart={press} />
        <Gate lock={lock} side="down" onPart={press} />
        <Keeper lock={lock} />
        <Water lock={lock} onPart={press} />
        <Driver lock={lock} speed={speed} gauge={gauge} onUi={setUi} />
      </Canvas>

      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <p className="kicker">
            <i />
            Canal lock · 剖面
          </p>
          <h1>
            让船爬上
            <br />
            一级水的台阶
          </h1>
          <p className="cnl-sub">闸室是一只能调水位的大水箱：船开进去，关门，注水或泄水，等两侧齐平再开另一道门。不用水泵，全靠上游的水自己流下来。</p>

          <div className="cnl-card">
            <ol className="cnl-steps">
              {STEPS.map((s, i) => (
                <li key={s} className={i === ui.step ? 'on' : ''}>
                  {i === ui.step && <motion.span layoutId="cnl-step" className="cnl-step-bg" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                  <span>{s}</span>
                </li>
              ))}
            </ol>
            <div className="cnl-now">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.b
                  key={refusal ? `r${refusal.n}` : ui.text}
                  className={refusal ? 'no' : ''}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                >
                  {refusal?.text ?? ui.text}
                </motion.b>
              </AnimatePresence>
            </div>
            <div className="cnl-level">
              <span>下游</span>
              <div>
                <i ref={gauge} />
              </div>
              <span>上游</span>
            </div>
          </div>
        </motion.div>

        <div className="dock">
          <Seg
            items={[
              { value: 'auto', label: '自动' },
              { value: 'manual', label: '手动' },
            ]}
            value={mode}
            onChange={pickMode}
          />
          <span className="dock-sep" />
          <AnimatePresence mode="popLayout" initial={false}>
            {mode === 'manual' ? (
              <motion.div key="m" className="cnl-parts" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                {PARTS.map((p) => (
                  <motion.button
                    key={p.id}
                    className={`seg${ui.next === p.id ? ' cnl-next' : ''}`}
                    onClick={() => press(p.id)}
                    animate={refusal?.part === p.id ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
                    transition={{ duration: 0.35 }}
                  >
                    <span>{ui[p.on] ? p.close : p.open}</span>
                  </motion.button>
                ))}
              </motion.div>
            ) : (
              <motion.span key="a" className="cnl-count" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                已过闸 <b>{ui.passed}</b> 条
              </motion.span>
            )}
          </AnimatePresence>
          <span className="dock-sep" />
          <button className="seg" aria-pressed={fast} onClick={() => setFast((f) => !f)}>
            {fast && <motion.span layoutId="cnl-fast" className="seg-bg" />}
            <span>快进</span>
          </button>
        </div>
        <p className="hint">点闸门或水道可以自己操作</p>
      </div>
    </div>
  )
}

const css = `
.cnl { background: radial-gradient(110% 90% at 66% 40%, #f2f8f4 0%, #dcebe6 55%, #c8ddd9 100%); }
.cnl canvas { display: block; }
.cnl .scrim { --soft-bg: #e3efea; }
.cnl .hero-copy .kicker i { background: #ef7b5f; }
.cnl .hero-copy { width: min(400px, calc(100% - 48px)); }
.cnl .hero-copy h1 { font-size: clamp(34px, 3.9vw, 54px); }
.cnl-card { margin-top: 26px; }
.cnl-steps { display: flex; margin: 0 0 0 -12px; padding: 0; list-style: none; }
.cnl-steps li { position: relative; height: 32px; padding: 0 12px; display: grid; place-items: center; font: 500 13px/1 var(--sans); color: var(--fg-2); white-space: nowrap; transition: color .2s; }
.cnl-steps li.on { color: #fff; }
.cnl-steps li span { position: relative; }
.cnl-steps li .cnl-step-bg { position: absolute; inset: 0; border-radius: 999px; background: #2f7f8c; }
.cnl-now { height: 24px; margin-top: 14px; }
.cnl-now b { display: block; font: 600 16px/24px var(--display); white-space: nowrap; }
.cnl-now b.no { color: #c0432b; }
.cnl-level { display: flex; align-items: center; gap: 10px; margin-top: 12px; font: 500 12px/1 var(--sans); color: var(--fg-2); }
.cnl-level div { width: 190px; height: 6px; border-radius: 3px; overflow: hidden; background: rgba(47, 127, 140, .18); }
.cnl-level i { display: block; height: 100%; border-radius: 3px; background: #2f7f8c; transform-origin: 0 50%; }
.cnl-parts { display: flex; gap: 4px; }
.cnl-count { padding: 0 12px; font: 500 13px/34px var(--sans); color: var(--fg-2); white-space: nowrap; }
.cnl-count b { font-variant-numeric: tabular-nums; color: var(--fg); }
.cnl .seg.cnl-next { color: #fff; background: #2f7f8c; }
@media (max-width: 760px) {
  .cnl .hero-copy h1 { font-size: 28px; }
  .cnl .hero-copy h1 br, .cnl-sub { display: none; }
  .cnl .hero-copy .kicker { margin-bottom: 10px; }
  .cnl-card { margin-top: 12px; }
  .cnl-steps li { padding: 0 10px; height: 28px; font-size: 12px; }
  .cnl-steps { margin-left: -10px; }
  .cnl-now { margin-top: 8px; }
  .cnl-level { margin-top: 8px; }
  .cnl .dock .seg { padding: 0 11px; flex: none; }
}
`
