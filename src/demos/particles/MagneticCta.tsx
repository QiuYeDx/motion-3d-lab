import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { animate, AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { hexToRgb } from '../shader/glsl'

/*
 * 按钮引力 — thousands of short dashes that all know where the button is. At rest they point at it and a slow wave runs
 * through them; when the pointer comes near they run laps round its outline; a click throws them out and they come back
 * as a word. Everything is a function of time in the vertex shader, nothing is simulated or read back.
 */

const vert = /* glsl */ `
precision highp float;
attribute vec2 aHome;   // -0.5 … 0.5 of the screen
attribute vec4 aSeed;
attribute vec3 aWord;   // px from the centre of the word, z = 1 if it has a place in it
uniform vec2 uRes, uPill, uAt, uWordAt, uMouse;
uniform float uTime, uPull, uBurst, uShow;
uniform vec3 uC0, uC1, uC2, uC3;
varying vec2 vP;
varying vec3 vCol;
varying float vA;
varying vec2 vSize;
#define TAU 6.2831853

// a point on the outline of the button, grown by d, and the way along it
void pill(float u, float d, out vec2 p, out vec2 t) {
  float r = uPill.y * 0.5 + d;
  float l = uPill.x - uPill.y;
  float per = 2.0 * l + TAU * r;
  float s = fract(u) * per;
  float arc = 0.5 * TAU * r;
  if (s < l) { p = vec2(-l * 0.5 + s, r); t = vec2(1, 0); }
  else if ((s -= l) < arc) { float a = s / r; p = vec2(l * 0.5 + sin(a) * r, cos(a) * r); t = vec2(cos(a), -sin(a)); }
  else if ((s -= arc) < l) { p = vec2(l * 0.5 - s, -r); t = vec2(-1, 0); }
  else { float a = (s - l) / r; p = vec2(-l * 0.5 - sin(a) * r, -cos(a) * r); t = vec2(-cos(a), sin(a)); }
}
float io(float k) { k = clamp(k, 0.0, 1.0); return k * k * k * (k * (k * 6.0 - 15.0) + 10.0); }

void main() {
  vec2 home = aHome * (uRes + 60.0);
  float q = aSeed.x * TAU;
  home += vec2(sin(uTime * (0.25 + aSeed.y * 0.3) + q), cos(uTime * (0.2 + aSeed.z * 0.3) + q * 1.7)) * 9.0;
  vec2 toB = uAt - home;
  float far = length(toB * vec2(0.72, 1.0));
  vec2 dir = normalize(toB);
  // rest: point at the button, breathe in rings that close in on it, and lean away from the pointer
  float ring = 0.5 + 0.5 * sin(far * 0.0135 + uTime * 1.5 + aSeed.w * 0.7);
  vec2 fm = home - uMouse;
  float near = exp(-dot(fm, fm) / 16000.0);
  vec2 pos = home + normalize(fm + 0.001) * near * 26.0 + dir * ring * 7.0;
  float len = mix(2.5, 11.0, ring * ring) + near * 7.0;
  float wid = mix(2.2, 3.4, ring);
  float a = mix(0.28, 1.0, ring) ;
  // leave room for the words in the middle
  vec2 e = (home - uAt - vec2(0.0, 92.0)) / vec2(min(uRes.x * 0.5, 430.0), 225.0);
  float clear_ = smoothstep(0.75, 1.35, length(e));
  a *= mix(clear_, 1.0, uShow);

  // laps round the button
  float member = step(aSeed.w, 0.34);
  float join = io((uPull * 1.5 - aSeed.z * 0.5)) * member;
  vec2 op, ot;
  float gap = 12.0 + pow(aSeed.y, 2.0) * 46.0;
  pill(aSeed.x + uTime * mix(0.09, 0.035, aSeed.y), gap, op, ot);
  op += uAt;
  // they swing in rather than fly straight
  vec2 mid = vec2(-toB.y, toB.x) * 0.35 * sin(join * 3.14159);
  pos = mix(pos, op, join) + mid * member;
  dir = normalize(mix(dir, ot, join) + 0.0001);
  len = mix(len, 7.0 + 9.0 * (1.0 - aSeed.y), join);
  wid = mix(wid, 3.0, join);
  a = mix(a, 1.0 - aSeed.y * 0.45, join);

  // the click: out in all directions, falling a little, then into the word, then home again
  if (uBurst >= 0.0) {
    float t = uBurst;
    float ang = aSeed.x * TAU + aSeed.y;
    vec2 v = vec2(cos(ang), sin(ang) * 0.8 + 0.25);
    float reach = (0.18 + 0.62 * sqrt(aSeed.z)) * max(uRes.x, uRes.y * 1.1);
    float out_ = 1.0 - exp(-t * 3.4);
    vec2 bp = uAt + v * reach * out_ - vec2(0.0, 60.0 * t * t);
    float go = io(t / 0.16);
    vec2 bd = normalize(v * exp(-t * 3.4) * 4.0 + vec2(sin(t * 5.0 + q), cos(t * 6.0 + q * 2.0)) * 0.5);
    float form = io((t - 0.75 - aSeed.w * 0.5) / 1.0);
    float leave = io((t - 4.3 - aSeed.w * 0.6) / 1.3);
    vec2 wp = uWordAt + aWord.xy + vec2(sin(uTime * 1.3 + q), cos(uTime * 1.1 + q * 2.0)) * 0.9;
    vec2 rest = mix(bp, home, io((t - 1.0) / 1.6));
    vec2 tp = mix(rest, mix(bp, wp, form), aWord.z);
    vec2 rp = pos; vec2 rd = dir; float rl = len; float ra = a; float rw = wid;
    vec2 hop = mix(vec2(bd), vec2(cos(q * 3.0), sin(q * 3.0)), form);
    pos = mix(mix(rp, tp, go), rp, leave);
    dir = normalize(mix(mix(rd, hop, go), rd, leave) + 0.0001);
    len = mix(mix(rl, mix(6.0 + 26.0 * exp(-t * 3.0), aWord.z > 0.5 ? 3.0 : 5.0, form), go), rl, leave);
    wid = mix(mix(rw, mix(3.6, aWord.z > 0.5 ? 4.4 : 2.4, form), go), rw, leave);
    a = mix(mix(ra, mix(1.0, aWord.z > 0.5 ? 1.0 : 0.35, form), go), ra, leave);
  }

  // colour runs round the page, so neighbours belong together
  float h = fract(atan(home.y - uAt.y, home.x - uAt.x) / TAU + 0.12 + aSeed.y * 0.13 + uTime * 0.008);
  float k = h * 4.0;
  // in the word it runs from left to right instead
  float inWord = uBurst >= 0.0 ? aWord.z * io((uBurst - 0.9) / 1.0) * (1.0 - io((uBurst - 4.3) / 1.0)) : 0.0;
  float kw = clamp(aWord.x / min(uRes.x * 0.86, 900.0) + 0.5 + (aSeed.y - 0.5) * 0.16, 0.0, 1.0) * 3.0;
  vec3 c = k < 1.0 ? mix(uC0, uC1, smoothstep(0.3, 0.7, k)) : k < 2.0 ? mix(uC1, uC2, smoothstep(0.3, 0.7, k - 1.0)) : k < 3.0 ? mix(uC2, uC3, smoothstep(0.3, 0.7, k - 2.0)) : mix(uC3, uC0, smoothstep(0.3, 0.7, k - 3.0));
  vec3 cw = kw < 1.0 ? mix(uC0, uC1, kw) : kw < 2.0 ? mix(uC1, uC2, smoothstep(0.35, 0.65, kw - 1.0)) : mix(uC2, uC3, kw - 2.0);
  vCol = mix(c, cw, inWord);
  vA = a;
  vSize = vec2(len, wid);
  vec2 b = position.xy * (vec2(len, 0.0) + wid + 2.0);
  vP = b;
  vec2 w = pos + dir * b.x + vec2(-dir.y, dir.x) * b.y;
  gl_Position = vec4(w / (uRes * 0.5), 0.0, 1.0);
}`
const frag = /* glsl */ `
precision highp float;
uniform float uDpr;
varying vec2 vP;
varying vec3 vCol;
varying float vA;
varying vec2 vSize;
void main() {
  vec2 q = vec2(max(abs(vP.x) - vSize.x * 0.5, 0.0), vP.y);
  float d = length(q) - vSize.y * 0.5;
  float a = clamp(0.5 - d * uDpr, 0.0, 1.0) * vA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCol, a);
}`

type Tone = 'paper' | 'sea' | 'night'
const TONES: Record<Tone, { label: string; bg: string; fg: string; sub: string; btn: string; btnFg: string; c: [string, string, string, string] }> = {
  paper: { label: '彩纸', bg: '#fbfaf7', fg: '#1d1c1a', sub: '#57534c', btn: '#1d1c1a', btnFg: '#fff', c: ['#ff5a3c', '#ffb020', '#3f7bff', '#8a4dff'] },
  sea: { label: '海风', bg: '#eef6f6', fg: '#0f3440', sub: '#44636b', btn: '#0f5c6e', btnFg: '#fff', c: ['#0f8a94', '#3bb7a5', '#2a6fd6', '#74b8e8'] },
  night: { label: '夜色', bg: '#12131c', fg: '#f5f3ee', sub: '#a9aabb', btn: '#f5f3ee', btnFg: '#12131c', c: ['#ff7a59', '#ffd166', '#62b6ff', '#b18cff'] },
}

type Shared = { pull: number; want: number; at: [number, number]; pill: [number, number]; mouse: [number, number]; clicked: number; show: number }

/** points inside the letters, evenly spaced, in random order */
function letters(word: string, vw: number, vh: number, n: number) {
  const out = new Float32Array(n * 3)
  const text = word.trim() || '欢迎'
  const c = document.createElement('canvas')
  const w = (c.width = 1000)
  const h = (c.height = 420)
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const font = (s: number) => `800 ${s}px "PingFang SC", "Microsoft YaHei UI", "Inter", system-ui, sans-serif`
  g.font = font(300)
  const size = Math.min(330, (300 * 940) / g.measureText(text).width)
  g.font = font(size)
  g.fillText(text, w / 2, h / 2)
  const px = g.getImageData(0, 0, w, h).data
  let area = 0
  for (let i = 3; i < px.length; i += 16) if (px[i] > 128) area++
  const step = Math.sqrt((area * 4) / (n * 0.86))
  const pts: [number, number][] = []
  for (let j = 0, y = 0; y < h; y += step * 0.866, j++) for (let x = (j % 2) * step * 0.5; x < w; x += step) if (px[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 128) pts.push([x, y])
  for (let i = pts.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1))
    ;[pts[i], pts[k]] = [pts[k], pts[i]]
  }
  const s = Math.min((vw * 0.86) / g.measureText(text).width, (vh * 0.42) / size)
  for (let i = 0; i < Math.min(n, pts.length); i++) out.set([(pts[i][0] - w / 2) * s, (h / 2 - pts[i][1]) * s, 1], i * 3)
  return out
}

