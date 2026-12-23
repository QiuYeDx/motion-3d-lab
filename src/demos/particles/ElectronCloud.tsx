import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { usePortraitScale } from '../../lib/fit'
import { POSTER } from '../../lib/iso'
import { LETTERS, M_NAMES, SUBSHELLS, energy, meanRadius, partnerOf, psi, sampleCloud, type Orbital } from './orbitalModel'

/*
 * 电子云 — every point is one "measurement" of where the electron is, drawn from |ψ|² of a real hydrogen orbital. Points
 * blink in and out so the cloud keeps being re-measured; its shape never changes because the state is stationary.
 * Superposing two orbitals makes the density move: each point carries both amplitudes and the shader turns their
 * relative phase, so the slosh costs nothing on the CPU.
 */

const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const N = MOBILE ? 46000 : 84000
const PLUS = '#ff7a52'
const MINUS = '#59b8ff'
const BG = '#07080f'

const VERT = /* glsl */ `
uniform float uTime, uMorph, uSize, uCut, uPhase;
uniform vec3 uFace;
attribute vec3 aFrom;
attribute vec2 aAmpFrom;
attribute vec2 aAmp;
attribute float aSeed;
varying float vS;
varying float vA;
void main() {
  float k = clamp((uMorph - aSeed * 0.5) / 0.5, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(aFrom, position, k);
  // travelling points swing round the axis on their way
  float w = sin(k * 3.14159) * (0.5 + aSeed);
  p.xz = mat2(cos(w), sin(w), -sin(w), cos(w)) * p.xz;
  vec2 amp = mix(aAmpFrom, aAmp, k);
  // |a + b e^{iωt}|², relative to the largest it can get
  float dens = amp.x * amp.x + amp.y * amp.y + 2.0 * amp.x * amp.y * cos(uPhase);
  vS = amp.x + amp.y * cos(uPhase);
  // each measurement lives for a few seconds
  float life = fract(uTime * (0.16 + 0.2 * fract(aSeed * 71.7)) + aSeed * 37.0);
  float blink = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.55, 1.0, life));
  vec4 wp = modelMatrix * vec4(p, 1.0);
  // section: only a slab through the nucleus that always faces the viewer
  float slab = 1.0 - smoothstep(0.09, 0.2, abs(dot(wp.xyz, uFace)));
  vA = dens * (0.35 + 0.65 * blink) * mix(1.0, slab * 3.0, uCut);
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.7 + 0.6 * fract(aSeed * 13.3)) * mix(1.0, 1.15, uCut) / -mv.z;
  if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`
const FRAG = /* glsl */ `
uniform vec3 uPlus, uMinus;
uniform float uGain;
varying float vS;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = exp(-d * d * 3.2) * (1.0 - smoothstep(0.75, 1.0, d));
  vec3 c = mix(uMinus, uPlus, smoothstep(-0.12, 0.12, vS));
  gl_FragColor = vec4(c * a * vA * uGain, 1.0);
}`

function Cloud({ orb, partner, cut, spin }: { orb: Orbital; partner: Orbital | null; cut: boolean; spin: boolean }) {
  const fit = usePortraitScale(0.92)
  const dpr = useThree((s) => s.viewport.dpr)
  const key = `${orb.n},${orb.l},${orb.m},${partner ? 1 : 0}`
  const S = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const attr = (n: number) => new THREE.BufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('position', attr(3))
    geo.setAttribute('aFrom', attr(3))
    geo.setAttribute('aAmp', attr(2))
    geo.setAttribute('aAmpFrom', attr(2))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: N }, () => Math.random()), 1))
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uSize: { value: 1 },
        uCut: { value: 0 },
        uPhase: { value: 0 },
        uGain: { value: MOBILE ? 0.2 : 0.46 },
        uFace: { value: new THREE.Vector3(0, 0, 1) },
        uPlus: { value: new THREE.Color(PLUS) },
        uMinus: { value: new THREE.Color(MINUS) },
      },
    })
    return { geo, mat, key: '' }
  }, [])
  useEffect(() => () => (S.geo.dispose(), S.mat.dispose()), [S])
  useEffect(() => {
    if (S.key === key) return
    const a = S.geo.attributes
    const pos = a.position.array as Float32Array
    const from = a.aFrom.array as Float32Array
    const amp = a.aAmp.array as Float32Array
    const ampF = a.aAmpFrom.array as Float32Array
    const seed = a.aSeed.array as Float32Array
    if (S.key) {
      // leave from wherever each point is now, also half-way through a change
      const m = S.mat.uniforms.uMorph.value
      for (let i = 0; i < N; i++) {
        let k = Math.min(1, Math.max(0, (m - seed[i] * 0.5) / 0.5))
        k = k * k * (3 - 2 * k)
        for (let c = i * 3; c < i * 3 + 3; c++) from[c] += (pos[c] - from[c]) * k
        for (let c = i * 2; c < i * 2 + 2; c++) ampF[c] += (amp[c] - ampF[c]) * k
      }
    }
    sampleCloud(orb, partner, N, 2.0, { pos, amp })
    if (!S.key) for (let i = 0; i < N * 3; i++) from[i] = pos[i] * 0.04
    S.key = key
    for (const n of ['position', 'aFrom', 'aAmp', 'aAmpFrom']) a[n].needsUpdate = true
    S.mat.uniforms.uMorph.value = POSTER ? 1 : 0
  }, [S, key, orb, partner])
  const g = useRef<THREE.Group>(null)
  useFrame((st, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const u = S.mat.uniforms
    u.uTime.value += dt
    u.uMorph.value = Math.min(1, u.uMorph.value + dt / 1.9)
    u.uCut.value += ((cut ? 1 : 0) - u.uCut.value) * (1 - Math.exp(-dt * 5))
    u.uPhase.value += dt * 2.4
    u.uSize.value = 27 * dpr * (st.size.height / 900) * (MOBILE ? 1.5 : 1)
    u.uFace.value.set(st.camera.position.x, 0, st.camera.position.z).normalize()
    if (spin && !POSTER) g.current!.rotation.y += dt * 0.22
  })
  return (
    <group ref={g} scale={fit}>
      <points geometry={S.geo} material={S.mat} frustumCulled={false} />
      <mesh>
        <sphereGeometry args={[0.022, 16, 12]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  )
}

