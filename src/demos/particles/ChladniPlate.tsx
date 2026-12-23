import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { animate, motion, motionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'
import { F_MAX, F_MIN, GRID, MODES, nearestMode, sampleField, type PlateKind } from './chladniModel'

/*
 * 克拉尼沙图 — a metal plate driven at its centre, with 40 000 grains of sand on it.
 * The plate's vibration field (chladniModel) lives in a half-float texture: the plate and the grains both read it
 * in their vertex shaders, so in slow motion the sand rides the bending metal. The grains themselves are simulated
 * on the CPU: where the plate moves they are kicked up and land a little further downhill, on the nodal lines they
 * are left alone — nothing tells them where the lines are.
 */

const COUNT = 40000
const HALF = 2 // plate half-size, world units
const THICK = 0.055
const BG = '#0d0f15'
const LAST = GRID - 1

type Ctl = {
  kind: PlateKind
  freq: MotionValue<number>
  slow: MotionValue<number>
  tilt: MotionValue<number> // 0 three-quarter view, 1 straight down
  grow: MotionValue<number>
  field: Float32Array
  strength: number
  finger: { on: boolean; x: number; y: number; px: number; py: number }
  scatter: boolean
  hush: number // 0 … 1, how much sand is still moving (drives the hiss)
  audio: { ctx: AudioContext; osc: OscillatorNode; tone: GainNode; hiss: GainNode } | null
  sound: boolean
}

/* ------------------------------------------------------------------ shaders */

const FIELD = /* glsl */ `
uniform sampler2D tField;
uniform float uDisp;    // displacement amplitude, plate units
uniform float uPhase;
float field(vec2 p) { return texture2D(tField, (p * 0.5 + 0.5) * ${(LAST / GRID).toFixed(6)} + ${(0.5 / GRID).toFixed(6)}).r; }
`
const PLATE_VERT = /* glsl */ `
${FIELD}
attribute float aDrop;
varying vec3 vPos;
varying vec3 vN;
varying vec2 vP;
varying float vSide;
void main() {
  vec2 p = position.xz;
  float h = field(p) * uDisp * uPhase;
  float e = 0.02;
  float hx = (field(p + vec2(e, 0.0)) - field(p - vec2(e, 0.0))) * uDisp * uPhase / (2.0 * e);
  float hy = (field(p + vec2(0.0, e)) - field(p - vec2(0.0, e))) * uDisp * uPhase / (2.0 * e);
  vSide = length(normal.xz);
  vN = normalize(mat3(modelMatrix) * (vSide > 0.5 ? normal : normalize(vec3(-hx, 1.0, -hy))));
  vP = p;
  vec4 w = modelMatrix * vec4(p.x, h - aDrop, p.y, 1.0);
  vPos = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const PLATE_FRAG = /* glsl */ `
${FIELD}
uniform float uTint;
uniform float uRound;
varying vec3 vPos;
varying vec3 vN;
varying vec2 vP;
varying float vSide;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vPos);
  // brushed finish: straight grain on the square plate, turned grain on the round one
  float r = length(vP);
  float along = mix(vP.y, r, uRound);
  float grain = hash(vec2(floor(along * 420.0), 3.0)) * 0.6 + hash(vec2(floor(along * 1100.0), 7.0)) * 0.4;
  vec3 t = normalize(mix(vec3(1.0, 0.0, 0.0), vec3(-vP.y, 0.0, vP.x) / max(r, 1e-3), uRound));
  vec3 l1 = normalize(vec3(-0.55, 0.75, -0.5));
  vec3 l2 = normalize(vec3(0.8, 0.5, 0.35));
  vec3 h1 = normalize(l1 + v), h2 = normalize(l2 + v);
  float a1 = dot(t, h1), a2 = dot(t, h2);
  float s1 = pow(max(1.0 - a1 * a1, 0.0), 60.0) * pow(max(dot(n, h1), 0.0), 5.0);
  float s2 = pow(max(1.0 - a2 * a2, 0.0), 90.0) * pow(max(dot(n, h2), 0.0), 8.0);
  vec3 col = vec3(0.017, 0.020, 0.030) * (0.75 + 0.5 * grain) * (0.55 + 0.6 * max(dot(n, l1), 0.0));
  col += vec3(0.26, 0.33, 0.50) * s1 * (0.045 + 0.09 * grain);
  col += vec3(0.60, 0.42, 0.26) * s2 * (0.05 + 0.10 * grain);
  // which way each patch is swinging: warm up, cool down
  float f = field(vP);
  vec3 swing = f > 0.0 ? vec3(0.85, 0.30, 0.10) : vec3(0.08, 0.32, 0.80);
  col += swing * smoothstep(0.06, 1.0, abs(f)) * uTint;
  if (vSide > 0.5) col = vec3(0.10, 0.12, 0.16) * (0.5 + 0.9 * max(dot(n, l2), 0.0));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`

const SAND_VERT = /* glsl */ `
${FIELD}
uniform float uScale;   // px per world unit at distance 1
uniform float uSize;
attribute float aSeed;
varying float vSeed;
varying float vLift;
void main() {
  float h = field(position.xz) * uDisp * uPhase;
  float s = uSize * (0.7 + 0.6 * aSeed);
  vec4 w = modelMatrix * vec4(position.x, h + position.y, position.z, 1.0);
  w.y += s * 0.45;
  vec4 mv = viewMatrix * w;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, s * uScale / -mv.z);
  vSeed = aSeed;
  vLift = position.y;
}`
const SAND_FRAG = /* glsl */ `
varying float vSeed;
varying float vLift;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  vec3 n = vec3(q.x, -q.y, sqrt(1.0 - d));
  float l = 0.42 + 0.75 * max(dot(n, normalize(vec3(-0.5, 0.75, 0.45))), 0.0);
  vec3 a = vec3(0.78, 0.52, 0.25), b = vec3(0.98, 0.84, 0.60), c = vec3(0.60, 0.36, 0.18);
  vec3 col = mix(a, b, smoothstep(0.15, 0.7, vSeed));
  col = mix(col, c, step(0.93, fract(vSeed * 17.0)));
  gl_FragColor = vec4(col * l * (1.0 + min(vLift * 2.0, 0.35)), 1.0);
  #include <colorspace_fragment>
}`

/* ------------------------------------------------------------------ geometry */

/** a plate with a bending top and a skirt; x/z in −1 … 1 so the shader can look itself up in the field */
function plateGeometry(kind: PlateKind) {
  const pos: number[] = []
  const nor: number[] = []
  const drop: number[] = []
  const idx: number[] = []
  const rim: [number, number][] = []
  if (kind === 'square') {
    const N = 96
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        pos.push((i / N) * 2 - 1, 0, (j / N) * 2 - 1)
        nor.push(0, 1, 0)
        drop.push(0)
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i
        idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2)
      }
    for (let s = 0; s < 4; s++)
      for (let i = 0; i < N; i++) {
        const t = (i / N) * 2 - 1
        rim.push(s === 0 ? [t, 1] : s === 1 ? [1, -t] : s === 2 ? [-t, -1] : [-1, t])
      }
  } else {
    const RINGS = 48
    const SEG = 144
    pos.push(0, 0, 0)
    nor.push(0, 1, 0)
    drop.push(0)
    for (let r = 1; r <= RINGS; r++)
      for (let s = 0; s < SEG; s++) {
        const a = (s / SEG) * Math.PI * 2
        pos.push((Math.cos(a) * r) / RINGS, 0, (Math.sin(a) * r) / RINGS)
        nor.push(0, 1, 0)
        drop.push(0)
      }
    for (let s = 0; s < SEG; s++) {
      const s1 = (s + 1) % SEG
      idx.push(0, 1 + s1, 1 + s)
      for (let r = 0; r < RINGS - 1; r++) {
        const a = 1 + r * SEG
        idx.push(a + s, a + s1, a + SEG + s, a + s1, a + SEG + s1, a + SEG + s)
      }
    }
    for (let s = 0; s < SEG; s++) {
      const a = -(s / SEG) * Math.PI * 2
      rim.push([Math.cos(a), Math.sin(a)])
    }
  }
  const base = pos.length / 3
  rim.forEach(([x, z], i) => {
    const [x1, z1] = rim[(i + 1) % rim.length]
    const nx = -(z1 - z)
    const nz = x1 - x
    const l = Math.hypot(nx, nz) || 1
    for (const d of [0, THICK / HALF]) {
      pos.push(x, 0, z, x1, 0, z1)
      nor.push(nx / l, 0, nz / l, nx / l, 0, nz / l)
      drop.push(d, d)
    }
    const a = base + i * 4
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aDrop', new THREE.Float32BufferAttribute(drop, 1))
  g.setIndex(idx)
  return g
}

/* ------------------------------------------------------------------ sand */

/** hold: how much shaking a grain tolerates before it hops — the spread gives the bands a dense core and a loose edge */
type Sand = { pos: Float32Array; vel: Float32Array; hold: Float32Array }

function scatter({ pos, vel }: Sand, kind: PlateKind, drop: number) {
  for (let i = 0; i < COUNT; i++) {
    let x = 0
    let y = 0
    do {
      x = Math.random() * 2 - 1
      y = Math.random() * 2 - 1
    } while (kind === 'round' && x * x + y * y > 0.97)
    pos[i * 3] = x * 0.985
    pos[i * 3 + 1] = drop * (0.15 + Math.random())
    pos[i * 3 + 2] = y * 0.985
    vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0
  }
}

/** one step; returns the share of grains that were kicked */
function stepSand({ pos, vel, hold }: Sand, ctl: Ctl, dt: number) {
  const { field, finger, kind } = ctl
  const round = kind === 'round'
  const G = 5.2
  let kicked = 0
  const fdx = finger.x - finger.px
  const fdy = finger.y - finger.py
  for (let i = 0, k = 0; i < COUNT; i++, k += 3) {
    let x = pos[k]
    let h = pos[k + 1]
    let y = pos[k + 2]
    if (h > 0) {
      // airborne
      vel[k + 1] -= G * dt
      x += vel[k] * dt
      y += vel[k + 2] * dt
      h += vel[k + 1] * dt
      if (h <= 0) h = 0
    } else {
      const gi = ((x + 1) * 0.5 * LAST + 0.5) | 0
      const gj = ((y + 1) * 0.5 * LAST + 0.5) | 0
      const c = gj * GRID + gi
      const v = field[c]
      const amp = v < 0 ? -v : v
      if (amp > hold[i] && Math.random() < dt * (12 + 60 * amp)) {
        // downhill on |field|: towards the nearest nodal line, plus a random scatter that grows with the kick
        const s = v < 0 ? -1 : 1
        const gx = gi > 0 && gi < LAST ? (field[c + 1] - field[c - 1]) * s : 0
        const gy = gj > 0 && gj < LAST ? (field[c + GRID] - field[c - GRID]) * s : 0
        const j = 0.12 + amp * 0.75
        vel[k] = (Math.random() - 0.5) * j - gx * 1.5
        vel[k + 2] = (Math.random() - 0.5) * j - gy * 1.5
        vel[k + 1] = 0.18 + amp * (0.45 + Math.random() * 0.55)
        h = 1e-4
        kicked++
      }
    }
    if (finger.on) {
      const dx = x - finger.x
      const dy = y - finger.y
      const d2 = dx * dx + dy * dy
      if (d2 < 0.03) {
        const d = Math.sqrt(d2) + 1e-4
        const push = (0.175 - d) * 0.5
        x += (dx / d) * push + fdx * 0.35
        y += (dy / d) * push + fdy * 0.35
        if (h <= 0) {
          h = 1e-4
          vel[k + 1] = Math.random() * 0.35
          vel[k] = (dx / d) * 0.12
          vel[k + 2] = (dy / d) * 0.12
        }
      }
    }
    // the rim: bounce back in
    if (round) {
      const r = Math.sqrt(x * x + y * y)
      if (r > 0.985) {
        x *= 0.982 / r
        y *= 0.982 / r
        vel[k] *= -0.4
        vel[k + 2] *= -0.4
      }
    } else {
      if (x > 0.985 || x < -0.985) {
        x = x > 0 ? 0.982 : -0.982
        vel[k] *= -0.4
      }
      if (y > 0.985 || y < -0.985) {
        y = y > 0 ? 0.982 : -0.982
        vel[k + 2] *= -0.4
      }
    }
    pos[k] = x
    pos[k + 1] = h
    pos[k + 2] = y
  }
  finger.px = finger.x
  finger.py = finger.y
  return kicked / COUNT
}

/* ------------------------------------------------------------------ scene */

function Rig({ ctl }: { ctl: Ctl }) {
  useFrame(({ camera, size, clock }) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const k = ctl.tilt.get()
    const aspect = size.width / size.height
    const el = THREE.MathUtils.lerp(0.56, 1.5, k)
    const az = THREE.MathUtils.lerp(0.62 + (POSTER ? 0 : Math.sin(clock.elapsedTime * 0.12) * 0.12), 0, k)
    const dist = THREE.MathUtils.lerp(11.4, 10.4, k) * Math.max(1, (mobile ? 0.98 : 1.3) / aspect)
    cam.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist)
    cam.lookAt(0, -0.25 * (1 - k), 0)
    const ox = mobile || POSTER ? 0 : 0.13
    const oy = POSTER ? 0 : mobile ? 0.13 : 0.075
    cam.setViewOffset(size.width, size.height, -ox * size.width, oy * size.height, size.width, size.height)
  }, -1)
  return null
}

function Plate({ ctl }: { ctl: Ctl }) {
  const gl = useThree((s) => s.gl)
  const group = useRef<THREE.Group>(null)
  const plate = useRef<THREE.Mesh>(null)
  const screw = useRef<THREE.Group>(null)
  useScreenWarmup()

  const R = useMemo(() => {
    const half = new Uint16Array(GRID * GRID)
    const tex = new THREE.DataTexture(half, GRID, GRID, THREE.RedFormat, THREE.HalfFloatType)
    tex.minFilter = tex.magFilter = THREE.LinearFilter
    const shared = { tField: { value: tex }, uDisp: { value: 0 }, uPhase: { value: 0 } }
    const sand: Sand = { pos: new Float32Array(COUNT * 3), vel: new Float32Array(COUNT * 3), hold: Float32Array.from({ length: COUNT }, () => 0.012 + Math.random() ** 2.2 * 0.2) }
    const geo = new THREE.BufferGeometry()
    const attr = new THREE.BufferAttribute(sand.pos, 3)
    attr.setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('position', attr)
    geo.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: COUNT }, () => Math.random()), 1))
    return {
      half,
      tex,
      sand,
      geo,
      attr,
      plates: { square: plateGeometry('square'), round: plateGeometry('round') },
      plateMat: new THREE.ShaderMaterial({
        vertexShader: PLATE_VERT,
        fragmentShader: PLATE_FRAG,
        side: THREE.DoubleSide,
        uniforms: { ...shared, uTint: { value: 0 }, uRound: { value: 0 } },
      }),
      sandMat: new THREE.ShaderMaterial({
        vertexShader: SAND_VERT,
        fragmentShader: SAND_FRAG,
        uniforms: { ...shared, uScale: { value: 1 }, uSize: { value: 0.0175 } },
      }),
      lastF: -1,
      lastKind: '' as PlateKind | '',
      t: 0,
    }
  }, [])
  useEffect(
    () => () => {
      R.tex.dispose()
      R.geo.dispose()
      R.plates.square.dispose()
      R.plates.round.dispose()
      R.plateMat.dispose()
      R.sandMat.dispose()
    },
    [R],
  )

  useFrame(({ camera, size }, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const f = ctl.freq.get()
    if (f !== R.lastF || ctl.kind !== R.lastKind) {
      const fresh = ctl.kind !== R.lastKind
      ctl.strength = sampleField(ctl.kind, f, ctl.field)
      for (let i = 0; i < R.half.length; i++) R.half[i] = THREE.DataUtils.toHalfFloat(ctl.field[i])
      R.tex.needsUpdate = true
      R.lastF = f
      R.lastKind = ctl.kind
      if (fresh) {
        plate.current!.geometry = R.plates[ctl.kind]
        R.plateMat.uniforms.uRound.value = ctl.kind === 'round' ? 1 : 0
        scatter(R.sand, ctl.kind, POSTER ? 0 : 0.5)
        // posters open on a finished figure
        if (POSTER) for (let i = 0; i < 260; i++) stepSand(R.sand, ctl, 1 / 40)
      }
    }
    if (ctl.scatter) {
      ctl.scatter = false
      scatter(R.sand, ctl.kind, 0.7)
    }
    const slow = ctl.slow.get()
    // slow motion slows the sand too, but it still has to find its lines
    const kicked = stepSand(R.sand, ctl, dt * (1 - slow * 0.45))
    ctl.hush += (Math.min(1, kicked * 6) - ctl.hush) * (1 - Math.exp(-dt * 6))
    R.attr.needsUpdate = true

    R.t += dt
    const U = R.plateMat.uniforms
    U.uDisp.value = 0.005 + slow * 0.085
    // at real speed the motion is a blur: jump between random phases instead of aliasing a fast sine
    U.uPhase.value = slow > 0.02 ? Math.sin(R.t * 3.4) : Math.random() * 2 - 1
    U.uTint.value = 0.012 + slow * 0.15
    const cam = camera as THREE.PerspectiveCamera
    R.sandMat.uniforms.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)))
    const g = Math.max(0.001, ctl.grow.get())
    group.current!.scale.setScalar(HALF * g)
    const mid = ctl.field[(GRID * GRID) >> 1]
    screw.current!.position.y = mid * U.uDisp.value * U.uPhase.value * HALF

    const a = ctl.audio
    if (a) {
      const now = a.ctx.currentTime
      a.osc.frequency.setTargetAtTime(f, now, 0.02)
      a.tone.gain.setTargetAtTime(ctl.sound ? 0.012 + 0.03 * ctl.strength : 0, now, 0.05)
      a.hiss.gain.setTargetAtTime(ctl.sound ? ctl.hush * 0.05 : 0, now, 0.05)
    }
  })

  const move = (e: ThreeEvent<PointerEvent>) => {
    const f = ctl.finger
    const x = e.point.x / HALF
    const y = e.point.z / HALF
    if (!f.on) {
      f.px = x
      f.py = y
    }
    f.x = x
    f.y = y
    f.on = true
  }
  const off = () => (ctl.finger.on = false)

  return (
    <>
      <group ref={group}>
        <mesh ref={plate} geometry={R.plates.square} material={R.plateMat} frustumCulled={false} />
        <points geometry={R.geo} material={R.sandMat} frustumCulled={false} />
      </group>
      {/* invisible touch surface */}
      <mesh rotation-x={-Math.PI / 2} onPointerMove={move} onPointerDown={move} onPointerOut={off} onPointerUp={(e) => e.pointerType !== 'mouse' && off()}>
        <planeGeometry args={[HALF * 2, HALF * 2]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} transparent />
      </mesh>
      <group ref={screw}>
        <mesh position-y={0.03}>
          <cylinderGeometry args={[0.075, 0.085, 0.06, 6]} />
          <meshStandardMaterial color="#d9a55b" metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position-y={0.004}>
          <cylinderGeometry args={[0.13, 0.13, 0.014, 32]} />
          <meshStandardMaterial color="#8d95a6" metalness={0.5} roughness={0.4} />
        </mesh>
      </group>
      <Shaker />
    </>
  )
}

/** the driver under the plate */
function Shaker() {
  const body = useMemo(
    () =>
      new THREE.LatheGeometry(
        (
          [
            [0, 0.62],
            [0.2, 0.62],
            [0.24, 0.56],
            [0.52, 0.5],
            [0.6, 0.42],
            [0.6, 0.1],
            [0.68, 0.04],
            [0.72, 0],
          ] as const
        ).map(([x, y]) => new THREE.Vector2(x, y)),
        64,
      ),
    [],
  )
  return (
    <group position-y={-1.5}>
      <mesh geometry={body}>
        <meshStandardMaterial color="#2a303d" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position-y={0.3}>
        <cylinderGeometry args={[0.606, 0.606, 0.05, 64]} />
        <meshStandardMaterial color="#f0b35a" emissive="#d98a2c" emissiveIntensity={0.6} roughness={0.5} />
      </mesh>
      <mesh position-y={1.02}>
        <cylinderGeometry args={[0.05, 0.05, 0.86, 20]} />
        <meshStandardMaterial color="#aab2c2" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[7, 64]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
          fragmentShader={`varying vec2 vUv; void main(){
            float r = length(vUv - 0.5) * 2.0;
            float glow = exp(-r * r * 11.0) * 0.12;
            float contact = 1.0 - exp(-pow(r * 8.2, 2.0));
            gl_FragColor = vec4(vec3(0.42, 0.46, 0.60) * glow * contact, 1.0 - smoothstep(0.5, 1.0, r));
            gl_FragColor.rgb += vec3(0.0040, 0.0047, 0.0074);
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ frequency slider */

const toPos = (f: number) => (Math.sqrt(f) - Math.sqrt(F_MIN)) / (Math.sqrt(F_MAX) - Math.sqrt(F_MIN))
const toFreq = (p: number) => (Math.sqrt(F_MIN) + p * (Math.sqrt(F_MAX) - Math.sqrt(F_MIN))) ** 2
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function Tuner({ ctl, kind, mode, onUser, onPick }: { ctl: Ctl; kind: PlateKind; mode: number; onUser: () => void; onPick: (i: number) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const read = useRef<HTMLElement>(null)
  const left = useTransform(ctl.freq, (f) => `${toPos(f) * 100}%`)
  useEffect(() => {
    const set = (f: number) => read.current && (read.current.textContent = Math.round(f).toLocaleString('en-US'))
    set(ctl.freq.get())
    return ctl.freq.on('change', set)
  }, [ctl])
  // the plate's response curve: one peak per resonance
  const curve = useMemo(() => {
    const N = 240
    let d = 'M0 40'
    for (let i = 0; i <= N; i++) {
      const f = toFreq(i / N)
      let r = 0
      for (const m of MODES[kind]) {
        const q = (f - m.f) / (26 + m.f * 0.012)
        r = Math.max(r, 1 / (1 + q * q))
      }
      d += ` L${((i / N) * 600).toFixed(1)} ${(40 - r * 32).toFixed(1)}`
    }
    return `${d} L600 40 Z`
  }, [kind])

  const drag = useRef(false)
  const at = (x: number) => {
    const r = track.current!.getBoundingClientRect()
    ctl.freq.stop()
    ctl.freq.set(toFreq(clamp01((x - r.left) / r.width)))
  }
  return (
    <div className="chl-tuner">
      <div className="chl-read">
        <b ref={read} />
        <span>Hz</span>
      </div>
      <div
        ref={track}
        className="chl-track"
        role="slider"
        aria-label="频率"
        aria-valuemin={F_MIN}
        aria-valuemax={F_MAX}
        aria-valuenow={Math.round(MODES[kind][mode].f)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.altKey) return
          const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (d) onPick((mode + d + MODES[kind].length) % MODES[kind].length)
        }}
        onPointerDown={(e) => {
          onUser()
          drag.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          at(e.clientX)
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          onUser()
          at(e.clientX)
        }}
        onPointerUp={() => (drag.current = false)}
        onPointerCancel={() => (drag.current = false)}
      >
        <svg viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden>
          <path d={curve} />
        </svg>
        {MODES[kind].map((m, i) => (
          <i key={i} className={i === mode ? 'on' : ''} style={{ left: `${toPos(m.f) * 100}%` }} />
        ))}
        <motion.div className="chl-head" style={{ left }} />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ page */

const PLATES: { value: PlateKind; label: string }[] = [
  { value: 'square', label: '方板' },
  { value: 'round', label: '圆板' },
]

function startAudio() {
  const ctx = new AudioContext()
  const osc = ctx.createOscillator()
  const tone = ctx.createGain()
  tone.gain.value = 0
  osc.connect(tone).connect(ctx.destination)
  osc.start()
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buf
  noise.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'highpass'
  band.frequency.value = 5200
  const hiss = ctx.createGain()
  hiss.gain.value = 0
  noise.connect(band).connect(hiss).connect(ctx.destination)
  noise.start()
  return { ctx, osc, tone, hiss }
}

export default function ChladniPlate() {
  const START = POSTER ? 7 : 2
  const ctl = useMemo<Ctl>(
    () => ({
      kind: 'square',
      freq: motionValue(MODES.square[START].f),
      slow: motionValue(0),
      tilt: motionValue(POSTER ? 0.3 : 0),
      grow: motionValue(1),
      field: new Float32Array(GRID * GRID),
      strength: 1,
      finger: { on: false, x: 9, y: 9, px: 9, py: 9 },
      scatter: false,
      hush: 0,
      audio: null,
      sound: false,
    }),
    [START],
  )
  const [kind, setKind] = useState<PlateKind>('square')
  const [mode, setMode] = useState(START)
  const [slow, setSlow] = useState(false)
  const [top, setTop] = useState(false)
  const [sound, setSound] = useState(false)
  const lastUser = useRef(-1e9)
  const sweep = useRef<AnimationPlaybackControls | null>(null)
  const user = () => {
    lastUser.current = performance.now()
    sweep.current?.stop()
  }

  const [off, setOff] = useState(false)
  useEffect(
    () =>
      ctl.freq.on('change', (f) => {
        const i = nearestMode(ctl.kind, f)
        const c = MODES[ctl.kind][i].f
        setMode(i)
        setOff(Math.abs(f - c) > 26 + c * 0.012)
      }),
    [ctl],
  )

  const tuneTo = (i: number) => {
    sweep.current?.stop()
    sweep.current = animate(ctl.freq, MODES[ctl.kind][i].f, { duration: 1.3, ease: [0.65, 0, 0.35, 1] })
  }
  const pickPlate = (k: PlateKind) => {
    if (k === ctl.kind) return
    user()
    setKind(k)
    animate(ctl.grow, 0, { duration: 0.22, ease: [0.5, 0, 0.9, 0.5] }).then(() => {
      ctl.kind = k
      const i = 3
      ctl.freq.set(MODES[k][i].f)
      setMode(i)
      animate(ctl.grow, 1, { type: 'spring', stiffness: 190, damping: 19 })
    })
  }

  useEffect(() => void animate(ctl.slow, slow ? 1 : 0, { duration: 0.7, ease: [0.4, 0, 0.2, 1] }), [ctl, slow])
  useEffect(() => {
    if (!POSTER) animate(ctl.tilt, top ? 1 : 0, { type: 'spring', stiffness: 55, damping: 16 })
  }, [ctl, top])

  // unattended: walk up through the resonances
  useEffect(() => {
    if (POSTER) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      if (now - lastUser.current < 14000 || now - last < 6500 || document.hidden) return
      last = now
      const n = MODES[ctl.kind].length
      tuneTo((nearestMode(ctl.kind, ctl.freq.get()) + 1) % n)
    }, 400)
    return () => {
      clearInterval(id)
      sweep.current?.stop()
      void ctl.audio?.ctx.close()
      ctl.audio = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctl])

  const toggleSound = () => {
    const on = !sound
    if (on) {
      ctl.audio ??= startAudio()
      void ctl.audio.ctx.resume()
    }
    ctl.sound = on
    setSound(on)
  }

  const m = MODES[kind][mode]
  return (
    <div className="stage chl" style={{ background: BG }}>
      <style>{css}</style>
      <Canvas dpr={[1, 2]} camera={{ fov: 30, near: 0.5, far: 60 }} gl={{ antialias: true, alpha: false }} onCreated={({ scene }) => void (scene.background = new THREE.Color(BG))}>
        <Rig ctl={ctl} />
        <hemisphereLight args={['#9fb0d8', '#1a1410', 0.9]} />
        <directionalLight position={[-4, 6, -3]} intensity={1.5} color="#cfdcff" />
        <directionalLight position={[5, 3, 4]} intensity={1.3} color="#ffcf9a" />
        <Plate ctl={ctl} />
      </Canvas>

      <div className="overlay">
        <BigLabel
          id={`${kind}${mode}`}
          meta={`${kind === 'square' ? '方板' : '圆板'} · 第 ${String(mode + 1).padStart(2, '0')} / ${MODES[kind].length} 个共振峰`}
          title={`${Math.round(m.f).toLocaleString('en-US')} Hz`}
          sub={off ? '偏离共振，花纹会散；往峰上调' : '沙子从振动处跳开，聚到不动的节线上'}
        />
        <Tuner ctl={ctl} kind={kind} mode={mode} onUser={user} onPick={(i) => (user(), tuneTo(i))} />
        <div className="dock">
          <Seg items={PLATES} value={kind} onChange={pickPlate} />
          <span className="dock-sep" />
          <button className="seg" aria-pressed={slow} onClick={() => setSlow((v) => !v)}>
            {slow && <motion.span layoutId="chl-slow" className="seg-bg" />}
            <span>慢动作</span>
          </button>
          <button className="seg" aria-pressed={top} onClick={() => setTop((v) => !v)}>
            {top && <motion.span layoutId="chl-top" className="seg-bg" />}
            <span>俯视</span>
          </button>
          <button className="seg" aria-pressed={sound} onClick={toggleSound}>
            {sound && <motion.span layoutId="chl-sound" className="seg-bg" />}
            <span>声音</span>
          </button>
          <span className="dock-sep" />
          <button className="seg" onClick={() => (ctl.scatter = true)}>
            <span>重新撒沙</span>
          </button>
        </div>
        <p className="hint">划过金属板拨开沙子</p>
      </div>
    </div>
  )
}

const css = `
.chl canvas { display: block; touch-action: none; }
.chl .big-label { bottom: 168px; }
.chl .big-label h1 { font-variant-numeric: tabular-nums; }
.chl-tuner {
  position: absolute; left: 50%; bottom: 80px; transform: translateX(-50%);
  width: min(720px, calc(100% - 32px)); display: flex; align-items: center; gap: 18px;
  padding: 8px 20px 8px 18px; border-radius: 18px; background: var(--glass);
  box-shadow: inset 0 0 0 1px var(--glass-line);
  backdrop-filter: blur(16px) saturate(1.3); -webkit-backdrop-filter: blur(16px) saturate(1.3);
}
.chl-read { flex: none; width: 82px; display: flex; align-items: baseline; justify-content: flex-end; gap: 5px; }
.chl-read b { font: 600 20px/1 var(--display); font-variant-numeric: tabular-nums; color: #f3dcae; }
.chl-read span { font: 500 11px/1 var(--mono); color: var(--fg-2); }
.chl-track { position: relative; flex: 1; height: 44px; cursor: ew-resize; touch-action: none; outline: none; border-radius: 8px; }
.chl-track:focus-visible { box-shadow: 0 0 0 2px rgba(243, 220, 174, .5); }
.chl-track svg { position: absolute; inset: 0 0 6px; width: 100%; height: 38px; }
.chl-track path { fill: rgba(240, 214, 162, .2); stroke: rgba(240, 214, 162, .55); stroke-width: 1; vector-effect: non-scaling-stroke; }
.chl-track i { position: absolute; bottom: 0; width: 3px; height: 3px; margin-left: -1.5px; border-radius: 50%; background: rgba(255,255,255,.35); transition: background .2s, transform .2s; }
.chl-track i.on { background: #f3dcae; transform: scale(1.8); }
.chl-head { position: absolute; top: 0; bottom: 6px; width: 2px; margin-left: -1px; border-radius: 1px; background: #fff; box-shadow: 0 0 12px rgba(255, 220, 160, .9); pointer-events: none; }
@media (max-width: 760px) {
  .chl .big-label { bottom: 156px; }
  .chl .big-label h1 { font-size: 38px; }
  .chl-tuner { gap: 12px; padding: 6px 14px 6px 12px; bottom: 74px; }
  .chl-read { width: 66px; }
  .chl-read b { font-size: 17px; }
  .chl .dock .seg { padding: 0 9px; }
}
`
