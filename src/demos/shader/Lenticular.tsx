import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, animate, motion, useMotionValue, type MotionValue } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useLook, type Look } from '../../lib/look'
import { useScreenWarmup } from '../iso/isoWarmup'
import { FRAMES, buildArt } from './lenticularArt'

/*
 * 光栅卡 — a sheet of thin cylindrical lenses glued over a print that has many pictures sliced into strips. Each lens
 * shows you exactly one strip of what lies under it, and which one depends only on the angle you look from. The shader
 * does that literally, per lens and per pixel, with the true view vector: tilt the card and the picture turns over in
 * bands, because its left and right edge are not seen from the same angle.
 */

const W = 3
const H = 4.2
const CARDS = [
  { key: 0, t: '立体', name: '太空猫', d: '五层画各印了二十几个角度。左右偏一偏，远的往一边走，近的往另一边走，猫就浮起来了。', bg: ['#f1e9fb', '#cdbdf0'] },
  { key: 1, t: '变图', name: '早安晚安', d: '只印两张。偏过一个角度，整条街就从中午翻到半夜，中间会有一小段两张叠在一起。', bg: ['#eaf4f8', '#bcd9e6'] },
  { key: 2, t: '动画', name: '荷花', d: '十二帧排成一排，手腕一转就是一段动画：花开，太阳升起，蜻蜓落下来。', bg: ['#fdeee6', '#f3c9b8'] },
]