/** a small picture of ψ in the xz plane */
function thumb(c: HTMLCanvasElement, o: Orbital) {
  const s = 56
  c.width = c.height = s
  const g = c.getContext('2d')!
  const img = g.createImageData(s, s)
  const R = meanRadius(o) * 1.55 + 1.2
  const v = new Float32Array(s * s)
  let max = 0
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const px = ((x + 0.5) / s - 0.5) * 2 * R
      const py = (0.5 - (y + 0.5) / s) * 2 * R
      const r = Math.hypot(px, py)
      const val = psi(o, r, py / (r || 1), px < 0 ? Math.PI : 0) * Math.sqrt(r + 0.4)
      v[y * s + x] = val
      max = Math.max(max, Math.abs(val))
    }
  const plus = new THREE.Color(PLUS).convertLinearToSRGB()
  const minus = new THREE.Color(MINUS).convertLinearToSRGB()
  for (let i = 0; i < s * s; i++) {
    const a = Math.min(1, (Math.abs(v[i]) / max) * 1.25)
    const col = v[i] > 0 ? plus : minus
    img.data.set([col.r * 255, col.g * 255, col.b * 255, Math.pow(a, 1.15) * 255], i * 4)
  }
  g.putImageData(img, 0, 0)
}
function Thumb({ n, l }: { n: number; l: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => thumb(ref.current!, { n, l, m: 0 }), [n, l])
  return <canvas ref={ref} aria-hidden />
}

const SHAPE = ['球形，四面八方一样', '哑铃，两瓣反相', '四叶花，或哑铃套一只环', '六到八瓣，层层相间']
const TOUR: Orbital[] = [
  { n: 3, l: 2, m: 0 },
  { n: 4, l: 3, m: 2 },
  { n: 2, l: 1, m: 0 },
  { n: 4, l: 2, m: 2 },
  { n: 3, l: 1, m: 0 },
  { n: 4, l: 3, m: 0 },
]

