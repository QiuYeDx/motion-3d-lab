import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { IsoRig, POSTER } from '../../lib/iso'
import { useScreenWarmup } from './isoWarmup'
import { CHAIRS, HALF, LIFT, PEOPLE, chairAt, createHill, height, send, stepHill, toXZ, type Hill } from './skiCore'
import { useBakeStatic } from './staticMerge'

/*
 * 滑雪场 — skiCore.ts moves people; here every skier's two skis are stamped into a top-down map each frame, and the snow
 * reads that map as blue grooves. The map fades slowly (or quickly, when it snows), so busy lines stay carved in.
 */

const C = { wood: '#a9714b', wood2: '#8a5a3c', roof: '#e2604a', dark: '#3f4a63', steel: '#8b97b0', snow: '#ffffff', pine: '#4d8a78', pine2: '#5f9d88' }
const COATS = ['#f0664b', '#ffc24a', '#2f9a94', '#5a78d6', '#e87aa4', '#3f4a63', '#8a63c9', '#4fae6b']
type V3 = [number, number, number]
type Ctl = { night: boolean; snow: number; click: { x: number; y: number } | null }

function Box({ min, max, c }: { min: V3; max: V3; c: string }) {
  return (
    <mesh position={[(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]} castShadow receiveShadow>
      <boxGeometry args={[max[0] - min[0], max[1] - min[1], max[2] - min[2]]} />
      <meshLambertMaterial color={c} />
    </mesh>
  )
}

function useTracks(hill: Hill, ctl: Ctl) {
  const gl = useThree((s) => s.gl)
  const S = useMemo(() => {
    const rt = () => new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main() { gl_FragColor = vec4(max(0.0, texture2D(t, vUv).r * k - 0.00008), 0.0, 0.0, 1.0); }' }),
    )
    quad.frustumCulled = false
    // one short segment per ski, from where it was to where it is
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PEOPLE * 2 * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage))
    const marks = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); }' }))
    marks.frustumCulled = false
    return { a: rt(), b: rt(), quad, marks, s1: new THREE.Scene().add(quad), s2: new THREE.Scene().add(marks), cam: new THREE.Camera(), prev: new Float32Array(PEOPLE * 3).fill(NaN), tex: { value: null as THREE.Texture | null }, warm: false }
  }, [])
  useEffect(
    () => () => {
      S.a.dispose()
      S.b.dispose()
      S.quad.geometry.dispose()
      ;(S.quad.material as THREE.Material).dispose()
      S.marks.geometry.dispose()
      ;(S.marks.material as THREE.Material).dispose()
    },
    [S],
  )
  const stamp = (dt: number) => {
    const p = S.marks.geometry.attributes.position as THREE.BufferAttribute
    let n = 0
    hill.skiers.forEach((s, i) => {
      const on = s.mode === 'ski' || s.mode === 'glide'
      const px = S.prev[i * 3]
      const pz = S.prev[i * 3 + 1]
      const moved = Math.hypot(s.x - px, s.z - pz)
      if (on && moved < 0.5 && moved > 1e-4) {
        const ux = (s.x - px) / moved
        const uz = (s.z - pz) / moved
        // edges bite harder in a turn, so the outer groove gets wider
        for (const side of [-1, 1]) {
          const w = 0.013 + 0.016 * Math.abs(s.lean) * (side * s.lean > 0 ? 1.6 : 0.6)
          const ox = -uz * side * 0.052
          const oz = ux * side * 0.052
          const q = (x: number, z: number, e: number) => p.setXYZ(n++, (x + ox - uz * w * e) / HALF, -(z + oz + ux * w * e) / HALF, 0)
          q(px, pz, -1)
          q(px, pz, 1)
          q(s.x, s.z, 1)
          q(px, pz, -1)
          q(s.x, s.z, 1)
          q(s.x, s.z, -1)
        }
      }
      S.prev[i * 3] = on ? s.x : NaN
      S.prev[i * 3 + 1] = s.z
    })
    S.marks.geometry.setDrawRange(0, n)
    p.needsUpdate = true
    const auto = gl.autoClear
    const was = gl.getRenderTarget()
    gl.autoClear = false
    if (!S.warm) {
      S.warm = true
      for (const t of [S.a, S.b]) {
        gl.setRenderTarget(t)
        gl.clear()
      }
    }
    const u = (S.quad.material as THREE.ShaderMaterial).uniforms
    u.t.value = S.a.texture
    u.k.value = Math.exp(-dt / (ctl.snow > 0 ? 1.4 : 34))
    gl.setRenderTarget(S.b)
    gl.render(S.s1, S.cam)
    if (n) gl.render(S.s2, S.cam)
    ;[S.a, S.b] = [S.b, S.a]
    S.tex.value = S.a.texture
    gl.setRenderTarget(was)
    gl.autoClear = auto
  }
  return { tex: S.tex, stamp }
}

