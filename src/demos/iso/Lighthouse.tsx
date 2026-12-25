import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { IsoRig, POSTER } from '../../lib/iso'
import { useScreenWarmup } from './isoWarmup'
import { BERTHS, HALF, LAMP, ROCKS, SPREAD, createWatch, stepWatch, type Watch } from './lighthouseCore'

/*
 * 灯塔 — a night sea lit by one real spot light with shadows; the shaft you see in the air is an additive cone laid over
 * the same light. Boats move only while they remember having been lit (lighthouseCore.ts).
 */

const BG = '#11243d'
const C = { rock: '#5d6b80', rock2: '#4a566b', grass: '#4f7a66', white: '#f3ede0', red: '#d2503c', roof: '#b5533f', wood: '#8a6a50', glow: '#ffd98a' }

const lam = (color: string, flat = false, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, flatShading: flat, ...extra })

function useSea() {
  return useMemo(() => {
    const u = { uTime: { value: 0 } }
    const mat = lam('#2b7390', true)
    const wave = `
uniform float uTime;
float swell(vec2 p) { return 0.075 * sin(p.x * 1.1 + uTime * 0.9) + 0.06 * sin(p.y * 1.5 - uTime * 1.1 + p.x * 0.5) + 0.035 * sin((p.x + p.y) * 2.7 + uTime * 1.7); }`
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${wave}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.y += swell(position.xz) * step(-0.2, position.y);')
    }
    // a block of water: animated top, still sides
    const N = 44
    const top = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N, N).rotateX(-Math.PI / 2)
    const p = top.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const z = p.getZ(i)
      if (Math.abs(x) < HALF - 0.01 && Math.abs(z) < HALF - 0.01) p.setXYZ(i, x + Math.sin(i * 12.9) * 0.11, 0, z + Math.sin(i * 78.2) * 0.11)
    }
    const side: number[] = []
    const push = (x0: number, z0: number, x1: number, z1: number) => side.push(x0, 0, z0, x0, -1.1, z0, x1, -1.1, z1, x0, 0, z0, x1, -1.1, z1, x1, 0, z1)
    const s = (HALF * 2) / N
    for (let i = 0; i < N; i++) {
      push(-HALF + i * s, HALF, -HALF + (i + 1) * s, HALF)
      push(HALF, HALF - i * s, HALF, HALF - (i + 1) * s)
    }
    const walls = new THREE.BufferGeometry()
    walls.setAttribute('position', new THREE.Float32BufferAttribute(side, 3))
    walls.computeVertexNormals()
    const wallMat = lam('#1f5873', true)
    wallMat.onBeforeCompile = mat.onBeforeCompile
    return { u, mat, top, walls, wallMat }
  }, [])
}
const swellAt = (x: number, z: number, t: number) => 0.075 * Math.sin(x * 1.1 + t * 0.9) + 0.06 * Math.sin(z * 1.5 - t * 1.1 + x * 0.5) + 0.035 * Math.sin((x + z) * 2.7 + t * 1.7)

/** a boulder: a dented icosahedron */
function boulder(seed: number, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 0.82 + 0.28 * Math.abs(Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7 + seed * 1.7) + 0.4 * Math.sin(v.y * 4 + seed))
    p.setXYZ(i, v.x * k, v.y * k, v.z * k)
  }
  g.computeVertexNormals()
  return g
}

