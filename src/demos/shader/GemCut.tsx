import { Canvas, useFrame } from '@react-three/fiber'
import { AnimatePresence, animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'
import { CUTS, MAX_PLANES, through, type V } from './gemCuts'

/*
 * 宝石切工 — the stone is ray traced as a set of planes: refract in, bounce around while the light is trapped, let out
 * whatever Fresnel allows at each facet. Red, green and blue travel with their own refractive index, which is all that
 * "fire" is. The flecks on the table are real too: a few hundred rays from the lamp are followed on the CPU every
 * frame and drawn where they land.
 */

const MOBILE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 760
const BOUNCES = MOBILE ? 5 : 7
const FLOOR = -1.42
const RAYS = MOBILE ? 150 : 300

type Stone = { id: string; label: string; ior: number; fire: number; soak: [number, number, number]; name: string }
const STONES: Stone[] = [
  { id: 'diamond', label: '钻石', ior: 2.417, fire: 0.044, soak: [0.02, 0.012, 0.0], name: '折射率 2.42，色散最强' },
  { id: 'sapphire', label: '蓝宝石', ior: 1.77, fire: 0.018, soak: [2.3, 1.15, 0.1], name: '折射率 1.77，越厚越蓝' },
  { id: 'ruby', label: '红宝石', ior: 1.77, fire: 0.018, soak: [0.06, 2.3, 1.45], name: '折射率 1.77，铬让它发红' },
  { id: 'emerald', label: '祖母绿', ior: 1.58, fire: 0.014, soak: [1.75, 0.16, 1.05], name: '折射率 1.58，光更容易漏走' },
]
const LAMP: V = [-0.46, 0.84, 0.28]

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tPlanes;   // row 0: this cut, row 1: the one before
uniform int uCount;
uniform vec3 uEye, uSoak, uIor;
uniform mat4 uUnproject;
uniform mat3 uTurn;          // stone → world
uniform float uLift, uScale, uTime, uSpin, uPx;
varying vec2 vUv;
vec4 plane(int i) { return texelFetch(tPlanes, ivec2(i, 0), 0); }
float box(vec2 p, vec2 b, float s) { vec2 q = abs(p) - b; return 1.0 - smoothstep(-s, s, max(q.x, q.y)); }
/** the jeweller's room: dark, a few lamps with hard edges, a pale table */
vec3 room(vec3 d) {
  vec3 c = mix(vec3(0.055, 0.065, 0.085), vec3(0.17, 0.19, 0.24), smoothstep(-0.2, 0.9, d.y));
  if (d.y > 0.02) {
    vec2 p = d.xz / (d.y + 0.12);
    c += vec3(1.0, 0.985, 0.95) * 3.1 * box(p - vec2(-0.62, 0.30), vec2(0.34, 0.23), 0.015);
    c += vec3(0.86, 0.93, 1.0) * 1.9 * box(p - vec2(1.05, -0.35), vec2(0.20, 0.72), 0.015);
    c += vec3(1.0, 0.95, 0.88) * 1.5 * box(p - vec2(0.15, -1.55), vec2(0.95, 0.16), 0.015);
    // a string of small bulbs: these make the sparks
    float a = atan(p.y, p.x) * 3.8197, r = length(p);
    vec2 q = vec2((fract(a) - 0.5) * r * 0.262, r - 2.35);
    c += vec3(1.0, 0.93, 0.82) * 6.5 * (1.0 - smoothstep(0.055, 0.075, length(q)));
  } else c = mix(c, vec3(0.30, 0.32, 0.36), smoothstep(0.0, -0.5, d.y));
  return c;
}
float fresnel(float c, float n1, float n2) {
  float s2 = (n1 / n2) * (n1 / n2) * (1.0 - c * c);
  if (s2 >= 1.0) return 1.0;
  float t = sqrt(1.0 - s2);
  float a = (n1 * c - n2 * t) / (n1 * c + n2 * t), b = (n1 * t - n2 * c) / (n1 * t + n2 * c);
  return 0.5 * (a * a + b * b);
}
/** one colour's way through the stone */
vec3 inside(vec3 o, vec3 d, float ior) {
  vec3 sum = vec3(0.0);
  vec3 left = vec3(1.0);
  for (int b = 0; b < ${BOUNCES}; b++) {
    float t = 1e6; vec3 n = vec3(0.0);
    for (int i = 0; i < ${MAX_PLANES}; i++) {
      if (i >= uCount) break;
      vec4 p = plane(i);
      float c = dot(p.xyz, d);
      if (c > 1e-5) { float s = (p.w - dot(p.xyz, o)) / c; if (s < t) { t = s; n = p.xyz; } }
    }
    t = max(t, 0.0);
    o += d * t;
    left *= exp(-uSoak * t);
    float f = fresnel(dot(d, n), ior, 1.0);
    if (f < 0.999) sum += left * (1.0 - f) * room(uTurn * refract(d, -n, ior));
    left *= f;
    d = reflect(d, n);
    if (max(left.r, max(left.g, left.b)) < 0.02) break;
  }
  return sum + left * 0.10;
}
vec3 table(vec3 p) {
  float r = length(p.xz * vec2(1.0, 1.0));
  vec3 c = mix(vec3(0.060, 0.070, 0.095), vec3(0.0085, 0.0105, 0.0175), smoothstep(0.2, 8.5, length(p.xz - vec2(0.3, 0.4))));
  // soft shadow under the stone, falling away from the lamp
  vec2 q = p.xz - vec2(0.62, -0.38);
  c *= 1.0 - 0.62 * exp(-dot(q, q) * 0.62);
  return c;
}
vec3 finish(vec3 col) {
  col = col / (1.0 + max(col - 0.82, 0.0) * 0.55);
  float v = length(vUv - 0.5);
  col *= 1.0 - 0.22 * v * v;
  return pow(max(col, 0.0), vec3(1.0 / 2.2));
}
void main() {
  vec4 w = uUnproject * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(w.xyz / w.w - uEye);
  float tf = (${FLOOR.toFixed(2)} - uEye.y) / rd.y;
  vec3 far = mix(vec3(0.0085, 0.0105, 0.0175), vec3(0.018, 0.022, 0.034), smoothstep(0.0, 0.5, rd.y));
  vec3 col = tf > 0.0 ? mix(table(uEye + rd * tf), far, smoothstep(9.0, 24.0, tf)) : far;

#ifdef TABLE
  gl_FragColor = vec4(finish(col), 1.0);
  return;
#endif
  float cover = 0.0;
  vec3 o = (uEye - vec3(0.0, uLift, 0.0)) * uTurn / uScale, d = rd * uTurn;
  float tn = -1e6, tx = 1e6; vec3 n = vec3(0.0);
  for (int i = 0; i < ${MAX_PLANES}; i++) {
    if (i >= uCount) break;
    vec4 p = plane(i);
    float c = dot(p.xyz, d), s = (p.w - dot(p.xyz, o)) / c;
    if (c < 0.0) { if (s > tn) { tn = s; n = p.xyz; } } else tx = min(tx, s);
  }
  if (tx > tn && tn > 0.0) {
    vec3 p = o + d * tn;
    float c = -dot(n, d);
    vec3 g;
    vec3 a = inside(p, refract(d, n, 1.0 / uIor.r), uIor.r);
    vec3 b = inside(p, refract(d, n, 1.0 / uIor.g), uIor.g);
    vec3 e = inside(p, refract(d, n, 1.0 / uIor.b), uIor.b);
    g = vec3(a.r, b.g, e.b);
    float f = fresnel(c, 1.0, uIor.g);
    g = g * (1.0 - f) + room(uTurn * reflect(d, n)) * f;
    // the outline, smoothed by how thin the stone is there
    col = g;
    cover = smoothstep(0.0, 0.016 * uPx, (tx - tn) * c);
  }
  if (cover <= 0.0) discard;
  gl_FragColor = vec4(finish(col), cover);
}`

type Ctl = { cut: number; stone: number; fire: number; spin: MotionValue<number>; tilt: MotionValue<number>; held: boolean }

function Gem({ ctl }: { ctl: Ctl }) {
  useScreenWarmup()
  const S = useMemo(() => {
    const data = new Float32Array(MAX_PLANES * 4)
    const tex = new THREE.DataTexture(data, MAX_PLANES, 1, THREE.RGBAFormat, THREE.FloatType)
    const s = STONES[ctl.stone]
    const mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: FRAG,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      uniforms: {
        tPlanes: { value: tex },
        uCount: { value: 0 },
        uEye: { value: new THREE.Vector3() },
        uSoak: { value: new THREE.Vector3(...s.soak) },
        uIor: { value: new THREE.Vector3(s.ior, s.ior, s.ior) },
        uUnproject: { value: new THREE.Matrix4() },
        uTurn: { value: new THREE.Matrix3() },
        uLift: { value: 0.15 },
        uScale: { value: 1.28 },
        uTime: { value: 0 },
        uSpin: { value: 0 },
        uPx: { value: 1 },
      },
    })
    mat.transparent = true
    // the bare table is the same shader stopped early; the flecks go between the two
    const table = new THREE.ShaderMaterial({ vertexShader: mat.vertexShader, fragmentShader: FRAG, defines: { TABLE: 1 }, uniforms: mat.uniforms, depthTest: false, depthWrite: false, toneMapped: false })
    const n = RAYS * 3
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    const flecks = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uSize: { value: 1 } },
      vertexShader: 'uniform float uSize; attribute vec3 aC; varying vec3 vC; void main() { vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize / -mv.z; vC = aC; }',
      fragmentShader: 'varying vec3 vC; void main() { vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, 3.4); float d = length(q); gl_FragColor = vec4(vC * exp(-d * d * 3.2) * (1.0 - smoothstep(0.8, 1.0, d)), 1.0); }',
    })
    // where on the lamp's beam each ray starts: a disc, evenly filled
    const start = Array.from({ length: RAYS }, (_, i): [number, number] => {
      const r = Math.sqrt((i + 0.5) / RAYS) * 1.12
      return [Math.cos(i * 2.39996) * r, Math.sin(i * 2.39996) * r]
    })
    return { data, tex, mat, table, g, flecks, start, cut: -1, t: 0, grow: 1, next: 0, m: new THREE.Matrix4(), e: new THREE.Euler(), q: new THREE.Quaternion(), ior: s.ior, fire: s.fire }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => [S.tex, S.mat, S.table, S.g, S.flecks].forEach((d) => d.dispose()), [S])

  useFrame(({ camera, size, viewport }, raw) => {
    const dt = Math.min(raw, 1 / 30)
    if (!POSTER) S.t += dt
    const u = S.mat.uniforms
    // changing the cut: the stone turns quickly, shrinks to a point of light and comes back as the other one
    if (S.cut < 0) {
      S.cut = ctl.cut
      S.grow = POSTER ? 1 : 0
      load(S.cut)
    } else if (S.cut !== ctl.cut) {
      S.grow -= dt * 4.5
      if (S.grow <= 0) {
        S.grow = 0
        S.cut = ctl.cut
        load(S.cut)
      }
    } else S.grow = Math.min(1, S.grow + dt * 2.1)
    function load(i: number) {
      const P = CUTS[i].planes
      P.forEach((p, k) => S.data.set(p, k * 4))
      S.tex.needsUpdate = true
      u.uCount.value = P.length
    }
    const g = 1 - Math.pow(1 - S.grow, 3)
    const st = STONES[ctl.stone]
    const k = 1 - Math.exp(-dt * 3.2)
    S.ior += (st.ior - S.ior) * k
    S.fire += (st.fire * ctl.fire - S.fire) * k
    u.uIor.value.set(S.ior - S.fire * 0.5, S.ior, S.ior + S.fire * 0.62)
    ;(u.uSoak.value as THREE.Vector3).lerp(new THREE.Vector3(...st.soak), k)
    const turn = ctl.spin.get() + S.t * 0.22 + (1 - g) * 2.4
    const tall = CUTS[S.cut].id === 'rough'
    S.e.set((POSTER ? 0.5 : 0.42) + ctl.tilt.get() + Math.sin(S.t * 0.5) * 0.06, 0, tall ? 0.42 : 0.16 + Math.sin(S.t * 0.37) * 0.05, 'XZY')
    S.q.setFromEuler(S.e).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn))
    S.m.makeRotationFromQuaternion(S.q)
    u.uTurn.value.setFromMatrix4(S.m)
    const lift = 0.18 + Math.sin(S.t * 0.8) * 0.04
    const scale = Math.max(0.001, g) * (tall ? 0.95 : 1.08)
    u.uLift.value = lift
    u.uScale.value = scale
    const cam = camera as THREE.PerspectiveCamera
    u.uEye.value.copy(cam.position)
    u.uUnproject.value.copy(cam.projectionMatrixInverse).premultiply(cam.matrixWorld)
    u.uPx.value = 900 / size.height / viewport.dpr

    // the lamp's light through the stone and onto the table
    const e = S.m.elements
    const R = [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]]
    const inv = (v: V): V => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]]
    const fwd = (v: V): V => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]
    const L: V = [-LAMP[0], -LAMP[1], -LAMP[2]]
    const ld = inv(L)
    const P = CUTS[S.cut].planes
    const pos = S.g.attributes.position as THREE.BufferAttribute
    const col = S.g.attributes.aC as THREE.BufferAttribute
    const soak = u.uSoak.value as THREE.Vector3
    let n = 0
    for (let i = 0; i < RAYS; i++) {
      // a frame across the beam
      const [a, b] = S.start[i]
      const from: V = [LAMP[0] * 4 + a * 0.877 - b * 0.25, LAMP[1] * 4 + a * 0.48 + b * 0.18, LAMP[2] * 4 + b * 0.95]
      const o = inv(from)
      for (let c = 0; c < 3; c++) {
        const h = through(P, o, ld, [u.uIor.value.x, u.uIor.value.y, u.uIor.value.z][c])
        if (!h) continue
        const q = fwd(h.o)
        const w = fwd(h.d)
        if (w[1] > -0.12) continue
        const y = q[1] * scale + lift
        const t = (FLOOR - y) / w[1]
        const x = q[0] * scale + w[0] * t
        const z = q[2] * scale + w[2] * t
        const far = Math.hypot(x, z)
        if (far > 7) continue
        const s = (0.26 * h.k * g * (1 - far / 7)) / (1 + t * 0.35)
        const tint = [Math.exp(-soak.x * 0.9), Math.exp(-soak.y * 0.9), Math.exp(-soak.z * 0.9)][c]
        pos.setXYZ(n, x, FLOOR, z)
        col.setXYZ(n, c === 0 ? s * tint : 0, c === 1 ? s * tint : 0, c === 2 ? s * tint : 0)
        n++
      }
    }
    S.g.setDrawRange(0, n)
    pos.needsUpdate = col.needsUpdate = true
    S.flecks.uniforms.uSize.value = 0.4 * size.height * viewport.dpr
  })
  return (
    <>
      <mesh material={S.table} frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <points geometry={S.g} material={S.flecks} frustumCulled={false} renderOrder={1} />
      <mesh material={S.mat} frustumCulled={false} renderOrder={2}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </>
  )
}

function Rig() {
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const d = (POSTER ? 6.0 : 7.0) * Math.max(1, (mobile ? 0.82 : 1.4) / (size.width / size.height))
    cam.position.set(0, 0.36 * d, 0.93 * d)
    cam.lookAt(0, -0.22, 0)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.18 * size.width, (POSTER ? 0 : mobile ? 0.17 : 0.03) * size.height, size.width, size.height)
    cam.updateMatrixWorld()
  }, -1)
  return null
}

export default function GemCut() {
  const ctl = useMemo<Ctl>(() => ({ cut: 0, stone: 0, fire: 1.6, spin: motionValue(0), tilt: motionValue(0), held: false }), [])
  const [cut, setCut] = useState(CUTS[0].id)
  const [stone, setStone] = useState(STONES[0].id)
  const [fire, setFire] = useState(1.6)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)
  const C = CUTS.find((c) => c.id === cut)!
  const G = STONES.find((s) => s.id === stone)!
  return (
    <div
      className="stage gem"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        glide.current?.stop()
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (drag.current?.id !== e.pointerId) return
        ctl.spin.set(ctl.spin.get() + (e.clientX - drag.current.x) * 0.008)
        ctl.tilt.set(THREE.MathUtils.clamp(ctl.tilt.get() + (e.clientY - drag.current.y) * 0.006, -1.3, 1.1))
        drag.current.x = e.clientX
        drag.current.y = e.clientY
      }}
      onPointerUp={(e) => {
        if (drag.current?.id !== e.pointerId) return
        drag.current = null
        glide.current = animate(ctl.spin, ctl.spin.get(), { type: 'inertia', velocity: ctl.spin.getVelocity(), power: 0.5, timeConstant: 800 })
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      <style>{css}</style>
      <Canvas flat dpr={[1, 1.75]} camera={{ fov: 30, near: 0.1, far: 60 }} gl={{ antialias: false, alpha: false }}>
        <Rig />
        <Gem ctl={ctl} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            把光关进去，
            <br />
            再从正面放出来
          </h1>
          <p className="gem-text">光进了宝石，碰到刻面角度太斜就出不去，只能一次次反射，直到从台面射出来。红绿蓝拐弯的程度差一点点，走远了就散成彩色。</p>
          <div className="gem-note">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={cut + stone} initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
                <b>{C.label}</b>
                {C.note}
                <br />
                <b>{G.label}</b>
                {G.name}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="dock">
          <Seg
            items={CUTS.map((c) => ({ value: c.id, label: c.label }))}
            value={cut}
            onChange={(c) => {
              ctl.cut = CUTS.findIndex((x) => x.id === c)
              setCut(c)
            }}
          />
          <span className="dock-sep" />
          {STONES.map((s, i) => (
            <button
              key={s.id}
              className={`gem-dot gem-${s.id}`}
              aria-label={s.label}
              aria-pressed={stone === s.id}
              title={s.label}
              onClick={() => {
                ctl.stone = i
                setStone(s.id)
              }}
            />
          ))}
          <span className="dock-sep gem-wide" />
          <label className="gem-range gem-wide">
            火彩
            <input
              type="range"
              min={0}
              max={5}
              step={0.05}
              value={fire}
              aria-label="色散强度"
              onChange={(e) => {
                ctl.fire = Number(e.target.value)
                setFire(ctl.fire)
              }}
            />
          </label>
        </div>
        <p className="hint">拖动转动宝石</p>
      </div>
    </div>
  )
}

const css = `
.gem { background: #1a1f2a; cursor: grab; touch-action: none; }
.gem:active { cursor: grabbing; }
.gem canvas { display: block; }
.gem .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.gem .hero-copy h1 { font-size: clamp(34px, 3.9vw, 56px); }
.gem .scrim { --soft-bg: #1f2430; }
.gem-note { min-height: 70px; }
.gem-note p { margin-top: 20px; font-size: 13.5px; line-height: 1.8; }
.gem-note b { margin-right: 10px; font-weight: 600; color: var(--fg); }
.gem-dot { width: 26px; height: 26px; margin: 0 4px; padding: 0; border: 0; border-radius: 50%; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255,255,255,.3); transition: box-shadow .2s, transform .2s; }
.gem-dot[aria-pressed='true'] { box-shadow: 0 0 0 2px #161a24, 0 0 0 4px #fff; }
.gem-dot:focus-visible { outline: 2px solid #fff; outline-offset: 5px; }
.gem-diamond { background: linear-gradient(135deg, #fff, #b9c6da 55%, #eef3fb); }
.gem-sapphire { background: linear-gradient(135deg, #6d9bff, #1b3fb5 60%, #3f74ee); }
.gem-ruby { background: linear-gradient(135deg, #ff7d8c, #b3122e 60%, #e93a55); }
.gem-emerald { background: linear-gradient(135deg, #7fe0a6, #0f7a48 60%, #2fb574); }
.gem-range { display: inline-flex; align-items: center; gap: 10px; padding: 0 8px; font: 500 13px/1 var(--sans); color: var(--fg-2); white-space: nowrap; }
.gem-range input { width: 104px; height: 34px; margin: 0; accent-color: #9fc3ff; cursor: pointer; }
@media (max-width: 760px) {
  .gem .hero-copy h1 { font-size: 26px; white-space: nowrap; }
  .gem .hero-copy h1 br, .gem-text { display: none; }
  .gem-note p { margin-top: 8px; font-size: 13px; }
  .gem-wide { display: none !important; }
  .gem .dock .seg { padding: 0 8px; flex: none; }
  .gem-dot { width: 24px; height: 24px; margin: 0 3px; }
}
`