function Mountain({ tex }: { tex: { value: THREE.Texture | null } }) {
  const S = useMemo(() => {
    const N = 150
    const top = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N, N).rotateX(-Math.PI / 2)
    const p = top.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)))
    top.computeVertexNormals()
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' })
    mat.onBeforeCompile = (s) => {
      s.uniforms.tTrack = tex
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n  vT = vec2(position.x, -position.z) / ${(HALF * 2).toFixed(2)} + 0.5;`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vT;\nuniform sampler2D tTrack;').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float e = 1.0 / 1024.0;
  float k = texture2D(tTrack, vT).r;
  float lit = texture2D(tTrack, vT + vec2(-e, -e) * 1.4).r - texture2D(tTrack, vT + vec2(e, e) * 1.4).r;
  diffuseColor.rgb = mix(vec3(0.93, 0.96, 1.0), vec3(0.50, 0.65, 0.90), clamp(k * 1.05, 0.0, 0.92));
  diffuseColor.rgb += lit * 0.10;`,
      )
    }
    // the cut sides: snow, earth, rock
    const wall = (get: (t: number) => [number, number]) => {
      const pos: number[] = []
      const col: number[] = []
      const bands: [number, string][] = [[0, '#f6f9ff'], [-0.28, '#dfe8f6'], [-0.281, '#b99b83'], [-0.9, '#a5866f'], [-0.901, '#8d8c9a'], [-20, '#75758a']]
      for (let i = 0; i < 90; i++) {
        const [x0, z0] = get(i / 90)
        const [x1, z1] = get((i + 1) / 90)
        for (let b = 0; b < bands.length - 1; b++) {
          const y = (x: number, z: number, k: number) => Math.max(-1.1, height(x, z) + bands[k][0] * (1 + 0.12 * Math.sin(x * 2 + z * 3 + k)))
          const v = [[x0, y(x0, z0, b), z0, b], [x0, y(x0, z0, b + 1), z0, b + 1], [x1, y(x1, z1, b + 1), z1, b + 1], [x0, y(x0, z0, b), z0, b], [x1, y(x1, z1, b + 1), z1, b + 1], [x1, y(x1, z1, b), z1, b]]
          for (const [x, yy, z, k] of v) {
            pos.push(x, yy, z)
            const c = new THREE.Color(bands[k][1])
            col.push(c.r, c.g, c.b)
          }
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      g.computeVertexNormals()
      return g
    }
    const walls = [wall((t) => [-HALF + t * HALF * 2, HALF]), wall((t) => [HALF, HALF - t * HALF * 2])]
    return { top, mat, walls, wm: new THREE.MeshLambertMaterial({ vertexColors: true }) }
  }, [tex])
  return (
    <>
      <mesh geometry={S.top} material={S.mat} castShadow receiveShadow />
      {S.walls.map((g, i) => (
        <mesh key={i} geometry={g} material={S.wm} />
      ))}
    </>
  )
}

function Forest({ hill }: { hill: Hill }) {
  const S = useMemo(() => {
    const cone = [new THREE.ConeGeometry(0.34, 0.5, 8), new THREE.ConeGeometry(0.265, 0.44, 8), new THREE.ConeGeometry(0.18, 0.38, 8)]
    const cap = new THREE.ConeGeometry(0.185, 0.24, 8)
    const mk = (g: THREE.BufferGeometry, color: string, y: number, sc = 1) => {
      const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color }), hill.trees.length)
      const M = new THREE.Matrix4()
      hill.trees.forEach((t, i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(t.x, height(t.x, t.z) + y * t.s, t.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.3), new THREE.Vector3(1, 1, 1).multiplyScalar(t.s * sc))))
      m.castShadow = m.receiveShadow = true
      return m
    }
    return [mk(new THREE.CylinderGeometry(0.05, 0.06, 0.3, 6), C.wood2, 0.08), mk(cone[0], C.pine, 0.42), mk(cone[1], C.pine2, 0.7), mk(cone[2], C.pine, 0.96), mk(cap, '#fbfdff', 1.045)]
  }, [hill])
  return (
    <>
      {S.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  )
}