const VERT = /* glsl */ `
uniform vec3 uEye;   // camera in card space
varying vec2 vP;
varying vec3 vV;
void main() { vP = position.xy; vV = uEye - position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

const HEAD = /* glsl */ `
precision highp float;
uniform float uN, uPeel;
varying vec2 vP;
varying vec3 vV;
const vec2 SZ = vec2(${W.toFixed(1)}, ${H.toFixed(1)});
float card(vec2 p) { vec2 q = abs(p) - SZ * 0.5 + 0.16; return length(max(q, 0.0)) - 0.16 + min(max(q.x, q.y), 0.0); }`

const PRINT = HEAD + /* glsl */ `
uniform int uMode;
uniform sampler2D uA, uB, uC, uD, uE;
vec4 over(vec4 b, vec4 t) { return vec4(mix(b.rgb, t.rgb, t.a), 1.0); }
vec4 tap(sampler2D t, vec2 uv, vec2 dx, vec2 dy) { return textureGrad(t, uv, dx, dy); }
// the picture printed for view v (0 … 1)
vec3 view(float v, vec2 uv, vec2 dx, vec2 dy) {
  if (uMode == 0) {
    float k = v - 0.5;
    vec2 z = (uv - 0.5) * 0.86 + 0.5; dx *= 0.86; dy *= 0.86;
    vec4 c = tap(uA, z + vec2(k * 0.13, 0.0), dx, dy);
    vec4 s = tap(uB, z + vec2(k * 0.085, 0.0), dx, dy); c = over(c, s);
    s = tap(uC, z + vec2(k * 0.03, 0.0), dx, dy); c = over(c, s);
    // the cat drops a shadow on whatever is behind it
    float sh = tap(uD, z + vec2(k * 0.0 - 0.028, 0.03), dx * 6.0, dy * 6.0).a;
    c.rgb *= 1.0 - 0.28 * sh;
    s = tap(uD, z - vec2(k * 0.05, 0.0), dx, dy); c = over(c, s);
    s = tap(uE, z - vec2(k * 0.12, 0.0), dx, dy); c = over(c, s);
    return c.rgb;
  }
  if (uMode == 1) return mix(tap(uA, uv, dx, dy).rgb, tap(uB, uv, dx, dy).rgb, smoothstep(0.46, 0.54, v));
  float f = clamp(v, 0.0, 0.9999) * ${FRAMES.toFixed(1)};
  float a = floor(f), m = smoothstep(0.86, 1.0, fract(f)) * step(a, ${(FRAMES - 1.5).toFixed(1)});
  vec2 g = vec2(0.25, 1.0 / 3.0);
  vec2 q = clamp(uv, 0.004, 0.996);
  vec3 c0 = tap(uA, (vec2(mod(a, 4.0), 2.0 - floor(a / 4.0)) + q) * g, dx * g, dy * g).rgb;
  a += 1.0;
  vec3 c1 = tap(uA, (vec2(mod(a, 4.0), 2.0 - floor(a / 4.0)) + q) * g, dx * g, dy * g).rgb;
  return mix(c0, c1, m);
}
void main() {
  float d = card(vP), e = fwidth(d);
  if (d > e) discard;
  vec2 uv = vP / SZ + 0.5;
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  float x = uv.x * uN, s = fract(x), fw = fwidth(x);
  // one lens has one colour across: horizontally the picture is only as sharp as the lenses are narrow
  vec2 at = vec2((floor(x) + 0.5) / uN, uv.y);
  at.x = mix(at.x, uv.x, smoothstep(0.35, 0.8, fw));
  float v = 0.5 + vV.x / vV.z * 1.02;
  float edge = -0.5 * SZ.x + uPeel * SZ.x * 0.46;
  vec3 col;
  if (vP.x > edge) {
    col = view(clamp(v, 0.0, 1.0), at, dx, dy);
  } else {
    // bare print: the strips themselves, left to right, mirrored under every lens
    float k = uMode == 0 ? 10.0 : uMode == 1 ? 2.0 : 12.0;
    col = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float q = fract(x + (float(i) - 1.5) * 0.25 * fw);
      col += view((floor((1.0 - q) * k) + 0.5) / k, at, dx, dy) * 0.25;
    }
    col *= 0.97 - 0.07 * smoothstep(0.35, 0.5, abs(s - 0.5)) * (1.0 - smoothstep(0.1, 0.3, fw));
    col *= 1.0 - 0.3 * exp(-(edge - vP.x) * 16.0);   // shadow of the lifted sheet
  }
  gl_FragColor = vec4(col, 1.0 - smoothstep(-e, 0.0, d));
}`

const LENS = HEAD + /* glsl */ `
uniform vec3 uLight, uLight2;
uniform float uOver;
void main() {
  float d = card(vP), e = fwidth(d);
  if (d > e) discard;
  float x = (vP.x / SZ.x + 0.5) * uN, s = fract(x) - 0.5, fw = fwidth(x);
  vec3 V = normalize(vV);
  // across a lens the normal sweeps ±33°; when lenses get smaller than a pixel only the average glint is left
  float fine = smoothstep(0.25, 0.6, fw);
  vec3 n = normalize(vec3(s * 1.3, 0.0, 1.0));
  vec3 h1 = normalize(uLight + V), h2 = normalize(uLight2 + V);
  float along = exp(-pow(h1.y, 2.0) * 60.0), along2 = exp(-pow(h2.y, 2.0) * 160.0);
  float g1 = mix(pow(max(dot(n, h1), 0.0), 240.0) * 1.5, 0.16, fine) * along * step(abs(h1.x), 0.55);
  float g2 = mix(pow(max(dot(n, h2), 0.0), 240.0) * 1.5, 0.16, fine) * along2 * step(abs(h2.x), 0.55);
  float fres = pow(1.0 - V.z, 4.0);
  float rib = (1.0 - fine) * smoothstep(0.36, 0.5, abs(s));
  float rim = smoothstep(-0.035, -0.005, d);
  // where the sheet hangs over the edge of the card it is just a piece of clear plastic
  float off = uPeel * SZ.x * 0.46;
  float bare = smoothstep(0.0, 0.02, vP.x + off - SZ.x * 0.5) * uOver;
  float a = g1 * 0.75 + g2 * 0.6 + fres * 0.5 + rim * 0.35 + bare * 0.2;
  float dark = rib * (0.2 + bare * 0.12);
  float o = clamp(a + dark, 0.0, 1.0);
  gl_FragColor = vec4(vec3(1.0) * (a / max(o, 0.001)), o * (1.0 - smoothstep(-e, 0.0, d)));
}`

const SHADE = HEAD + /* glsl */ `
uniform float uBlur, uA;
void main() {
  float d = card(vP * 1.0);
  gl_FragColor = vec4(0.13, 0.08, 0.24, uA * (1.0 - smoothstep(-uBlur, uBlur, d)));
}`

function Cards({ look, pick, onPick, lenses, peel }: { look: Look; pick: number; onPick: (i: number) => void; lenses: MotionValue<number>; peel: MotionValue<number> }) {
  useScreenWarmup()
  const size = useThree((s) => s.size)
  const root = useRef<THREE.Group>(null)
  const groups = useRef<(THREE.Group | null)[]>([])
  const S = useMemo(() => {
    const art = buildArt()
    const blank = art.layers[0]
    const maps = [art.layers, [...art.flip, blank, blank, blank], [art.frames, blank, blank, blank, blank]]
    const plane = new THREE.PlaneGeometry(W, H)
    const big = new THREE.PlaneGeometry(W * 1.6, H * 1.6)
    const shape = new THREE.Shape()
    const r = 0.16
    shape.moveTo(-W / 2 + r, -H / 2)
    shape.lineTo(W / 2 - r, -H / 2).absarc(W / 2 - r, -H / 2 + r, r, -Math.PI / 2, 0, false)
    shape.lineTo(W / 2, H / 2 - r).absarc(W / 2 - r, H / 2 - r, r, 0, Math.PI / 2, false)
    shape.lineTo(-W / 2 + r, H / 2).absarc(-W / 2 + r, H / 2 - r, r, Math.PI / 2, Math.PI, false)
    shape.lineTo(-W / 2, -H / 2 + r).absarc(-W / 2 + r, -H / 2 + r, r, Math.PI, Math.PI * 1.5, false)
    const cards = CARDS.map((_, i) => {
      const u = { uEye: { value: new THREE.Vector3(0, 0, 9) }, uN: { value: 120 }, uPeel: { value: 0 } }
      const m = maps[i]
      return {
        u,
        print: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: PRINT, transparent: true, uniforms: { ...u, uMode: { value: i }, uA: { value: m[0] }, uB: { value: m[1] }, uC: { value: m[2] }, uD: { value: m[3] }, uE: { value: m[4] } } }),
        lens: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: LENS, transparent: true, depthWrite: false, uniforms: { uN: u.uN, uPeel: u.uPeel, uEye: { value: new THREE.Vector3(0, 0, 9) }, uLight: { value: new THREE.Vector3() }, uLight2: { value: new THREE.Vector3() }, uOver: { value: 1 } } }),
        shade: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SHADE, transparent: true, depthWrite: false, uniforms: { ...u, uBlur: { value: 0.5 }, uA: { value: 0.3 } } }),
        pos: new THREE.Vector4(i - 0, 0, -2, 0),
        lift: 0,
        sheet: null as THREE.Mesh | null,
      }
    })
    return {
      cards,
      plane,
      big,
      body: new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.052),
      paper: new THREE.MeshBasicMaterial({ color: '#f7f4ff' }),
      q: new THREE.Quaternion(),
      l: [new THREE.Vector3(-0.35, 0.62, 0.8).normalize(), new THREE.Vector3(0.6, -0.12, 0.8).normalize()],
      ready: false,
    }
  }, [])
  useFrame(({ camera }, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const cam = camera as THREE.PerspectiveCamera
    const phone = size.width < 760
    const aspect = size.width / size.height
    const p = peel.get()
    const dist = (POSTER ? 11.6 : 12.4) * Math.max(1, (phone ? 0.72 : 1.5) / aspect) * (1 - p * 0.13)
    cam.position.set(0, 0, dist)
    cam.setViewOffset(size.width, size.height, phone || POSTER ? 0 : -0.19 * size.width, phone ? 0.15 * size.height : POSTER ? 0 : 0.015 * size.height, size.width, size.height)
    const lx = look.x.get()
    const ly = look.y.get()
    const k = S.ready ? 1 - Math.exp(-dt * 6) : 1
    S.ready = true
    S.cards.forEach((c, i) => {
      const g = groups.current[i]!
      const rel = ((i - pick + 4) % 3) - 1 // −1 left, 0 front, 1 right
      const front = rel === 0
      const spread = phone ? 1.15 : 1.95
      const to = front ? [0, 0, 0, 0] : [rel * spread, 0.18, -2.1, -rel * 0.09]
      c.pos.x += (to[0] - c.pos.x) * k
      c.pos.y += (to[1] - c.pos.y) * k
      c.pos.z += (to[2] - c.pos.z) * k
      c.pos.w += (to[3] - c.pos.w) * k
      const mine = front ? p : 0
      g.position.set(c.pos.x - mine * 0.5, c.pos.y, c.pos.z)
      g.rotation.set(ly * 0.2, lx * 0.43 - rel * 0.1, c.pos.w)
      g.updateMatrixWorld()
      c.u.uN.value = lenses.get()
      c.u.uPeel.value += (mine - c.u.uPeel.value) * (S.ready ? 0.35 : 1)
      c.u.uEye.value.copy(cam.position)
      g.worldToLocal(c.u.uEye.value)
      const s = c.sheet!
      const off = c.u.uPeel.value
      s.position.set(off * W * 0.46, off * 0.12, 0.012 + Math.sin(Math.min(1, off * 1.4) * Math.PI * 0.5) * 0.28)
      s.rotation.y = off * 0.1
      s.updateMatrixWorld()
      const L = c.lens.uniforms
      L.uEye.value.copy(cam.position)
      s.worldToLocal(L.uEye.value)
      s.getWorldQuaternion(S.q).invert()
      L.uLight.value.copy(S.l[0]).applyQuaternion(S.q)
      L.uLight2.value.copy(S.l[1]).applyQuaternion(S.q)
    })
  }, -1)
  return (
    <group ref={root}>
      {S.cards.map((c, i) => {
        const rel = ((i - pick + 4) % 3) - 1
        const o = rel === 0 ? 10 : 0
        return (
          <group key={i} ref={(g) => void (groups.current[i] = g)}>
            <mesh geometry={S.big} material={c.shade} position={[0.16, -0.32, -0.35]} renderOrder={o} />
            <mesh geometry={S.body} material={S.paper} renderOrder={o + 1} />
            <mesh
              geometry={S.plane}
              material={c.print}
              renderOrder={o + 2}
              onClick={(e) => {
                e.stopPropagation()
                onPick(i)
              }}
            />
            <mesh ref={(m) => void (c.sheet = m)} geometry={S.plane} material={c.lens} renderOrder={o + 3} raycast={() => null} />
          </group>
        )
      })}
    </group>
  )
}

const FINE = 118

export default function Lenticular() {
  const look = useLook({ poster: [-0.2, 0.12], wander: 0.85 })
  const [pick, setPick] = useState(0)
  const [open, setOpen] = useState(false)
  const [n, setN] = useState(FINE)
  const lenses = useMotionValue(FINE)
  const peel = useMotionValue(0)
  const toggle = () => {
    const to = !open
    setOpen(to)
    animate(peel, to ? 1 : 0, { type: 'spring', stiffness: 60, damping: 15 })
    // coarse lenses make the strips wide enough to see with the naked eye
    const m = to ? 34 : FINE
    setN(m)
    animate(lenses, m, { duration: 0.9, ease: [0.3, 0, 0.2, 1] })
  }
  const c = CARDS[pick]
  return (
    <div className="stage len" style={{ '--soft-bg': c.bg[0] } as React.CSSProperties}>
      <style>{css}</style>
      <AnimatePresence initial={false}>
        <motion.div key={pick} className="len-bg" style={{ background: `radial-gradient(90% 90% at 66% 40%, ${c.bg[0]} 0%, ${c.bg[1]} 100%)` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />
      </AnimatePresence>
      <Canvas flat linear dpr={[1, 2]} camera={{ fov: 30, near: 1, far: 60 }} gl={{ antialias: true, alpha: true }}>
        <Cards look={look} pick={pick} onPick={setPick} lenses={lenses} peel={peel} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            换个角度，
            <br />
            换一张画
          </h1>
          <div className="len-text">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={open ? 'open' : pick} initial={{ opacity: 0, y: 10, filter: 'blur(5px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -8, filter: 'blur(5px)' }} transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}>
                {open ? '镜片底下的印刷品就是这样：几张画切成细条，按顺序轮流排。一根柱镜盖住一组，从哪边看，就只放大哪一条。' : c.d}
              </motion.p>
            </AnimatePresence>
          </div>
          <label className="len-n">
            <span>镜片</span>
            <em>粗</em>
            <input
              type="range"
              min={18}
              max={150}
              value={n}
              onChange={(e) => {
                setN(+e.target.value)
                lenses.stop()
                lenses.set(+e.target.value)
              }}
            />
            <em>细</em>
            <b>{n} 根</b>
          </label>
        </motion.div>
        <div className="dock">
          {look.canTilt && (
            <button className="seg" onClick={look.enableTilt}>
              <span>倾斜手机来看</span>
            </button>
          )}
          <Seg items={CARDS.map((k) => ({ value: k.key, label: k.t }))} value={pick} onChange={setPick} />
          <span className="dock-sep" />
          <button className="seg" aria-pressed={open} onClick={toggle}>
            <span>{open ? '盖回镜片' : '揭开镜片'}</span>
          </button>
        </div>
        <p className="hint">移动鼠标转动卡片 · 点后面的卡片换一张</p>
      </div>
    </div>
  )
}

const css = `
.len { background: #e9e4f2; }
.len-bg { position: absolute; inset: 0; }
.len canvas { display: block; }
.len .hero-copy { width: min(390px, calc(100% - 48px)); pointer-events: none; }
.len .hero-copy h1 { font-size: clamp(40px, 5vw, 70px); }
.len-text { position: relative; min-height: 116px; }
.len-n { pointer-events: auto; display: flex; align-items: center; gap: 10px; margin-top: 18px; font-size: 13px; color: var(--fg-2); }
.len-n span { color: var(--fg); font-weight: 500; margin-right: 4px; }
.len-n b { font: 500 12px/1 var(--mono); min-width: 52px; }
.len-n input { width: 150px; accent-color: #6a4be0; }
@media (max-width: 760px) {
  .len .hero-copy h1 { font-size: 34px; }
  .len .hero-copy h1 br { display: none; }
  .len-text { min-height: 84px; }
  .len-text p { margin-top: 10px; font-size: 14px; line-height: 1.6; }
  .len-n { margin-top: 8px; }
  .len .dock .seg { flex: none; padding: 0 11px; }
}
`