function Dashes({ shared, word, tone }: { shared: RefObject<Shared>; word: string; tone: Tone }) {
  const { size, viewport } = useThree()
  const n = size.width < 760 ? 3200 : 6400
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    geo.instanceCount = n
    const home = new Float32Array(n * 2)
    const seed = new Float32Array(n * 4)
    // a jittered low-discrepancy scatter: even without looking like a grid
    for (let i = 0; i < n; i++) {
      home[i * 2] = ((i + 0.5) * 0.7548776662) % 1 - 0.5
      home[i * 2 + 1] = ((i + 0.5) * 0.5698402909) % 1 - 0.5
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random()
    }
    geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 2))
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4))
    geo.setAttribute('aWord', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3))
    const v = () => ({ value: new THREE.Vector2() })
    const col = (i: number) => ({ value: new THREE.Vector3(...hexToRgb(TONES[tone].c[i])) })
    const mat = new THREE.ShaderMaterial({
      uniforms: { uRes: v(), uPill: v(), uAt: v(), uWordAt: v(), uMouse: { value: new THREE.Vector2(9999, 9999) }, uTime: { value: 3 }, uPull: { value: 0 }, uBurst: { value: -1 }, uShow: { value: 0 }, uDpr: { value: 1 }, uC0: col(0), uC1: col(1), uC2: col(2), uC3: col(3) },
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
    return { geo, mat }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  useEffect(() => {
    const a = geo.attributes.aWord as THREE.InstancedBufferAttribute
    a.copyArray(letters(word, size.width, size.height, n))
    a.needsUpdate = true
  }, [geo, word, size, n])
  const goal = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const u = mat.uniforms
    const s = shared.current
    u.uTime.value += dt
    s.pull += (s.want - s.pull) * (1 - Math.exp(-dt * (s.want ? 2.6 : 1.7)))
    u.uRes.value.set(size.width, size.height)
    u.uDpr.value = viewport.dpr
    u.uPill.value.set(...s.pill)
    u.uAt.value.set(...s.at)
    u.uWordAt.value.set(0, size.width < 760 ? 30 : 20)
    u.uMouse.value.lerp(goal.set(s.mouse[0], s.mouse[1], 0) as unknown as THREE.Vector2, Math.abs(u.uMouse.value.x) > 5000 ? 1 : 1 - Math.exp(-dt * 10))
    u.uPull.value = POSTER ? 1 : s.pull
    const t = s.clicked ? (performance.now() - s.clicked) / 1000 : -1
    if (t > 6.4) s.clicked = 0
    u.uBurst.value = s.clicked ? t : -1
    u.uShow.value = s.show
    const k = 1 - Math.exp(-dt * 5)
    ;[u.uC0, u.uC1, u.uC2, u.uC3].forEach((c, i) => c.value.lerp(goal.set(...hexToRgb(TONES[tone].c[i])), k))
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} />
}