const on = (d: number, l: number): V3 => {
  const [x, z] = toXZ(d, l)
  return [x, height(x, z), z]
}
function Village({ lamp }: { lamp: THREE.MeshBasicMaterial }) {
  const g = useRef<THREE.Group>(null)
  useBakeStatic(g)
  const roof = useMemo(() => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1.15, 0), new THREE.Vector2(0, 0.95), new THREE.Vector2(1.15, 0), new THREE.Vector2(1.0, -0.12), new THREE.Vector2(0, 0.72), new THREE.Vector2(-1.0, -0.12)]), { depth: 2.5, bevelEnabled: false }).translate(0, 0, -1.25), [])
  const gable = useMemo(() => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.85, 0), new THREE.Vector2(0, 0.72), new THREE.Vector2(0.85, 0)]), { depth: 2.0, bevelEnabled: false }).translate(0, 0, -1), [])
  const lodge = on(5.6, -3.4)
  const station = on(LIFT.bottom + 0.15, LIFT.l)
  const head = on(LIFT.top - 0.2, LIFT.l)
  const pylons = [0.3, 0.63].map((t) => on(LIFT.bottom + (LIFT.top - LIFT.bottom) * t, LIFT.l))
  return (
    <>
      <group ref={g}>
        <group position={lodge}>
          <Box min={[-1.0, -0.2, -1.15]} max={[1.0, 0.12, 1.45]} c="#cfc6bb" />
          <Box min={[-0.85, 0.12, -1]} max={[0.85, 0.95, 1]} c={C.wood} />
          <mesh geometry={gable} position-y={0.95} castShadow receiveShadow>
            <meshLambertMaterial color={C.wood2} />
          </mesh>
          <mesh geometry={roof} position-y={1.02} castShadow receiveShadow>
            <meshLambertMaterial color="#f7faff" />
          </mesh>
          <Box min={[0.35, 1.3, -0.6]} max={[0.6, 2.05, -0.35]} c="#cfc6bb" />
          <Box min={[-0.2, 0.12, 1.0]} max={[0.2, 0.72, 1.03]} c={C.roof} />
        </group>
        <group position={station}>
          <Box min={[-0.5, -0.2, -0.5]} max={[0.5, 0.06, 0.5]} c="#cfc6bb" />
          <Box min={[-0.09, 0, -0.09]} max={[0.09, 1.9, 0.09]} c={C.steel} />
          <Box min={[-0.55, 1.88, -0.55]} max={[0.55, 2.12, 0.55]} c={C.roof} />
          <Box min={[-0.6, 2.12, -0.6]} max={[0.6, 2.18, 0.6]} c="#f7faff" />
        </group>
        <group position={head}>
          <Box min={[-0.09, -0.2, -0.09]} max={[0.09, 1.86, 0.09]} c={C.steel} />
          <Box min={[-0.42, 1.8, -0.42]} max={[0.42, 1.98, 0.42]} c={C.roof} />
          <Box min={[-0.46, 1.98, -0.46]} max={[0.46, 2.03, 0.46]} c="#f7faff" />
        </group>
        {pylons.map((p, i) => (
          <group key={i} position={p}>
            <Box min={[-0.055, -0.3, -0.055]} max={[0.055, 1.68, 0.055]} c={C.steel} />
            <mesh position-y={1.68} rotation-y={Math.PI / 4} castShadow>
              <boxGeometry args={[0.86, 0.07, 0.09]} />
              <meshLambertMaterial color={C.steel} />
            </mesh>
          </group>
        ))}
        {/* snowman and a rack of skis */}
        <group position={on(6.1, -1.1)}>
          {[[0.2, 0.24], [0.48, 0.17], [0.7, 0.12]].map(([y, r]) => (
            <mesh key={y} position-y={y} castShadow receiveShadow>
              <sphereGeometry args={[r, 18, 14]} />
              <meshLambertMaterial color="#ffffff" />
            </mesh>
          ))}
          <mesh position={[0.08, 0.7, 0.08]} rotation={[1.2, 0.78, 0]}>
            <coneGeometry args={[0.025, 0.14, 8]} />
            <meshLambertMaterial color="#f08a3c" />
          </mesh>
          <mesh position-y={0.84} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 0.12, 14]} />
            <meshLambertMaterial color={C.dark} />
          </mesh>
          <mesh position-y={0.59} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.125, 0.03, 8, 20]} />
            <meshLambertMaterial color={C.roof} />
          </mesh>
        </group>
        <group position={on(6.6, -2.0)}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[i * 0.13 - 0.2, 0.36, -i * 0.13 + 0.2]} rotation={[0, 0.78, 0.06]} castShadow>
              <boxGeometry args={[0.05, 0.82, 0.02]} />
              <meshLambertMaterial color={COATS[i]} />
            </mesh>
          ))}
        </group>
        {/* flags along the finish */}
        {[-5.2, -2.2, 0.9, 3.5].map((l, i) => {
          const p = on(3.3, l)
          return (
            <group key={l} position={p}>
              <Box min={[-0.02, 0, -0.02]} max={[0.02, 0.85, 0.02]} c={C.dark} />
              <mesh position={[0.13, 0.72, -0.13]} rotation-y={Math.PI / 4} castShadow>
                <boxGeometry args={[0.34, 0.2, 0.015]} />
                <meshLambertMaterial color={COATS[i % 3]} />
              </mesh>
            </group>
          )
        })}
      </group>
      {/* what lights up at night */}
      <group position={lodge}>
        {[[-0.5, 0.52, 1.015, 0], [0.5, 0.52, 1.015, 0], [0.865, 0.52, 0.45, 1], [0.865, 0.52, -0.35, 1]].map(([x, y, z, side], i) => (
          <mesh key={i} position={[x, y, z]} rotation-y={side ? Math.PI / 2 : 0} material={lamp}>
            <planeGeometry args={[0.3, 0.32]} />
          </mesh>
        ))}
      </group>
      {[[-6, -2.3], [-3.4, 0.9], [-0.8, -2.3], [1.2, 0.95]].map(([d, l], i) => (
        <group key={i} position={on(d, l)}>
          <mesh position-y={0.7} castShadow>
            <cylinderGeometry args={[0.025, 0.03, 1.4, 6]} />
            <meshLambertMaterial color={C.dark} />
          </mesh>
          <mesh position-y={1.42} material={lamp}>
            <boxGeometry args={[0.18, 0.1, 0.18]} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/** cable, chairs and everybody on the hill */
function Everyone({ hill }: { hill: Hill }) {
  const S = useMemo(() => {
    const lam = () => new THREE.MeshLambertMaterial({ color: '#ffffff' })
    const mk = (g: THREE.BufferGeometry, n: number, colour: (i: number) => string) => {
      const m = new THREE.InstancedMesh(g, lam(), n)
      const c = new THREE.Color()
      for (let i = 0; i < n; i++) m.setColorAt(i, c.set(colour(i)))
      m.castShadow = true
      m.frustumCulled = false
      return m
    }
    const pts: THREE.Vector3[] = []
    const c = { x: 0, y: 0, z: 0, up: true }
    for (let i = 0; i <= 160; i++) {
      chairAt(i / 160, c)
      pts.push(new THREE.Vector3(c.x, c.y + 0.02, c.z))
    }
    return {
      cable: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 320, 0.012, 5, true),
      skis: mk(new THREE.BoxGeometry(0.045, 0.018, 0.5), PEOPLE * 2, (i) => ['#33415f', '#f4f6fb', '#ffc24a'][(i >> 1) % 3]),
      legs: mk(new THREE.BoxGeometry(0.13, 0.17, 0.12).translate(0, 0.095, 0), PEOPLE, (i) => ['#33415f', '#4b5674', '#2f6f7c'][i % 3]),
      body: mk(new THREE.CapsuleGeometry(0.085, 0.11, 5, 12).translate(0, 0.27, 0), PEOPLE, (i) => COATS[i % COATS.length]),
      head: mk(new THREE.SphereGeometry(0.075, 14, 12).translate(0, 0.44, 0.01), PEOPLE, (i) => ['#fff', '#33415f', '#ffc24a', '#f0664b'][i % 4]),
      seat: mk(new THREE.BoxGeometry(0.42, 0.04, 0.17), CHAIRS, () => '#e2604a'),
      back: mk(new THREE.BoxGeometry(0.42, 0.2, 0.03).translate(0, 0.12, -0.09), CHAIRS, () => '#e2604a'),
      hang: mk(new THREE.BoxGeometry(0.022, 0.62, 0.022).translate(0, 0.31, -0.09), CHAIRS, () => '#6d7993'),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      q2: new THREE.Quaternion(),
      p: new THREE.Vector3(),
      s: new THREE.Vector3(),
      n: new THREE.Vector3(),
      f: new THREE.Vector3(),
      r: new THREE.Vector3(),
      o: new THREE.Vector3(),
      e: new THREE.Euler(),
      c: { x: 0, y: 0, z: 0, up: true },
    }
  }, [])
  useFrame(() => {
    for (let k = 0; k < CHAIRS; k++) {
      chairAt(hill.lift + k / CHAIRS, S.c)
      const yaw = S.c.up ? -Math.PI * 0.75 : Math.PI * 0.25
      S.q.setFromEuler(S.e.set(0, yaw, Math.sin(hill.now * 1.7 + k) * 0.05))
      S.m.compose(S.p.set(S.c.x, S.c.y - 0.6, S.c.z), S.q, S.s.set(1, 1, 1))
      S.seat.setMatrixAt(k, S.m)
      S.back.setMatrixAt(k, S.m)
      S.hang.setMatrixAt(k, S.m)
    }
    hill.skiers.forEach((s, i) => {
      const show = s.mode === 'off' ? 0 : 0.3 + 0.7 * s.pop
      const sz = show * 1.25
      if (s.mode === 'lift') {
        const yaw = -Math.PI * 0.75
        const side = s.seat ? 0.11 : -0.11
        S.p.set(s.x + Math.cos(yaw) * side, s.y - 0.66, s.z - Math.sin(yaw) * side)
        S.q.setFromEuler(S.e.set(0, yaw, 0))
      } else {
        const a = Math.PI / 4 + s.dir // yaw of the travel direction
        const e = 0.09
        S.n.set(height(s.x - e, s.z) - height(s.x + e, s.z), 2 * e, height(s.x, s.z - e) - height(s.x, s.z + e)).normalize()
        S.f.set(Math.sin(a), 0, Math.cos(a))
        S.f.addScaledVector(S.n, -S.f.dot(S.n)).normalize()
        S.r.crossVectors(S.n, S.f)
        S.q.setFromRotationMatrix(S.m.makeBasis(S.r, S.n, S.f))
        S.p.set(s.x, s.y + 0.015, s.z)
      }
      S.s.setScalar(Math.max(0.0001, sz))
      for (const k of [0, 1]) {
        S.o.set((k ? 0.052 : -0.052) * sz, 0, 0.03 * sz).applyQuaternion(S.q).add(S.p)
        S.skis.setMatrixAt(i * 2 + k, S.m.compose(S.o, S.q, S.s))
      }
      // lean into the turn from the boots up, a little forward
      S.q2.setFromEuler(S.e.set(s.mode === 'ski' ? 0.22 : s.mode === 'lift' ? -0.1 : 0.05, 0, -s.lean * 0.95))
      S.q.multiply(S.q2)
      S.m.compose(S.p, S.q, S.s)
      S.legs.setMatrixAt(i, S.m)
      S.body.setMatrixAt(i, S.m)
      S.head.setMatrixAt(i, S.m)
    })
    for (const o of [S.skis, S.legs, S.body, S.head, S.seat, S.back, S.hang]) o.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <mesh geometry={S.cable}>
        <meshLambertMaterial color="#59657f" />
      </mesh>
      {[S.skis, S.legs, S.body, S.head, S.seat, S.back, S.hang].map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  )
}

function Flurry({ ctl }: { ctl: Ctl }) {
  const S = useMemo(() => {
    const n = 900
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, () => Math.random()), 3))
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uS: { value: 1 } },
      vertexShader: 'uniform float uT, uS; attribute vec3 dummy; void main() { vec3 p = position; float y = fract(p.y - uT * (0.05 + 0.04 * fract(p.x * 57.0))); vec3 w = vec3((p.x - 0.5) * 19.0 + sin(uT + p.z * 40.0) * 0.3, y * 13.0 - 1.0, (p.z - 0.5) * 19.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); gl_PointSize = uS * (2.0 + 3.0 * fract(p.z * 91.0)); }',
      fragmentShader: 'uniform float uA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(1.0, 1.0, 1.0, uA * (1.0 - smoothstep(0.4, 1.0, d))); }',
    })
    return { g, m }
  }, [])
  useFrame((st, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const u = S.m.uniforms
    u.uT.value += dt
    u.uS.value = st.viewport.dpr
    const to = ctl.snow > 0 ? 0.95 : ctl.night ? 0.3 : 0
    u.uA.value += (to - u.uA.value) * (1 - Math.exp(-dt * 2))
  })
  return <points geometry={S.g} material={S.m} frustumCulled={false} renderOrder={5} />
}

