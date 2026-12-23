import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { animate, useMotionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { usePortraitScale } from '../../lib/fit'
import { POSTER } from '../../lib/iso'

/*
 * 几何骨架 — a Platonic solid, its dual, and the dual's dual, nested the way they really fit: the corners of each one
 * sit exactly on the face centres of the one outside it. Particles stream along the edges; the faces are thin glass.
 */

const MAX_EDGES = 30

type Solid = { zh: string; en: string; faces: string; make: () => THREE.BufferGeometry; dual: number }
const SOLIDS: Solid[] = [
  { zh: '正四面体', en: 'Tetrahedron', faces: 'V4 · E6 · F4', make: () => new THREE.TetrahedronGeometry(1), dual: 0 },
  { zh: '立方体', en: 'Cube', faces: 'V8 · E12 · F6', make: () => new THREE.BoxGeometry(1, 1, 1), dual: 2 },
  { zh: '正八面体', en: 'Octahedron', faces: 'V6 · E12 · F8', make: () => new THREE.OctahedronGeometry(1), dual: 1 },
  { zh: '正十二面体', en: 'Dodecahedron', faces: 'V20 · E30 · F12', make: () => new THREE.DodecahedronGeometry(1), dual: 4 },
  { zh: '正二十面体', en: 'Icosahedron', faces: 'V12 · E30 · F20', make: () => new THREE.IcosahedronGeometry(1).rotateY(Math.PI / 2), dual: 3 }, // turned so that it is the dual of three's dodecahedron as it stands
]

/** distance to a face centre / distance to a corner */
const INNER = [1 / 3, 1 / Math.sqrt(3), 1 / Math.sqrt(3), 0.794654, 0.794654]
const R = 2.55

/** unique edges of a solid, normalised to unit circumradius */
function edgesOf(s: Solid) {
  const eg = new THREE.EdgesGeometry(s.make(), 1)
  const p = eg.attributes.position.array as Float32Array
  let max = 0
  for (let i = 0; i < p.length; i += 3) max = Math.max(max, Math.hypot(p[i], p[i + 1], p[i + 2]))
  const a: THREE.Vector3[] = []
  const b: THREE.Vector3[] = []
  for (let i = 0; i < p.length; i += 6) {
    a.push(new THREE.Vector3(p[i], p[i + 1], p[i + 2]).divideScalar(max))
    b.push(new THREE.Vector3(p[i + 3], p[i + 4], p[i + 5]).divideScalar(max))
  }
  while (a.length < MAX_EDGES) {
    a.push(new THREE.Vector3())
    b.push(new THREE.Vector3())
  }
  return { a, b, n: p.length / 6 }
}

const EDGES = SOLIDS.map(edgesOf)

const vert = /* glsl */ `
#define MAX_EDGES ${MAX_EDGES}
uniform vec3 uA0[MAX_EDGES];
uniform vec3 uA1[MAX_EDGES];
uniform vec3 uB0[MAX_EDGES];
uniform vec3 uB1[MAX_EDGES];
uniform float uNA;
uniform float uNB;
uniform float uProg;
uniform float uTime;
uniform float uSize;
uniform float uScale;
uniform vec3 uColA;
uniform vec3 uColB;
attribute vec4 aRand;
varying vec3 vColor;
varying float vAlpha;

vec3 onEdge(vec3 a, vec3 b, float t) { return mix(a, b, t); }

void main() {
  // most particles stream along an edge, a few sit on the vertices as glowing nodes
  bool node = aRand.z < 0.07;
  float t = node ? step(0.5, aRand.w) : fract(aRand.y + uTime * (0.05 + aRand.w * 0.09));
  int ia = int(floor(aRand.x * uNA));
  int ib = int(floor(aRand.x * uNB));
  vec3 pa = onEdge(uA0[ia], uA1[ia], t);
  vec3 pb = onEdge(uB0[ib], uB1[ib], t);
  float delay = aRand.x * 0.4;
  float k = clamp((uProg - delay) / 0.6, 0.0, 1.0);
  float e = k < 0.5 ? 4.0 * k * k * k : 1.0 - pow(-2.0 * k + 2.0, 3.0) / 2.0;
  vec3 p = mix(pa, pb, e);
  float flight = sin(e * 3.14159);
  p *= 1.0 + flight * 0.35 * (aRand.w - 0.3);
  p += (node ? 0.012 : 0.006) * vec3(sin(aRand.y * 90.0), cos(aRand.w * 70.0), sin(aRand.x * 50.0));
  p *= uScale;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (node ? 2.4 : 0.6 + aRand.w * 0.7) / -mv.z;
  vColor = mix(uColA, uColB, node ? 1.0 : t * 0.6 + flight * 0.4);
  vAlpha = (node ? 0.9 : 0.55) * mix(0.35, 1.0, smoothstep(-11.0, -6.0, mv.z));
}
`

const frag = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a = (a * a * a + 0.12 * a) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}
`

function Lattice({ solid, count, scale, flip = false, weight = 1, colors }: { solid: number; count: number; scale: number; flip?: boolean; weight?: number; colors: [string, string] }) {
  const dpr = useThree((s) => s.viewport.dpr)
  const prog = useMotionValue(1)
  const anim = useRef<AnimationPlaybackControls | null>(null)
  const current = useRef(solid)

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const r = new Float32Array(count * 4)
    for (let i = 0; i < r.length; i++) r[i] = Math.random() * 0.9999
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('aRand', new THREE.BufferAttribute(r, 4))
    return g
  }, [count])

  const mat = useMemo(() => {
    const e = EDGES[solid]
    return new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uA0: { value: e.a.map((v) => v.clone()) },
        uA1: { value: e.b.map((v) => v.clone()) },
        uB0: { value: e.a.map((v) => v.clone()) },
        uB1: { value: e.b.map((v) => v.clone()) },
        uNA: { value: e.n },
        uNB: { value: e.n },
        uProg: { value: 1 },
        uTime: { value: 0 },
        uSize: { value: 30 },
        uScale: { value: scale },
        uColA: { value: new THREE.Color(colors[0]) },
        uColB: { value: new THREE.Color(colors[1]) },
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (current.current === solid) return
    const u = mat.uniforms
    // the old target becomes the new source
    const from = EDGES[current.current]
    const to = EDGES[solid]
    ;(u.uA0.value as THREE.Vector3[]).forEach((v, i) => v.copy(from.a[i]))
    ;(u.uA1.value as THREE.Vector3[]).forEach((v, i) => v.copy(from.b[i]))
    ;(u.uB0.value as THREE.Vector3[]).forEach((v, i) => v.copy(to.a[i]))
    ;(u.uB1.value as THREE.Vector3[]).forEach((v, i) => v.copy(to.b[i]))
    u.uNA.value = from.n
    u.uNB.value = to.n
    current.current = solid
    anim.current?.stop()
    prog.set(0)
    anim.current = animate(prog, 1, { duration: 2.2, ease: 'linear' })
  }, [solid, mat, prog])

  useFrame((s, dt) => {
    const u = mat.uniforms
    u.uTime.value = s.clock.elapsedTime
    u.uProg.value = prog.get()
    u.uSize.value = 62 * weight * dpr * (s.size.height / 900)
    // sizes follow the solid: how deep the dual sits depends on who is outside
    u.uScale.value += (scale - u.uScale.value) * (1 - Math.exp(-Math.min(dt, 0.05) * 3))
  })

  return <points geometry={geo} material={mat} frustumCulled={false} scale={flip ? -1 : 1} />
}

/** thin glass faces: brighter at grazing angles, with a soft line of light along each edge */
function Faces({ solid, scale, flip = false, color }: { solid: number; scale: number; flip?: boolean; color: string }) {
  const mesh = useRef<THREE.Mesh>(null)
  const S = useMemo(() => {
    const geos = SOLIDS.map((s) => {
      const g = s.make().toNonIndexed()
      const p = g.attributes.position
      let max = 0
      for (let i = 0; i < p.count; i++) max = Math.max(max, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)))
      g.scale(1 / max, 1 / max, 1 / max)
      g.computeVertexNormals()
      return g
    })
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: new THREE.Color(color) }, uOn: { value: 1 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uC; uniform float uOn; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
          float sheen = pow(max(0.0, sin(dot(vP, vec3(1.7, 2.3, 1.1)) * 1.6 + f * 3.0)), 8.0);
          gl_FragColor = vec4(uC * (0.025 + 0.20 * pow(f, 2.2) + 0.05 * sheen) * uOn, 1.0);
        }`,
    })
    return { geos, mat, shown: solid, on: 1, s: scale }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => (S.geos.forEach((g) => g.dispose()), S.mat.dispose()), [S])
  useFrame((_, raw) => {
    // glass melts away while the edges fly over, then sets again on the new solid
    const dt = Math.min(raw, 0.05)
    S.on += (S.shown === solid ? 1 : -1) * dt * (S.shown === solid ? 0.7 : 4)
    if (S.on <= 0 && S.shown !== solid) {
      S.shown = solid
      S.on = -0.9
      mesh.current!.geometry = S.geos[solid]
    }
    S.on = Math.min(1, S.on)
    S.s += (scale - S.s) * (1 - Math.exp(-dt * 3))
    S.mat.uniforms.uOn.value = Math.max(0, S.on)
    mesh.current!.scale.setScalar(S.s * (flip ? -1 : 1))
  })
  return <mesh ref={mesh} geometry={S.geos[solid]} material={S.mat} frustumCulled={false} />
}