function Island() {
  const S = useMemo(() => {
    const tower: THREE.BufferGeometry[] = []
    const h = 3.35
    const r = (t: number) => 0.62 - 0.24 * t
    for (let i = 0; i < 5; i++) tower.push(new THREE.CylinderGeometry(r((i + 1) / 5), r(i / 5), h / 5, 28).translate(0, 1.15 + (i + 0.5) * (h / 5), 0))
    return { tower, rocks: [boulder(1), boulder(4), boulder(9)], roof: new THREE.CylinderGeometry(0.01, 0.62, 0.5, 4, 1).rotateY(Math.PI / 4) }
  }, [])
  const at: [number, number, number, number, number, number, number][] = [[-3.4, 0.1, -3.6, 2.5, 0.85, 2.3, 0], [-5.4, 0.0, -2.6, 1.7, 0.75, 1.6, 1], [-1.6, 0, -4.7, 1.5, 0.7, 1.6, 2], [-5.0, 0, -5.4, 1.8, 0.8, 1.5, 1], [-2.6, -0.05, -1.7, 1.3, 0.6, 1.1, 2]]
  const lit = <meshBasicMaterial color="#ffcf7a" />
  return (
    <group>
      {at.map(([x, y, z, a, b, c, i], k) => (
        <mesh key={k} geometry={S.rocks[i]} position={[x, y, z]} scale={[a, b, c]} rotation-y={k * 1.3} castShadow receiveShadow>
          <meshLambertMaterial color={k % 2 ? C.rock2 : C.rock} flatShading />
        </mesh>
      ))}
      <mesh position={[-3.7, 0.86, -3.75]} scale={[2.0, 0.24, 1.75]} geometry={S.rocks[1]} receiveShadow castShadow>
        <meshLambertMaterial color={C.grass} flatShading />
      </mesh>
      <group position={[LAMP.x, 0, LAMP.z]}>
        <mesh position-y={1.08} castShadow receiveShadow>
          <cylinderGeometry args={[0.82, 0.9, 0.3, 28]} />
          <meshLambertMaterial color={C.rock} />
        </mesh>
        {S.tower.map((g, i) => (
          <mesh key={i} geometry={g} castShadow receiveShadow>
            <meshLambertMaterial color={i % 2 ? C.red : C.white} emissive={i % 2 ? '#3a0f0a' : '#2a2c38'} />
          </mesh>
        ))}
        {[1.9, 2.75, 3.6].map((y, i) => (
          <mesh key={y} position={[0.55 - i * 0.055, y, 0.12]}>
            <boxGeometry args={[0.06, 0.24, 0.15]} />
            {lit}
          </mesh>
        ))}
        <mesh position-y={4.55}>
          <cylinderGeometry args={[0.6, 0.46, 0.14, 28]} />
          <meshLambertMaterial color={C.white} emissive="#2a2c38" />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[Math.sin((i / 12) * Math.PI * 2) * 0.56, 4.75, Math.cos((i / 12) * Math.PI * 2) * 0.56]}>
            <cylinderGeometry args={[0.015, 0.015, 0.28, 5]} />
            <meshLambertMaterial color="#c9ccd6" />
          </mesh>
        ))}
        <mesh position-y={4.89} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.56, 0.018, 6, 36]} />
          <meshLambertMaterial color="#c9ccd6" />
        </mesh>
        <mesh position-y={LAMP.y}>
          <cylinderGeometry args={[0.27, 0.27, 0.62, 16]} />
          <meshBasicMaterial color="#fff0c4" />
        </mesh>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[Math.sin((i / 6) * Math.PI * 2) * 0.33, LAMP.y - 0.05, Math.cos((i / 6) * Math.PI * 2) * 0.33]}>
            <boxGeometry args={[0.035, 0.78, 0.035]} />
            <meshLambertMaterial color="#7a2a20" />
          </mesh>
        ))}
        <mesh position-y={LAMP.y + 0.42}>
          <sphereGeometry args={[0.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshLambertMaterial color={C.red} emissive="#4a130c" />
        </mesh>
        <mesh position-y={LAMP.y + 0.92}>
          <cylinderGeometry args={[0.02, 0.03, 0.3, 6]} />
          <meshLambertMaterial color="#c9ccd6" />
        </mesh>
      </group>
      {/* the keeper's house */}
      <group position={[-5.0, 1.0, -3.3]} rotation-y={0.12}>
        <mesh position-y={0.32} castShadow receiveShadow>
          <boxGeometry args={[1.25, 0.7, 0.95]} />
          <meshLambertMaterial color={C.white} emissive="#20222c" />
        </mesh>
        <mesh geometry={S.roof} position-y={0.9} scale={[1.6, 0.95, 1.25]} castShadow>
          <meshLambertMaterial color={C.roof} emissive="#2a0d08" />
        </mesh>
        <mesh position={[0.4, 1.05, -0.1]} castShadow>
          <boxGeometry args={[0.16, 0.42, 0.16]} />
          <meshLambertMaterial color={C.rock} />
        </mesh>
        {[-0.32, 0.3].map((x) => (
          <mesh key={x} position={[x, 0.36, 0.485]}>
            <boxGeometry args={[0.24, 0.26, 0.02]} />
            {lit}
          </mesh>
        ))}
        <mesh position={[0.635, 0.36, 0]}>
          <boxGeometry args={[0.02, 0.26, 0.26]} />
          {lit}
        </mesh>
      </group>
      {[[-2.2, 1.0, -4.9, 0.8], [-1.55, 0.85, -4.4, 0.62], [-4.2, 1.05, -5.1, 0.95], [-6.1, 0.75, -2.6, 0.7]].map(([x, y, z, s], i) => (
        <group key={i} position={[x, y - 0.15, z]} scale={s}>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position-y={0.5 + k * 0.36} castShadow receiveShadow>
              <coneGeometry args={[0.52 - k * 0.12, 0.62, 7]} />
              <meshLambertMaterial color={k % 2 ? '#3c6a5c' : '#335c52'} flatShading />
            </mesh>
          ))}
        </group>
      ))}
      {/* jetty with a lamp at each berth */}
      {BERTHS.map((b, i) => {
        const from = [new THREE.Vector3(-1.5, 0, -3.6), new THREE.Vector3(-2.2, 0, -2.0), new THREE.Vector3(-3.4, 0, -1.2)][i]
        const to = new THREE.Vector3(b.x, 0, b.z).add(new THREE.Vector3([-0.1, -0.55, -0.62][i], 0, [-0.6, -0.35, -0.2][i]))
        const mid = from.clone().add(to).multiplyScalar(0.5)
        const len = from.distanceTo(to)
        const yaw = Math.atan2(to.x - from.x, to.z - from.z)
        return (
          <group key={i}>
            <mesh position={[mid.x, 0.3, mid.z]} rotation-y={yaw} castShadow receiveShadow>
              <boxGeometry args={[0.42, 0.07, len]} />
              <meshLambertMaterial color={C.wood} emissive="#1a120c" />
            </mesh>
            {[0.25, 0.95].map((k) => (
              <mesh key={k} position={[from.x + (to.x - from.x) * k, 0, from.z + (to.z - from.z) * k]}>
                <cylinderGeometry args={[0.06, 0.06, 0.7, 6]} />
                <meshLambertMaterial color="#5a4434" />
              </mesh>
            ))}
            <mesh position={[to.x, 0.62, to.z]}>
              <cylinderGeometry args={[0.02, 0.025, 0.6, 6]} />
              <meshLambertMaterial color="#c9ccd6" />
            </mesh>
            <mesh position={[to.x, 0.95, to.z]}>
              <sphereGeometry args={[0.075, 12, 8]} />
              <meshBasicMaterial color={['#ff9d7a', '#9af0c8', '#ffe08a'][i]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function Rocks({ clock }: { clock: { t: number } }) {
  const foam = useRef<(THREE.Mesh | null)[]>([])
  const G = useMemo(() => [boulder(2), boulder(5), boulder(7)], [])
  useFrame(() => {
    foam.current.forEach((m, i) => {
      if (!m) return
      const k = (clock.t * 0.35 + i * 0.37) % 1
      m.scale.setScalar(ROCKS[i][2] * (1.12 + k * 0.5))
      ;(m.material as THREE.MeshLambertMaterial).opacity = 0.55 * (1 - k)
      m.position.y = 0.1 + swellAt(ROCKS[i][0], ROCKS[i][1], clock.t)
    })
  })
  return (
    <>
      {ROCKS.map(([x, z, s], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh geometry={G[i % 3]} position-y={0.12} scale={[s * 0.85, s * (0.75 + (i % 3) * 0.28), s * 0.8]} rotation-y={i * 2} castShadow receiveShadow>
            <meshLambertMaterial color={i % 2 ? '#56637a' : '#66738a'} flatShading />
          </mesh>
          <mesh geometry={G[(i + 1) % 3]} position={[s * 0.75, 0, s * 0.35]} scale={s * 0.42} rotation-y={i} castShadow receiveShadow>
            <meshLambertMaterial color="#4c586e" flatShading />
          </mesh>
          <mesh ref={(m) => void (foam.current[i] = m)} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.9, 1, 36]} />
            <meshLambertMaterial color="#dff2f7" transparent depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ boats */

function hullGeo(l: number, w: number, h: number) {
  const s = new THREE.Shape()
  s.moveTo(-w, -l * 0.8)
  s.lineTo(-w, l * 0.25)
  s.quadraticCurveTo(-w * 0.8, l * 0.85, 0, l)
  s.quadraticCurveTo(w * 0.8, l * 0.85, w, l * 0.25)
  s.lineTo(w, -l * 0.8)
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(Math.PI / 2).translate(0, h * 0.7, 0)
}

function Vessel({ kind }: { kind: number }) {
  const S = useMemo(() => ({ hull: hullGeo(0.62, 0.25, 0.32), deck: hullGeo(0.65, 0.275, 0.07), sail: new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.62, 0), new THREE.Vector2(0, 1.15)]), { depth: 0.02, bevelEnabled: false }).rotateY(Math.PI / 2), jib: new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.42, 0), new THREE.Vector2(0, 0.95)]), { depth: 0.02, bevelEnabled: false }).rotateY(Math.PI / 2) }), [])
  const hull = ['#c9503c', '#2f8a8a', '#e0a33c'][kind]
  const m = (c: string) => <meshLambertMaterial color={c} emissive={c} emissiveIntensity={0.12} />
  return (
    <group scale={1.42}>
      <mesh geometry={S.hull} castShadow receiveShadow>
        {m(hull)}
      </mesh>
      <mesh geometry={S.deck} position-y={0.08} castShadow receiveShadow>
        {m(C.white)}
      </mesh>
      {kind === 1 ? (
        <>
          <mesh position={[0, 0.95, 0.06]} castShadow>
            <cylinderGeometry args={[0.02, 0.025, 1.5, 6]} />
            {m('#d8c3a0')}
          </mesh>
          <mesh geometry={S.sail} position={[0, 0.42, 0.02]} rotation-y={Math.PI + 0.25} castShadow receiveShadow>
            {m('#fbf4e4')}
          </mesh>
          <mesh geometry={S.jib} position={[0, 0.42, 0.12]} rotation-y={Math.PI - 0.2} castShadow receiveShadow>
            {m('#f0b7a0')}
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 0.48, -0.2]} castShadow receiveShadow>
            <boxGeometry args={[0.32, 0.34, 0.38]} />
            {m(C.white)}
          </mesh>
          <mesh position={[0, 0.67, -0.2]} castShadow>
            <boxGeometry args={[0.4, 0.05, 0.47]} />
            {m(hull)}
          </mesh>
          <mesh position={[0, 0.52, -0.005]}>
            <boxGeometry args={[0.24, 0.14, 0.02]} />
            <meshBasicMaterial color="#ffcf7a" />
          </mesh>
          {kind === 0 ? (
            <mesh position={[0, 0.85, -0.28]} castShadow>
              <cylinderGeometry args={[0.07, 0.08, 0.32, 10]} />
              {m('#33425c')}
            </mesh>
          ) : (
            <>
              <mesh position={[0, 0.72, 0.2]} rotation-x={0.35} castShadow>
                <cylinderGeometry args={[0.018, 0.02, 0.95, 6]} />
                {m('#d8c3a0')}
              </mesh>
              <mesh position={[0, 0.36, 0.22]} castShadow>
                <boxGeometry args={[0.26, 0.14, 0.24]} />
                {m('#4c86b8')}
              </mesh>
            </>
          )}
        </>
      )}
      <mesh position={[0, 0.42, 0.52]}>
        <sphereGeometry args={[0.05, 10, 8]} />
        <meshBasicMaterial color="#ffe6a8" />
      </mesh>
    </group>
  )
}