type Ui = { out: number; runs: number }

function World({ hill, ctl, onUi, onSend }: { hill: Hill; ctl: Ctl; onUi: (u: Ui) => void; onSend: (ok: boolean) => void }) {
  const camera = useThree((s) => s.camera)
  useScreenWarmup()
  const { tex, stamp } = useTracks(hill, ctl)
  const last = useRef('')
  const warm = useRef(false)
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: '#8fa3c4' }), [])
  const L = useRef<{ h: THREE.HemisphereLight | null; d: THREE.DirectionalLight | null; p: (THREE.PointLight | null)[]; k: number }>({ h: null, d: null, p: [], k: 0 })
  const T = useMemo(() => ({ ray: new THREE.Raycaster(), a: new THREE.Color(), b: new THREE.Color(), day: { sky: '#ffffff', gr: '#b8cdf0', sun: '#fff1d8', lamp: '#8fa3c4' }, night: { sky: '#6f8fd8', gr: '#24356a', sun: '#a9c0ff', lamp: '#ffd68a' } }), [])
  useFrame((_, raw) => {
    if (!warm.current) {
      warm.current = true
      // the hill has been open for a while
      for (let i = 0; i < 1500; i++) {
        stepHill(hill, 1 / 30)
        if (i > 500) stamp(1 / 30)
      }
    }
    const dt = Math.min(raw, 1 / 30)
    if (!POSTER) {
      stepHill(hill, dt)
      stamp(dt)
    }
    ctl.snow = Math.max(0, ctl.snow - dt)
    if (ctl.click) {
      T.ray.setFromCamera(new THREE.Vector2(ctl.click.x, ctl.click.y), camera)
      ctl.click = null
      const { origin: o, direction: r } = T.ray.ray
      // walk the ray down to the snow
      const s0 = (9.5 - o.y) / r.y
      for (let s = s0; s < s0 + 22; s += 0.04) {
        const x = o.x + r.x * s
        const z = o.z + r.z * s
        if (Math.abs(x) < HALF && Math.abs(z) < HALF && o.y + r.y * s < height(x, z)) {
          onSend(send(hill, x, z))
          break
        }
      }
    }
    const l = L.current
    l.k += ((ctl.night ? 1 : 0) - l.k) * (1 - Math.exp(-dt * 2.4))
    const mix = (k: keyof typeof T.day) => T.a.set(T.day[k]).lerp(T.b.set(T.night[k]), l.k)
    l.h!.color.copy(mix('sky'))
    l.h!.groundColor.copy(mix('gr'))
    l.h!.intensity = 1.75 - l.k * 0.6
    l.d!.color.copy(mix('sun'))
    l.d!.intensity = 1.75 - l.k * 1.2
    lamp.color.copy(mix('lamp'))
    l.p.forEach((p) => p && (p.intensity = l.k * 9))
    const ui: Ui = { out: hill.skiers.filter((s) => s.mode === 'ski').length, runs: hill.runs }
    const key = `${ui.out}|${ui.runs}`
    if (key !== last.current) {
      last.current = key
      onUi(ui)
    }
  }, -1)
  return (
    <>
      <hemisphereLight ref={(h) => void (L.current.h = h)} args={['#ffffff', '#b8cdf0', 1.75]} />
      <directionalLight ref={(d) => void (L.current.d = d)} position={[-7, 15, 6]} intensity={1.75} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-camera-far={44} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-radius={3} />
      {[[-6, -2.3], [-3.4, 0.9], [-0.8, -2.3], [1.2, 0.95], [5.4, -2.2]].map(([d, l], i) => {
        const p = on(d, l)
        return <pointLight key={i} ref={(q) => void (L.current.p[i] = q)} position={[p[0], p[1] + 1.5, p[2]]} color="#ffcf8a" intensity={0} distance={4.6} decay={1.4} />
      })}
      <Mountain tex={tex} />
      <Forest hill={hill} />
      <Village lamp={lamp} />
      <Everyone hill={hill} />
      <Flurry ctl={ctl} />
    </>
  )
}

