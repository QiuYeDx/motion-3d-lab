import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { usePortraitScale } from '../../lib/fit'
import { POSTER } from '../../lib/iso'

/*
 * 奇异吸引子 — one very long trajectory per system, drawn as a single thread. Its shape is static; what moves is light:
 * the shader runs evenly spaced comets along the thread, so tens of thousands of steps cost the CPU nothing per frame.
 * Switching systems morphs one thread into the other. 蝴蝶效应 integrates two live points that start 1/10000 apart.
 */

type Vec = [number, number, number]
type Attractor = {
  zh: string
  en: string
  eq: string
  dt: number
  f: (x: number, y: number, z: number, out: Vec) => void
  /** attractor space → world */
  map: (x: number, y: number, z: number, out: Vec) => void
  seed: Vec
  cool: string
  hot: string
}

const ATTRACTORS: Attractor[] = [
  {
    zh: '洛伦兹',
    en: 'Lorenz',
    eq: 'σ=10  ρ=28  β=8/3',
    dt: 0.0048,
    f: (x, y, z, o) => {
      o[0] = 10 * (y - x)
      o[1] = x * (28 - z) - y
      o[2] = x * y - (8 / 3) * z
    },
    map: (x, y, z, o) => {
      o[0] = x * 0.11
      o[1] = (z - 25) * 0.1
      o[2] = y * 0.1
    },
    seed: [0.1, 0, 0],
    cool: '#ff8a3c',
    hot: '#ff3f7f',
  },
  {
    zh: '相泽',
    en: 'Aizawa',
    eq: 'a=.95 b=.7 c=.6 d=3.5',
    dt: 0.011,
    f: (x, y, z, o) => {
      o[0] = (z - 0.7) * x - 3.5 * y
      o[1] = 3.5 * x + (z - 0.7) * y
      o[2] = 0.6 + 0.95 * z - (z * z * z) / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x * x * x
    },
    map: (x, y, z, o) => {
      o[0] = x * 1.6
      o[1] = (z - 0.6) * 1.6
      o[2] = y * 1.6
    },
    seed: [0.1, 0, 0],
    cool: '#2f8cff',
    hot: '#c98bff',
  },
  {
    zh: '托马斯',
    en: 'Thomas',
    eq: "x' = sin y − bx,  b=0.208",
    dt: 0.055,
    f: (x, y, z, o) => {
      const b = 0.208186
      o[0] = Math.sin(y) - b * x
      o[1] = Math.sin(z) - b * y
      o[2] = Math.sin(x) - b * z
    },
    map: (x, y, z, o) => {
      o[0] = x * 0.56
      o[1] = y * 0.56
      o[2] = z * 0.56
    },
    seed: [0.1, 0.3, 0.2],
    cool: '#1fc98f',
    hot: '#e8f06a',
  },
  {
    zh: '哈尔沃森',
    en: 'Halvorsen',
    eq: 'a = 1.89',
    dt: 0.0045,
    f: (x, y, z, o) => {
      const a = 1.89
      o[0] = -a * x - 4 * y - 4 * z - y * y
      o[1] = -a * y - 4 * z - 4 * x - z * z
      o[2] = -a * z - 4 * x - 4 * y - x * x
    },
    map: (x, y, z, o) => {
      o[0] = (x + 2.5) * 0.3
      o[1] = (y + 2.5) * 0.3
      o[2] = (z + 2.5) * 0.3
    },
    seed: [-1.48, -1.51, 2.04],
    cool: '#ff5a3c',
    hot: '#ffd08a',
  },
  {
    zh: '若斯勒',
    en: 'Rössler',
    eq: 'a=.2  b=.2  c=5.7',
    dt: 0.022,
    f: (x, y, z, o) => {
      o[0] = -y - z
      o[1] = x + 0.2 * y
      o[2] = 0.2 + z * (x - 5.7)
    },
    map: (x, y, z, o) => {
      o[0] = x * 0.24
      o[1] = (z - 6) * 0.14
      o[2] = y * 0.24
    },
    seed: [1, 1, 0],
    cool: '#5b6bff',
    hot: '#ff6fd0',
  },
  {
    zh: '达德拉斯',
    en: 'Dadras',
    eq: 'a=3 b=2.7 c=1.7 d=2 e=9',
    dt: 0.0065,
    f: (x, y, z, o) => {
      o[0] = y - 3 * x + 2.7 * y * z
      o[1] = 1.7 * y - x * z + z
      o[2] = 2 * x * y - 9 * z
    },
    map: (x, y, z, o) => {
      o[0] = x * 0.19
      o[1] = z * 0.19
      o[2] = y * 0.19
    },
    seed: [1.1, 2.1, -2],
    cool: '#13b9d6',
    hot: '#ff9a5a',
  },
]