export default function MagneticCta() {
  const [tone, setTone] = useState<Tone>('paper')
  const [word, setWord] = useState('欢迎')
  const [gone, setGone] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLSpanElement>(null)
  const shared = useRef<Shared>({ pull: 0, want: 0, at: [0, 0], pill: [200, 60], mouse: [9999, 9999], clicked: 0, show: 0 })
  const bx = useMotionValue(0)
  const by = useMotionValue(0)
  const sx = useSpring(bx, { stiffness: 220, damping: 16 })
  const sy = useSpring(by, { stiffness: 220, damping: 16 })
  const quiet = useRef(0)

  useEffect(() => {
    const s = shared.current
    quiet.current = performance.now() + 1200
    const move = (e: PointerEvent) => {
      const r = stage.current!.getBoundingClientRect()
      const b = slot.current!.getBoundingClientRect()
      s.mouse = [e.clientX - r.left - r.width / 2, r.height / 2 - (e.clientY - r.top)]
      const dx = e.clientX - (b.left + b.width / 2)
      const dy = e.clientY - (b.top + b.height / 2)
      const out = Math.hypot(Math.max(0, Math.abs(dx) - b.width / 2), Math.max(0, Math.abs(dy) - b.height / 2))
      s.want = out < 130 ? 1 : 0
      quiet.current = performance.now() + 5000
      const hold = out < 46 ? 1 : 0
      bx.set(dx * 0.22 * hold)
      by.set(dy * 0.28 * hold)
    }
    const leave = () => ((s.mouse = [9999, 9999]), (s.want = 0), bx.set(0), by.set(0))
    addEventListener('pointermove', move)
    document.addEventListener('pointerleave', leave)
    let raf = 0
    const tick = () => {
      const r = stage.current!.getBoundingClientRect()
      const b = slot.current!.getBoundingClientRect()
      s.at = [b.left + b.width / 2 - r.left - r.width / 2 + sx.get(), r.height / 2 - (b.top + b.height / 2 - r.top) - sy.get()]
      s.pill = [b.width, b.height]
      // nobody here: call them in now and then
      const idle = performance.now() - quiet.current
      if (idle > 0) s.want = idle % 8000 < 4600 ? 1 : 0
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
    }
  }, [bx, by, sx, sy])

  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const fire = () => {
    const s = shared.current
    if (s.clicked) return
    s.clicked = performance.now()
    quiet.current = performance.now() + 9000
    s.want = 0
    setGone(true)
    animate(0, 1, { duration: 0.5, onUpdate: (v) => (s.show = v) })
    timers.current.push(
      window.setTimeout(() => {
        setGone(false)
        animate(1, 0, { duration: 1.2, onUpdate: (v) => (s.show = v) })
      }, 5000),
    )
  }
  const T = TONES[tone]
  return (
    <div ref={stage} className="stage mct" data-night={tone === 'night' || undefined} style={{ '--bg': T.bg, '--fg': T.fg, '--fg-2': T.sub, '--b': T.btn, '--bf': T.btnFg } as React.CSSProperties}>
      <style>{css}</style>
      <Canvas flat dpr={[1, 2]} gl={{ antialias: false, alpha: true, premultipliedAlpha: true }}>
        <Dashes shared={shared} word={word} tone={tone} />
      </Canvas>
      <div className="mct-mid" data-gone={gone || undefined}>
        <h1>
          看到这儿了
          <br />
          就差点一下
        </h1>
        <p>不用绑卡，不用装东西，三十秒就能用上。</p>
        <span ref={slot} className="mct-slot">
          <motion.button className="mct-btn" style={{ x: sx, y: sy }} whileTap={{ scale: 0.94 }} onClick={fire}>
            免费开始
          </motion.button>
        </span>
      </div>
      <AnimatePresence>
        {gone && (
          <motion.p className="mct-after" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: 1.7, duration: 0.6 } }} exit={{ opacity: 0 }}>
            门已经开了，随便坐。
          </motion.p>
        )}
      </AnimatePresence>
      <div className="overlay">
        <div className="dock">
          <Seg<Tone> value={tone} onChange={setTone} items={(Object.keys(TONES) as Tone[]).map((k) => ({ value: k, label: TONES[k].label }))} />
          <span className="dock-sep" />
          <label className="mct-word">
            <span>炸开后拼成</span>
            <input value={word} maxLength={6} onChange={(e) => setWord(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && fire()} aria-label="拼成的字" />
          </label>
        </div>
      </div>
    </div>
  )
}