export default function ElectronCloud() {
  const [orb, setOrb] = useState<Orbital>(POSTER ? { n: 4, l: 2, m: 0 } : TOUR[0])
  const [auto, setAuto] = useState(true)
  const [cut, setCut] = useState(false)
  const [mixed, setMixed] = useState(false)
  useEffect(() => {
    if (!auto || POSTER) return
    let i = 0
    const id = setInterval(() => setOrb(TOUR[++i % TOUR.length]), 7000)
    return () => clearInterval(id)
  }, [auto])
  const partner = useMemo(() => (mixed ? partnerOf(orb) : null), [mixed, orb])
  const pick = (o: Orbital) => {
    setAuto(false)
    setOrb(o)
  }
  const plain = (o: Orbital) => `${o.n}${LETTERS[o.l]}`
  const nodes = orb.n - 1
  return (
    <div className="stage elc" style={{ background: BG }}>
      <style>{css}</style>
      <Canvas dpr={[1, 2]} camera={{ position: [0, 1.5, 7.6], fov: 42 }} gl={{ antialias: false, alpha: false }} onCreated={({ scene }) => void (scene.background = new THREE.Color(BG))}>
        <Cloud orb={orb} partner={partner} cut={cut} spin={!cut} />
        <OrbitControls enablePan={false} minDistance={3.4} maxDistance={12} enableDamping />
      </Canvas>
      <div className="overlay">
        <BigLabel
          id={`${plain(orb)}${orb.m}${mixed}`}
          meta={mixed ? '两个状态同时存在，电子云来回晃动' : `${N.toLocaleString()} 次“测量” · 橙与蓝是波函数的正负`}
          title={mixed ? `${plain(orb)} + ${plain(partner!)}` : `${plain(orb)} 轨道`}
          sub={mixed ? `每晃一下，就在往外送一份 ${Math.abs(energy(orb.n) - energy(partner!.n)).toFixed(1)} eV 的光` : `${SHAPE[orb.l]}`}
        />
        <div className="elc-side">
          <div className="elc-grid" role="group" aria-label="选择轨道">
            {[4, 3, 2, 1].map((n) => (
              <div key={n} className="elc-row">
                <em>n={n}</em>
                {SUBSHELLS.filter((s) => s.n === n).map((s) => {
                  const on = orb.n === n && orb.l === s.l
                  return (
                    <button key={s.l} aria-pressed={on} aria-label={`${n}${LETTERS[s.l]} 轨道`} onClick={() => pick({ n, l: s.l, m: 0 })}>
                      {on && <motion.i layoutId="elc-on" transition={{ type: 'spring', stiffness: 460, damping: 38 }} />}
                      <Thumb n={n} l={s.l} />
                      <span>
                        {n}
                        {LETTERS[s.l]}
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          <dl className="elc-facts">
            <div>
              <dt>能量</dt>
              <dd>{energy(orb.n).toFixed(2)} eV</dd>
            </div>
            <div>
              <dt>平均离核</dt>
              <dd>{(meanRadius(orb) * 0.529).toFixed(1)} Å</dd>
            </div>
            <div>
              <dt>节面</dt>
              <dd>{nodes ? `${nodes} 个，电子从不出现` : '没有'}</dd>
            </div>
          </dl>
        </div>
        <div className="dock">
          <AnimatePresence mode="popLayout" initial={false}>
            {orb.l > 0 && (
              <motion.div key={orb.l} className="elc-ms" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <Seg items={M_NAMES[orb.l].map((x) => ({ value: x.m, label: x.name }))} value={orb.m} onChange={(m) => pick({ ...orb, m })} />
                <span className="dock-sep" />
              </motion.div>
            )}
          </AnimatePresence>
          <button className="seg" aria-pressed={cut} onClick={() => setCut((c) => !c)}>
            {cut && <motion.span layoutId="elc-cut" className="seg-bg" />}
            <span>剖面</span>
          </button>
          <button
            className="seg"
            aria-pressed={mixed}
            onClick={() => {
              setAuto(false)
              setMixed((x) => !x)
            }}
          >
            {mixed && <motion.span layoutId="elc-mix" className="seg-bg" />}
            <span>叠加</span>
          </button>
          <button className="seg" onClick={() => setAuto((x) => !x)}>
            <span>{auto ? '停止轮播' : '轮播'}</span>
          </button>
        </div>
        <p className="hint">拖动旋转 · 滚轮拉近</p>
      </div>
    </div>
  )
}

const css = `
.elc-side { position: absolute; right: 28px; top: 50%; transform: translateY(-54%); display: grid; gap: 20px; }
.elc-grid { display: grid; gap: 4px; }
.elc-row { display: flex; align-items: center; gap: 4px; }
.elc-row em { width: 38px; font: 500 12px/1 var(--mono, ui-monospace, monospace); font-style: normal; color: var(--fg-2); }
.elc-row button { position: relative; width: 54px; height: 66px; padding: 4px; border: 0; border-radius: 12px; background: none; cursor: pointer; display: grid; justify-items: center; align-content: space-between; color: var(--fg-2); }
.elc-row button i { position: absolute; inset: 0; border-radius: 12px; background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
.elc-row button canvas { position: relative; width: 42px; height: 42px; opacity: .75; transition: opacity .2s; }
.elc-row button:hover canvas, .elc-row button[aria-pressed='true'] canvas { opacity: 1; }
.elc-row button span { position: relative; font: 500 12px/1 var(--sans); }
.elc-row button[aria-pressed='true'] { color: var(--fg); }
.elc-row button:focus-visible { outline: 2px solid rgba(255,255,255,.6); outline-offset: 1px; }
.elc-facts { display: grid; gap: 9px; margin: 0 0 0 42px; font-size: 13px; }
.elc-facts div { display: grid; grid-template-columns: 66px 1fr; }
.elc-facts dt { color: var(--fg-2); }
.elc-facts dd { margin: 0; font-variant-numeric: tabular-nums; }
.elc-ms { display: flex; align-items: center; }
@media (max-width: 760px) {
  .elc-side { left: 12px; right: 12px; top: 64px; transform: none; }
  .elc-facts, .elc-row em { display: none; }
  .elc-grid { display: flex; flex-direction: row-reverse; justify-content: space-between; gap: 0; }
  .elc-row { gap: 0; }
  .elc-row button { width: 36px; height: 48px; padding: 3px; border-radius: 9px; }
  .elc-row button canvas { width: 28px; height: 28px; }
  .elc-row button span { font-size: 11px; }
  .elc .dock .seg { padding: 0 9px; flex: none; font-size: 12.5px; }
}
`