const MOBILE = typeof window !== 'undefined' && window.innerWidth < 760
const N = MOBILE ? 60000 : 130000
const PERIOD = 420 // samples between two comets

const _d: Vec = [0, 0, 0]
const _m: Vec = [0, 0, 0]
function rk2(a: Attractor, s: Vec, h: number) {
  a.f(s[0], s[1], s[2], _d)
  a.f(s[0] + _d[0] * h * 0.5, s[1] + _d[1] * h * 0.5, s[2] + _d[2] * h * 0.5, _m)
  s[0] += _m[0] * h
  s[1] += _m[1] * h
  s[2] += _m[2] * h
  return Math.hypot(_m[0], _m[1], _m[2])
}

/** xyz + relative speed for every sample of the thread */
const cache = new Map<Attractor, Float32Array>()
function thread(a: Attractor) {
  const hit = cache.get(a)
  if (hit) return hit
  const out = new Float32Array(N * 4)
  const s: Vec = [...a.seed]
  const o: Vec = [0, 0, 0]
  for (let i = 0; i < 4000; i++) rk2(a, s, a.dt)
  let vmax = 1e-6
  for (let i = 0; i < N; i++) {
    rk2(a, s, a.dt * 0.5)
    const v = rk2(a, s, a.dt * 0.5)
    a.map(s[0], s[1], s[2], o)
    out[i * 4] = o[0]
    out[i * 4 + 1] = o[1]
    out[i * 4 + 2] = o[2]
    out[i * 4 + 3] = v
    vmax = Math.max(vmax, v)
  }
  for (let i = 0; i < N; i++) out[i * 4 + 3] = Math.min(1, (out[i * 4 + 3] / vmax) * 1.5)
  cache.set(a, out)
  return out
}

const COMMON = /* glsl */ `
uniform float uTime;
uniform float uMorph;
uniform float uDim;
uniform vec3 uCool;
uniform vec3 uHot;
attribute vec4 aFrom;
attribute vec4 aTo;
attribute float aI;
varying vec3 vCol;
vec4 at() {
  // the thread is re-strung from one end to the other
  float k = clamp((uMorph - aI * 0.55) / 0.45, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec4 p = mix(aFrom, aTo, k);
  p.xyz += sin(k * 3.14159) * 0.5 * sin(aI * vec3(911.0, 733.0, 577.0) + uTime);
  return p;
}
float comet() { return fract(aI * ${(N / PERIOD).toFixed(3)} - uTime * 0.42); }
`
const LINE_VERT = /* glsl */ `
${COMMON}
void main() {
  vec4 p = at();
  vec4 mv = modelViewMatrix * vec4(p.xyz, 1.0);
  gl_Position = projectionMatrix * mv;
  float f = comet();
  float depth = smoothstep(-10.5, -5.0, mv.z);
  vec3 c = mix(uCool, uHot, pow(p.w, 1.3));
  vCol = c * (0.055 + 0.62 * pow(f, 9.0)) * mix(0.25, 1.25, depth) * uDim;
}`
const LINE_FRAG = 'varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.0); }'
const HEAD_VERT = /* glsl */ `
${COMMON}
uniform float uSize;
void main() {
  vec4 p = at();
  vec4 mv = modelViewMatrix * vec4(p.xyz, 1.0);
  gl_Position = projectionMatrix * mv;
  float f = comet();
  // of all samples only the few at the tip of a comet are drawn
  float on = step(0.955, f);
  gl_PointSize = on * uSize * (0.35 + 0.65 * smoothstep(0.955, 1.0, f)) / -mv.z;
  if (on < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vCol = mix(mix(uCool, uHot, p.w), vec3(1.0), 0.45) * smoothstep(-10.5, -5.0, mv.z) * uDim;
}`
const HEAD_FRAG = /* glsl */ `
varying vec3 vCol;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = exp(-d * d * 5.0) * (1.0 - smoothstep(0.8, 1.0, d));
  gl_FragColor = vec4(vCol * a * 0.42, 1.0);
}`