const css = `
.mct { overflow: hidden; background: var(--bg); color: var(--fg); transition: background .6s, color .6s; }
.mct[data-night] { --glass: rgba(60,62,84,.5); --glass-line: rgba(255,255,255,.1); }
.mct canvas { pointer-events: none; }
.mct-mid { position: absolute; left: 0; right: 0; top: 50%; display: flex; flex-direction: column; align-items: center; padding: 0 24px; transform: translateY(-52%); text-align: center; transition: opacity .35s; pointer-events: none; }
.mct-mid[data-gone] { opacity: 0; }
.mct-mid h1 { margin: 0; font: 600 clamp(42px, 5.6vw, 82px)/1.08 var(--display); letter-spacing: -.04em; }
.mct-mid p { margin: 20px 0 0; font-size: 17px; line-height: 1.6; color: var(--fg-2); }
.mct-slot { display: inline-block; margin-top: 84px; }
.mct-btn { display: block; height: 64px; padding: 0 44px; border: 0; border-radius: 32px; background: var(--b); color: var(--bf); font: 600 19px/1 var(--sans); cursor: pointer; pointer-events: auto; transition: background .4s, color .4s; }
.mct-mid[data-gone] .mct-btn { pointer-events: none; }
.mct-btn:focus-visible { outline: 3px solid color-mix(in srgb, var(--b) 45%, transparent); outline-offset: 4px; }
.mct-after { position: absolute; left: 0; right: 0; top: calc(50% + min(24vh, 190px)); margin: 0; text-align: center; font-size: 17px; color: var(--fg-2); }
.mct-word { display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 4px 0 12px; color: var(--fg-2); font: 500 13px/1 var(--sans); white-space: nowrap; }
.mct-word input { width: 92px; height: 28px; padding: 0 10px; border: 0; border-radius: 14px; outline: none; background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); font: 500 13px/28px var(--sans); }
.mct-word input:focus { box-shadow: 0 0 0 1.5px var(--fg); }
@media (max-width: 760px) {
  .mct-mid h1 { font-size: 40px; }
  .mct-mid p { font-size: 15px; }
  .mct-slot { margin-top: 64px; }
  .mct .seg { padding: 0 10px; }
  .mct-word { gap: 8px; padding-left: 6px; }
  .mct-word input { width: 72px; font-size: 16px; }
}
`