function Tilt({ yaw, pitch, children }: { yaw: MotionValue<number>; pitch: MotionValue<number>; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const scale = usePortraitScale()
  const t = useRef(0)
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 0.05)
    g.current!.rotation.set(0.32 + pitch.get() + Math.sin(t.current * 0.21) * 0.16, 0.5 + yaw.get() + t.current * 0.17, 0)
  })
  return (
    <group ref={g} scale={scale}>
      {children}
    </group>
  )
}

export default function PlatonicLattice() {
  const [idx, setIdx] = useState(POSTER ? 3 : 0)
  const [auto, setAuto] = useState(true)
  const mobile = typeof window !== 'undefined' && window.innerWidth < 760
  const yaw = useMotionValue(0)
  const pitch = useMotionValue(0)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls[]>([])

  useEffect(() => {
    if (!auto || POSTER) return
    const id = setInterval(() => setIdx((i) => (i + 1) % SOLIDS.length), 4800)
    return () => clearInterval(id)
  }, [auto])

  const s = SOLIDS[idx]
  const k = INNER[idx]
  return (
    <div
      className="stage"
      style={{ background: '#0d080e', cursor: 'grab', touchAction: 'none' }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        glide.current.forEach((a) => a.stop())
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        yaw.set(yaw.get() + (e.clientX - d.x) * 0.007)
        pitch.set(THREE.MathUtils.clamp(pitch.get() + (e.clientY - d.y) * 0.006, -1.5, 1.1))
        d.x = e.clientX
        d.y = e.clientY
      }}
      onPointerUp={(e) => {
        if (drag.current?.id !== e.pointerId) return
        drag.current = null
        glide.current = [
          animate(yaw, yaw.get(), { type: 'inertia', velocity: yaw.getVelocity(), power: 0.5, timeConstant: 700 }),
          animate(pitch, 0, { type: 'spring', stiffness: 14, damping: 7, velocity: pitch.getVelocity() }),
        ]
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 8.5], fov: 42 }} gl={{ antialias: true, alpha: false }} onCreated={({ scene }) => void (scene.background = new THREE.Color('#0d080e'))}>
        <Tilt yaw={yaw} pitch={pitch}>
          <Faces solid={idx} scale={R} color="#ff7a4f" />
          <Faces solid={s.dual} scale={R * k} flip={idx === 0} color="#7a6bff" />
          <Lattice solid={idx} count={mobile ? 22000 : 46000} scale={R} colors={['#ff6a3d', '#ffe2b8']} />
          <Lattice solid={s.dual} count={mobile ? 10000 : 20000} scale={R * k} flip={idx === 0} weight={0.8} colors={['#6a5bff', '#d8d2ff']} />
          <Lattice solid={idx} count={mobile ? 5000 : 9000} scale={R * k * k} weight={0.62} colors={['#ff4f8b', '#ffd3e2']} />
        </Tilt>
      </Canvas>
      <div className="overlay">
        <BigLabel
          id={String(idx)}
          meta={`${String(idx + 1).padStart(2, '0')} / 05 · 角点落在外层的面心上`}
          title={s.zh}
          sub={`${s.en} ↔ ${SOLIDS[s.dual].en}`}
          aside={s.faces}
        />
        <div className="dock">
          <Seg
            items={SOLIDS.map((x, i) => ({ value: i, label: x.zh }))}
            value={idx}
            onChange={(v) => {
              setIdx(v)
              setAuto(false)
            }}
          />
          <span className="dock-sep" />
          <button className="seg" aria-pressed={auto} onClick={() => setAuto((a) => !a)}>
            <span>{auto ? '暂停' : '播放'}</span>
          </button>
        </div>
        <p className="hint">拖动旋转</p>
      </div>
    </div>
  )
}