function Thread({ idx, dim }: { idx: number; dim: boolean }) {
  const dpr = useThree((s) => s.viewport.dpr)
  const fit = usePortraitScale(0.95)
  const S = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const first = thread(ATTRACTORS[idx])
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    geo.setAttribute('aFrom', new THREE.BufferAttribute(first.slice(), 4))
    geo.setAttribute('aTo', new THREE.BufferAttribute(first.slice(), 4))
    geo.setAttribute('aI', new THREE.BufferAttribute(Float32Array.from({ length: N }, (_, i) => i / N), 1))
    const uniforms = {
      uTime: { value: 0 },
      uMorph: { value: 1 },
      uDim: { value: 1 },
      uSize: { value: 60 },
      uCool: { value: new THREE.Color(ATTRACTORS[idx].cool) },
      uHot: { value: new THREE.Color(ATTRACTORS[idx].hot) },
    }
    const mk = (vertexShader: string, fragmentShader: string) =>
      new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })
    const line = new THREE.Line(geo, mk(LINE_VERT, LINE_FRAG))
    const heads = new THREE.Points(geo, mk(HEAD_VERT, HEAD_FRAG))
    line.frustumCulled = heads.frustumCulled = false
    return { geo, uniforms, line, heads, cool: new THREE.Color(ATTRACTORS[idx].cool), hot: new THREE.Color(ATTRACTORS[idx].hot), cur: idx }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(
    () => () => {
      S.geo.dispose()
      ;(S.line.material as THREE.Material).dispose()
      ;(S.heads.material as THREE.Material).dispose()
    },
    [S],
  )

  useEffect(() => {
    if (S.cur === idx) return
    S.cur = idx
    const from = S.geo.attributes.aFrom as THREE.BufferAttribute
    const to = S.geo.attributes.aTo as THREE.BufferAttribute
    const f = from.array as Float32Array
    const t = to.array as Float32Array
    // start from wherever each point is now, also half-way through a change
    const m = S.uniforms.uMorph.value
    for (let i = 0; i < N; i++) {
      let k = Math.min(1, Math.max(0, (m - (i / N) * 0.55) / 0.45))
      k = k * k * (3 - 2 * k)
      for (let c = i * 4; c < i * 4 + 4; c++) f[c] += (t[c] - f[c]) * k
    }
    t.set(thread(ATTRACTORS[idx]))
    from.needsUpdate = to.needsUpdate = true
    S.uniforms.uMorph.value = 0
    S.cool.set(ATTRACTORS[idx].cool)
    S.hot.set(ATTRACTORS[idx].hot)
  }, [idx, S])

  useFrame((st, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const u = S.uniforms
    u.uTime.value += dt
    u.uMorph.value = Math.min(1, u.uMorph.value + dt / 2.6)
    const k = 1 - Math.exp(-dt * 2.5)
    u.uCool.value.lerp(S.cool, k)
    u.uHot.value.lerp(S.hot, k)
    u.uDim.value += ((dim ? 0.3 : 1) - u.uDim.value) * k
    u.uSize.value = 46 * dpr * (st.size.height / 900)
  })
  return (
    <group scale={fit}>
      <primitive object={S.line} />
      <primitive object={S.heads} />
    </group>
  )
}

/* ------------------------------------------------------------------ two points, almost the same */

const TRAIL = 620
const PAIR = ['#ffffff', '#ffd23f']