function Fleet({ watch, clock }: { watch: Watch; clock: { t: number } }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const wakes = useRef<(THREE.Mesh | null)[]>([])
  const wake = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.45, -0.5, 0, -1.9, -0.36, 0, -1.9, 0, 0, -0.45, 0.36, 0, -1.9, 0.5, 0, -1.9], 3))
    g.setIndex([0, 1, 2, 3, 4, 5])
    g.computeVertexNormals()
    return g
  }, [])
  useFrame(() => {
    watch.boats.forEach((b, i) => {
      const g = refs.current[i]!
      const y = swellAt(b.x, b.z, clock.t)
      g.position.set(b.x, y * 0.9 + 0.02, b.z)
      g.rotation.set(Math.sin(clock.t * 1.4 + i) * 0.045, b.yaw, Math.sin(clock.t * 1.1 + i * 2) * 0.06)
      g.scale.setScalar(Math.max(0.001, b.show))
      const w = wakes.current[i]!
      ;(w.material as THREE.MeshLambertMaterial).opacity = Math.min(0.6, b.v * 0.6)
      w.scale.set(1, 1, 0.35 + b.v * 0.8)
    })
  })
  return (
    <>
      {watch.boats.map((b, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)}>
          <Vessel kind={b.kind} />
          <mesh ref={(m) => void (wakes.current[i] = m)} geometry={wake} position-y={0.12}>
            <meshLambertMaterial color="#dff2f7" transparent depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/** a whale that surfaces by the outer rocks now and then */
function Whale({ clock }: { clock: { t: number } }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    const u = (clock.t * 0.055 + 0.35) % 1
    const k = Math.sin(Math.min(1, u / 0.5) * Math.PI)
    g.current!.visible = u < 0.5
    g.current!.position.set(6.6 - u * 5, -0.95 + k * 0.95, 6.6 - u * 0.8)
    g.current!.rotation.z = (0.25 - u) * 1.1
  })
  return (
    <group ref={g} rotation-y={0.15}>
      <mesh scale={[1.25, 0.5, 0.52]} castShadow receiveShadow>
        <sphereGeometry args={[1, 28, 18]} />
        <meshLambertMaterial color="#3d5878" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[1.42, 0.24, s * 0.24]} rotation={[0, s * 0.7, 0.5]} scale={[0.34, 0.06, 0.17]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshLambertMaterial color="#3d5878" />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ beam and sky */

function Beam({ watch }: { watch: Watch }) {
  const spot = useRef<THREE.SpotLight>(null)
  const shaft = useRef<THREE.Mesh>(null)
  const S = useMemo(() => {
    // unit cone along −y from its tip, shaded by view angle so the edges stay soft
    const g = new THREE.CylinderGeometry(0.02, 1, 1, 48, 24, true).translate(0, -0.5, 0)
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying float vK; varying vec3 vN;
        void main() { vK = -position.y; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vK; varying vec3 vN;
        void main() { float f = pow(abs(vN.z), 1.6); float a = f * exp(-vK * 1.7) * 0.5 * (1.0 - smoothstep(0.75, 1.0, vK));
          gl_FragColor = vec4(vec3(1.0, 0.80, 0.46) * a, 1.0); }`,
    })
    return { g, m, down: new THREE.Vector3(0, -1, 0), target: new THREE.Object3D() }
  }, [])
  useFrame(() => {
    const L = LAMP.y / -watch.dir.y
    S.target.position.copy(LAMP).addScaledVector(watch.dir, L)
    S.target.updateMatrixWorld()
    spot.current!.target = S.target
    const m = shaft.current!
    const len = L * 1.12
    m.quaternion.setFromUnitVectors(S.down, watch.dir)
    m.scale.set(Math.tan(SPREAD) * len, len, Math.tan(SPREAD) * len)
  })
  return (
    <>
      <primitive object={S.target} />
      <spotLight ref={spot} position={LAMP} angle={SPREAD * 1.15} penumbra={0.45} intensity={760} decay={2} distance={0} color="#ffdf9e" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-near={1} shadow-camera-far={26} shadow-bias={-0.002} shadow-normalBias={0.04} />
      <mesh ref={shaft} geometry={S.g} material={S.m} position={LAMP} frustumCulled={false} renderOrder={5} />
    </>
  )
}

function Halo() {
  const m = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); gl_Position = projectionMatrix * (c + vec4(position.xy, 0.0, 0.0)); }',
        fragmentShader: 'varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.6); gl_FragColor = vec4(vec3(1.0, 0.76, 0.42) * a * 0.85, 1.0); }',
      }),
    [],
  )
  return (
    <mesh position={LAMP} material={m} renderOrder={6}>
      <planeGeometry args={[3.4, 3.4]} />
    </mesh>
  )
}

type Ui = { home: number; going: number; lit: number }

function World({ watch, onUi }: { watch: Watch; onUi: (u: Ui) => void }) {
  useScreenWarmup()
  const sea = useSea()
  const clock = useMemo(() => ({ t: 3 }), [])
  const last = useRef('')
  const warm = useRef(false)
  useFrame((_, raw) => {
    if (!warm.current) {
      warm.current = true
      for (let i = 0; i < (POSTER ? 0 : 60); i++) stepWatch(watch, 1 / 60)
      if (POSTER) {
        watch.aim = { on: true, x: watch.boats[1].x - 0.3, z: watch.boats[1].z }
        for (let i = 0; i < 90; i++) stepWatch(watch, 1 / 60)
      }
    }
    const dt = Math.min(raw, 1 / 30)
    if (!POSTER) {
      clock.t += dt
      stepWatch(watch, dt)
    }
    sea.u.uTime.value = clock.t
    const ui: Ui = { home: watch.home, going: watch.boats.filter((b) => b.v > 0.12).length, lit: watch.boats.filter((b) => b.lit && b.wait <= 0).length }
    const key = JSON.stringify(ui)
    if (key !== last.current) {
      last.current = key
      onUi(ui)
    }
  }, -2)
  const aim = (e: ThreeEvent<PointerEvent>) => {
    if (!watch.aim.on) return
    watch.aim.x = e.point.x
    watch.aim.z = e.point.z
  }
  return (
    <>
      <mesh geometry={sea.top} material={sea.mat} receiveShadow onPointerMove={aim} onPointerDown={aim} />
      <mesh geometry={sea.walls} material={sea.wallMat} />
      <Island />
      <Rocks clock={clock} />
      <Fleet watch={watch} clock={clock} />
      <Whale clock={clock} />
      <Beam watch={watch} />
      <Halo />
    </>
  )
}

export default function Lighthouse() {
  const watch = useMemo(createWatch, [])
  const [mode, setMode] = useState<'auto' | 'manual'>('auto')
  const [ui, setUi] = useState<Ui>({ home: 0, going: 0, lit: 0 })
  const pick = (m: 'auto' | 'manual') => {
    setMode(m)
    if (m === 'manual') watch.aim = { on: true, x: LAMP.x + Math.sin(watch.yaw) * watch.reach, z: LAMP.z + Math.cos(watch.yaw) * watch.reach }
    else watch.aim.on = false
  }
  useEffect(() => () => void (watch.aim.on = false), [watch])
  const line = mode === 'auto' ? (ui.going ? `${ui.going} 艘船看清了路，正在往里走` : '船都停在黑暗里，等光转回来') : ui.lit ? '照着它，它就敢往前开' : '光离开一会儿，船就慢慢停下'
  return (
    <div
      className={`stage lho${mode === 'manual' ? ' lho-aim' : ''}`}
      onPointerDown={(e) => {
        if (mode === 'auto' && !(e.target as HTMLElement).closest('.dock')) pick('manual')
      }}
    >
      <style>{css}</style>
      <Canvas orthographic flat shadows="percentage" dpr={[1, 2]} camera={{ near: 0.1, far: 300 }} gl={{ antialias: true, alpha: false }} onCreated={({ scene }) => void (scene.background = new THREE.Color(BG))}>
        <IsoRig fit={POSTER ? 21.5 : 26.5} mobileFit={21} mobileOffsetY={0.16} offset={[0.18, 0.02]} target={[0, 0.9, 0]} />
        <hemisphereLight args={['#8fb0ee', '#22395c', 1.85]} />
        <directionalLight position={[9, 8, -5]} intensity={1.15} color="#a9c3ff" />
        <World watch={watch} onUi={setUi} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            光照到哪里，
            <br />
            船才敢去哪里
          </h1>
          <p className="lho-text">礁石间只有几条窄路。船被光扫到，就记住前面一小段水面往前开；记忆淡了，它就停下来等。点一下海面，灯由你来掌。</p>
          <div className="lho-now">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={line} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
                {line}
              </motion.p>
            </AnimatePresence>
          </div>
          <p className="lho-count">
            今晚进港 <b>{ui.home}</b> 艘
          </p>
        </motion.div>
        <div className="dock">
          <Seg
            items={[
              { value: 'auto' as const, label: '灯自己转' },
              { value: 'manual' as const, label: '我来掌灯' },
            ]}
            value={mode}
            onChange={pick}
          />
        </div>
        <p className="hint">{mode === 'auto' ? '点海面，亲手掌灯' : '移动鼠标，光跟着走'}</p>
      </div>
    </div>
  )
}

const css = `
.lho { background: ${BG}; touch-action: none; }
.lho-aim { cursor: crosshair; }
.lho canvas { display: block; }
.lho .hero-copy { width: min(390px, calc(100% - 48px)); pointer-events: none; }
.lho .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.lho .scrim { --soft-bg: ${BG}; }
.lho-now { height: 26px; margin-top: 22px; }
.hero-copy .lho-now p { margin: 0; font: 500 15px/26px var(--sans); color: #ffd98a; white-space: nowrap; }
.hero-copy .lho-count { margin-top: 8px; font-size: 13px; }
.lho-count b { margin: 0 3px; font: 600 20px/1 var(--display); color: var(--fg); font-variant-numeric: tabular-nums; }
@media (max-width: 760px) {
  .lho .hero-copy h1 { font-size: 28px; }
  .lho .hero-copy h1 br, .lho-text { display: none; }
  .lho-now { margin-top: 8px; }
  .hero-copy .lho-count { margin-top: 2px; }
}
`