export default function SkiResort() {
  const hill = useMemo(createHill, [])
  const ctl = useMemo<Ctl>(() => ({ night: false, snow: 0, click: null }), [])
  const [ui, setUi] = useState<Ui>({ out: 0, runs: 0 })
  const [night, setNight] = useState(false)
  const [say, setSay] = useState('')
  useEffect(() => {
    if (!say) return
    const id = setTimeout(() => setSay(''), 2600)
    return () => clearTimeout(id)
  }, [say])
  const line = say || `雪道上有 ${ui.out} 个人`
  return (
    <div
      className={`stage ski${night ? ' ski-night' : ''}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        ctl.click = { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 }
      }}
    >
      <style>{css}</style>
      <div className="ski-sky" />
      <Canvas orthographic flat shadows="percentage" dpr={[1, 2]} camera={{ near: 0.1, far: 300 }} gl={{ antialias: true, alpha: true }}>
        <IsoRig fit={POSTER ? 22.5 : 24} mobileFit={19.5} mobileOffsetY={0.15} offset={[0.19, 0.01]} target={[0, 2.6, 0]} />
        <World hill={hill} ctl={ctl} onUi={setUi} onSend={(ok) => setSay(ok ? '有人从那里出发了' : '那里放不了人，点雪坡试试')} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            每个人都在
            <br />
            雪上写一行字
          </h1>
          <p className="ski-text">上山坐缆车，下山各走各的路：绕开树，让开人，拐弯时把雪刃压得更深一点。滑得越多的地方，雪痕越密。</p>
          <div className="ski-now">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.b key={say || 'n'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
                {line}
              </motion.b>
            </AnimatePresence>
          </div>
          <p className="ski-runs">今天一共滑了 {ui.runs} 趟</p>
        </motion.div>
        <div className="dock">
          <Seg
            items={[
              { value: 'day', label: '白天' },
              { value: 'night', label: '夜场' },
            ]}
            value={night ? 'night' : 'day'}
            onChange={(v) => {
              ctl.night = v === 'night'
              setNight(ctl.night)
            }}
          />
          <span className="dock-sep" />
          <button
            className="seg"
            onClick={() => {
              ctl.snow = 5
              setSay('新雪把旧的痕迹盖住了')
            }}
          >
            <span>下场雪</span>
          </button>
        </div>
        <p className="hint">点雪坡，从那里放一个人下去</p>
      </div>
    </div>
  )
}

const css = `
.ski { background: #dfe9f5; cursor: pointer; }
.ski-sky { position: absolute; inset: 0; background: radial-gradient(110% 90% at 66% 36%, #f5f9ff 0%, #dde8f6 55%, #c3d4ea 100%); }
.ski-sky::after { content: ''; position: absolute; inset: 0; background: radial-gradient(110% 90% at 66% 36%, #2c3f74 0%, #1a2750 55%, #101a3a 100%); opacity: 0; transition: opacity 1.2s; }
.ski-night .ski-sky::after { opacity: 1; }
.ski-night { --fg: #f4f2ee; --fg-2: rgba(244, 242, 238, .7); --glass: rgba(24, 24, 40, .5); --glass-line: rgba(255, 255, 255, .09); color: var(--fg); }
.ski-night .seg-bg { background: rgba(255, 255, 255, .16); }
.ski canvas { display: block; }
.ski .hero-copy { width: min(390px, calc(100% - 48px)); pointer-events: none; }
.ski .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.ski .hero-copy h1, .ski .hero-copy p { transition: color .8s; }
.ski .scrim { --soft-bg: #e6eef9; }
.ski-night .scrim { --soft-bg: #1d2b57; }
.ski-now { height: 28px; margin-top: 22px; }
.ski-now b { display: block; font: 600 18px/28px var(--display); white-space: nowrap; color: #d9512f; font-variant-numeric: tabular-nums; }
.ski-night .ski-now b { color: #ffd68a; }
.hero-copy .ski-runs { margin-top: 4px; font-size: 13px; }
@media (max-width: 760px) {
  .ski .hero-copy h1 { font-size: 28px; }
  .ski .hero-copy h1 br, .ski-text { display: none; }
  .ski-now { margin-top: 8px; }
}
`