function Butterfly({ idx, read }: { idx: number; read: React.RefObject<HTMLSpanElement | null> }) {
  const dpr = useThree((s) => s.viewport.dpr)
  const fit = usePortraitScale(0.95)
  const S = useMemo(
    () =>
      PAIR.map((c) => {
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3).setUsage(THREE.DynamicDrawUsage))
        geo.setAttribute('aAge', new THREE.BufferAttribute(Float32Array.from({ length: TRAIL }, (_, i) => i / (TRAIL - 1)), 1))
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uC: { value: new THREE.Color(c) }, uSize: { value: 1 } },
          vertexShader: `uniform float uSize; attribute float aAge; varying float vA;
            void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vA = aAge;
              gl_PointSize = uSize * (aAge > 0.998 ? 5.5 : 0.35 + 1.1 * aAge) / -mv.z; }`,
          fragmentShader: `uniform vec3 uC; varying float vA;
            void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.8, 1.0, d));
              gl_FragColor = vec4(uC * a * (vA > 0.998 ? 1.3 : vA * vA * 0.55), 1.0); }`,
        })
        return { geo, mat }
      }),
    [],
  )
  useEffect(() => () => S.forEach((s) => (s.geo.dispose(), s.mat.dispose())), [S])
  const st = useRef<{ s: Vec[]; t: number; a: Attractor | null }>({ s: [], t: 0, a: null })
  const o = useMemo<Vec>(() => [0, 0, 0], [])

  useFrame((state, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const r = st.current
    const a = ATTRACTORS[idx]
    r.t += dt
    if (r.a !== a || r.t > 17) {
      // a random place on the attractor, twice, the second time off by one part in ten thousand
      r.a = a
      r.t = 0
      const s: Vec = [...a.seed]
      const n = 4000 + Math.floor(Math.random() * 6000)
      for (let i = 0; i < n; i++) rk2(a, s, a.dt)
      r.s = [[...s], [s[0] + 1e-4, s[1], s[2]]]
      S.forEach(({ geo }, i) => {
        a.map(...r.s[i], o)
        const p = geo.attributes.position.array as Float32Array
        for (let k = 0; k < TRAIL; k++) p.set(o, k * 3)
      })
    }
    const steps = Math.max(1, Math.round(dt * 260))
    S.forEach(({ geo, mat }, i) => {
      const p = geo.attributes.position.array as Float32Array
      p.copyWithin(0, steps * 3)
      for (let k = 0; k < steps; k++) {
        rk2(a, r.s[i], a.dt)
        a.map(...r.s[i], o)
        p.set(o, (TRAIL - steps + k) * 3)
      }
      geo.attributes.position.needsUpdate = true
      mat.uniforms.uSize.value = 34 * dpr * (state.size.height / 900)
    })
    if (read.current) {
      const [p, q] = r.s
      const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
      read.current.textContent = d < 0.01 ? d.toExponential(1) : d.toFixed(d < 1 ? 3 : 1)
    }
  })
  return (
    <group scale={fit}>
      {S.map((s, i) => (
        <points key={i} geometry={s.geo} material={s.mat} frustumCulled={false} />
      ))}
    </group>
  )
}

export default function Attractors() {
  const [idx, setIdx] = useState(0)
  const [auto, setAuto] = useState(true)
  const [pair, setPair] = useState(false)
  const read = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!auto || pair || POSTER) return
    const id = setInterval(() => setIdx((i) => (i + 1) % ATTRACTORS.length), 8000)
    return () => clearInterval(id)
  }, [auto, pair])
  const a = ATTRACTORS[idx]
  return (
    <div className="stage" style={{ background: '#08070c' }}>
      <Canvas dpr={[1, 2]} camera={{ position: [1.6, 0.9, 7.1], fov: 45 }} gl={{ antialias: true, alpha: false }} onCreated={({ scene }) => void (scene.background = new THREE.Color('#08070c'))}>
        <Thread idx={idx} dim={pair} />
        {pair && <Butterfly idx={idx} read={read} />}
        <OrbitControls enablePan={false} minDistance={3} maxDistance={11} autoRotate={!POSTER} autoRotateSpeed={0.7} enableDamping />
      </Canvas>
      <div className="overlay">
        <BigLabel
          id={pair ? 'pair' : String(idx)}
          meta={pair ? `${a.zh} · 起点相差 0.0001` : `${N.toLocaleString()} 步 · 一条不相交的线`}
          title={pair ? '蝴蝶效应' : a.zh}
          sub={pair ? '白与黄几乎同时出发，几秒后各走各的' : a.en}
          aside={pair ? undefined : a.eq}
        />
        {pair && (
          <motion.p className="att-gap" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            两点距离 <span ref={read} />
          </motion.p>
        )}
        <div className="dock">
          <Seg
            items={ATTRACTORS.map((x, i) => ({ value: i, label: x.zh }))}
            value={idx}
            onChange={(v) => {
              setIdx(v)
              setAuto(false)
            }}
          />
          <span className="dock-sep" />
          <button className="seg" aria-pressed={pair} onClick={() => setPair((x) => !x)}>
            {pair && <motion.span layoutId="att-pair" className="seg-bg" />}
            <span>蝴蝶效应</span>
          </button>
          <button className="seg" disabled={pair} onClick={() => setAuto((x) => !x)} style={{ opacity: pair ? 0.4 : 1 }}>
            <span>{auto ? '暂停' : '播放'}</span>
          </button>
        </div>
        <p className="hint">拖动旋转 · 滚轮拉近</p>
      </div>
      <style>{`
        .att-gap { position: absolute; right: 24px; top: 72px; margin: 0; font: 500 13px/1 var(--sans); color: var(--fg-2); pointer-events: none !important; }
        .att-gap span { display: inline-block; min-width: 92px; margin-left: 8px; font: 600 24px/1 var(--display); font-variant-numeric: tabular-nums; color: #ffd23f; }
        @media (max-width: 760px) {
          .att-gap { right: 16px; top: 66px; }
          .att-gap span { min-width: 70px; font-size: 18px; }
        }
      `}</style>
    </div>
  )
}
