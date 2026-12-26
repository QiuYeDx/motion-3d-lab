import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, motion, useMotionValue, useSpring, type MotionValue } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { hexToRgb, useShaderMaterial } from './glsl'

/*
 * 光柱首屏 — a beam of light lands on the top edge of a product window. The window is ordinary HTML; the shader only
 * needs to know where its edge is (measured every frame), so any screenshot or live UI can take its place. The mist is
 * noise carried by a stagnation-point flow: down the beam, then out to both sides, then over the ends of the window.
 */

const frag = /* glsl */ `
precision highp float;
uniform vec2 uRes;      // css px
uniform float uDpr, uTime, uBeam, uPulse, uHit, uOn;
uniform vec3 uEdge;     // x0, x1, y (css px, y down)
uniform vec3 uTint, uHot;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s;
}
// mist above the edge, q = offset from the landing point (x right, y up). The flow is x' = kx, y' = -ky, so the noise is
// looked up where the air was a moment ago; two copies half a cycle apart hide the reset
float mist(vec2 q) {
  float s = 0.0;
  for (int i = 0; i < 2; i++) {
    float ph = fract(uTime * 0.11 + 0.5 * float(i));
    float e = exp(ph * 1.1 - 0.45);
    vec2 from = vec2(q.x / e, (q.y + 30.0) * e) * 0.0105;
    from += 0.55 * vec2(vn(from * 1.7 + uTime * 0.1), vn(from * 1.7 + 40.0 - uTime * 0.08));
    s += fbm(from + float(i) * 31.7 + floor(uTime * 0.11 + 0.5 * float(i)) * 5.1) * (1.0 - abs(ph * 2.0 - 1.0));
  }
  return s;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  float up = uEdge.z - p.y;
  float dx = p.x - uBeam;
  float ax = abs(dx);
  float hw = 0.5 * (uEdge.y - uEdge.x);
  vec3 col = vec3(0.0);
  float over = max(uEdge.x - p.x, p.x - uEdge.y);
  // the window itself covers whatever is drawn under it; past its corners the light fades instead of stopping
  float above = up > 0.0 ? 1.0 : exp(up / 60.0);
  float power = uOn * (1.0 + uHit * 0.7);

  // the beam itself: a hot thread in ever wider and fainter sleeves
  float reach = 0.42 + 0.58 * exp(-max(up, 0.0) / (uEdge.z * 0.62));
  float w = 1.0 + 0.6 * exp(-max(up, 0.0) / 40.0);
  float thread = 1.0 / (1.0 + pow(ax / (1.5 * w), 2.6));
  float flick = 0.95 + 0.05 * sin(uTime * 7.0) * sin(uTime * 3.1);
  vec3 beam = uHot * thread * 1.25 + uTint * (exp(-ax / 9.0) * 0.62 + exp(-ax / 38.0) * 0.26 + exp(-ax / 150.0) * 0.11);
  col += beam * reach * above * power * flick;
  // a pulse on its way down
  float py = mix(-160.0, uEdge.z, uPulse) - p.y;
  float bead = step(0.0, py) * exp(-py / 120.0) * smoothstep(0.0, 6.0, py) * step(0.001, uPulse) * step(uPulse, 0.999) * above;
  col += (uHot * exp(-ax / 4.0) * 1.6 + uTint * exp(-ax / 34.0) * 0.9) * bead;

  // light spilling along the edge
  float along = exp(-pow(ax / (hw * 0.62), 1.4));
  float inside = smoothstep(uEdge.x - 1.0, uEdge.x + 40.0, p.x) * (1.0 - smoothstep(uEdge.y - 40.0, uEdge.y + 1.0, p.x));
  float flat_ = length(vec2(dx * 0.2, up * 1.15));
  col += uTint * exp(-flat_ / 24.0) * 0.95 * power * above;
  col += uHot * exp(-length(vec2(dx * 0.075, up)) / 3.6) * 1.1 * power * above * inside;
  float ring = exp(-pow((ax - (1.0 - uHit) * hw * 1.15) / 46.0, 2.0)) * uHit * step(0.01, uHit);
  col += (uTint + uHot * 0.4) * ring * exp(-max(up, 0.0) / 16.0) * above * inside * 1.2;

  // mist: s runs along the surface of the window (over the corner and down its side), d is the height above it
  float side = p.x < uBeam ? uBeam - uEdge.x : uEdge.y - uBeam;
  vec2 q = vec2(over, up) + 16.0;
  float d = max(length(max(q, 0.0)) - 16.0, 0.0); // rounded corner, radius 16
  float run = min(ax, side) + (over > 0.0 ? max(-up, 0.0) : 0.0);
  float body = exp(-d / (40.0 + 85.0 * exp(-run / 150.0))) * exp(-pow(run / (hw * 0.78), 1.25));
  if (body > 0.003) {
    float m = smoothstep(0.24, 0.74, mist(vec2(sign(dx) * run, d)));
    col += (uTint * 1.25 + uHot * 0.42 * exp(-run / 110.0)) * m * body * 1.7 * power;
  }

  // dust in the light
  vec2 g = vec2(p.x, p.y + uTime * 14.0) / 26.0;
  vec2 id = floor(g);
  float r = h21(id);
  vec2 c = vec2(0.2 + 0.6 * h21(id + 3.7), 0.2 + 0.6 * h21(id + 9.1));
  c.x += 0.18 * sin(uTime * (0.4 + r) + r * 40.0);
  float mote = smoothstep(0.075 * r, 0.0, length(fract(g) - c)) * step(0.72, r);
  col += uHot * mote * (exp(-ax / 92.0) * reach + 0.5 * exp(-length(vec2(dx * 0.32, up)) / 60.0)) * above * power * (0.4 + 0.6 * sin(uTime * 2.0 + r * 80.0));

  // night behind it all
  vec2 v = p / uRes;
  vec3 bg = mix(vec3(0.017, 0.022, 0.042), vec3(0.027, 0.034, 0.062), smoothstep(0.0, 1.0, v.y));
  bg += uTint * 0.05 * exp(-length((p - vec2(uBeam, uEdge.z)) / vec2(uRes.x * 0.42, 420.0)));
  col = bg + col;
  col = 1.0 - exp(-col * 1.25);
  col += (h21(gl_FragCoord.xy + fract(uTime)) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}`

type Tone = 'blue' | 'amber' | 'mint' | 'rose'
const TONES: Record<Tone, { label: string; tint: string; hot: string }> = {
  blue: { label: '冰蓝', tint: '#2f7bff', hot: '#e4f0ff' },
  amber: { label: '琥珀', tint: '#ff7a1c', hot: '#fff0d6' },
  mint: { label: '薄荷', tint: '#0fbf8a', hot: '#dcfff2' },
  rose: { label: '玫红', tint: '#ff2f74', hot: '#ffe4ee' },
}

type Shared = { edge: [number, number, number]; pulse: number; hit: number; on: number }

function Beam({ shared, beam, tone }: { shared: React.RefObject<Shared>; beam: MotionValue<number>; tone: Tone }) {
  const { size, viewport } = useThree()
  const mat = useShaderMaterial(() => ({
    uniforms: {
      uRes: { value: new THREE.Vector2() },
      uDpr: { value: 1 },
      uTime: { value: 0 },
      uBeam: { value: 0 },
      uPulse: { value: 0 },
      uHit: { value: 0 },
      uOn: { value: 0 },
      uEdge: { value: new THREE.Vector3() },
      uTint: { value: new THREE.Vector3(...hexToRgb(TONES[tone].tint)) },
      uHot: { value: new THREE.Vector3(...hexToRgb(TONES[tone].hot)) },
    },
    vertexShader: 'void main() { gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
    fragmentShader: frag,
    depthTest: false,
    depthWrite: false,
  }))
  const goal = useRef({ tint: new THREE.Vector3(), hot: new THREE.Vector3() })
  goal.current.tint.set(...hexToRgb(TONES[tone].tint))
  goal.current.hot.set(...hexToRgb(TONES[tone].hot))
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const u = mat.uniforms
    const s = shared.current
    u.uRes.value.set(size.width, size.height)
    u.uDpr.value = viewport.dpr
    u.uTime.value += dt
    u.uBeam.value = beam.get()
    u.uPulse.value = s.pulse
    u.uHit.value = s.hit
    s.on += (1 - s.on) * (1 - Math.exp(-dt * 1.8))
    u.uOn.value = POSTER ? 1 : s.on
    u.uEdge.value.set(...s.edge)
    const k = 1 - Math.exp(-dt * 4)
    u.uTint.value.lerp(goal.current.tint, k)
    u.uHot.value.lerp(goal.current.hot, k)
  })
  return (
    <mesh frustumCulled={false} material={mat}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}

type Row = { id: number; what: string; branch: string; who: string; at: number }
const QUEUE: [string, string, string][] = [
  ['结账页少了一步', 'checkout/one-step', '阿桔'],
  ['搜索能认拼音了', 'search/pinyin', '小满'],
  ['首页换了新开场', 'home/hero', '老周'],
  ['修好深色模式的边线', 'fix/dark-border', '阿桔'],
  ['图片加载快了一半', 'perf/images', '豆子'],
  ['订单可以批量导出', 'orders/export', '小满'],
  ['帮助文档补全接口', 'docs/api', '老周'],
]
const START: Row[] = [
  { id: -1, what: '支付超时会自动重试', branch: 'pay/retry', who: '豆子', at: -3 * 60e3 },
  { id: -2, what: '新用户引导改成三步', branch: 'onboarding/v3', who: '小满', at: -26 * 60e3 },
  { id: -3, what: '通知支持静音时段', branch: 'notify/quiet', who: '老周', at: -74 * 60e3 },
  { id: -4, what: '表格列宽记住上次的', branch: 'table/width', who: '阿桔', at: -190 * 60e3 },
  { id: -5, what: '修好导入时的乱码', branch: 'fix/import', who: '豆子', at: -26 * 3600e3 },
]
const ago = (ms: number) => (ms < 50e3 ? '刚刚' : ms < 3600e3 ? `${Math.max(1, Math.round(ms / 60e3))} 分钟前` : ms < 86400e3 ? `${Math.round(ms / 3600e3)} 小时前` : '昨天')
const NAV = ['发布', '环境', '日志', '域名', '成员']

export default function LightBeam() {
  const [tone, setTone] = useState<Tone>('blue')
  const [rows, setRows] = useState(START)
  const [now, setNow] = useState(0)
  const [busy, setBusy] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const win = useRef<HTMLDivElement>(null)
  const shared = useRef<Shared>({ edge: [0, 0, 0], pulse: 0, hit: 0, on: 0 })
  const target = useMotionValue(0)
  const beam = useSpring(target, { stiffness: 70, damping: 18 })
  const t0 = useRef(performance.now())
  const count = useRef(0)
  const lastSend = useRef(performance.now())
  const running = useRef(false)

  // where the window's top edge is; the beam lands somewhere on its right half
  useEffect(() => {
    let raf = 0
    let want = 0.42
    let first = true
    const move = (e: PointerEvent) => (want = Math.max(-0.1, Math.min(0.86, (e.clientX / innerWidth) * 2 - 1)))
    addEventListener('pointermove', move)
    const tick = () => {
      const w = win.current!.getBoundingClientRect()
      const s = stage.current!.getBoundingClientRect()
      const x0 = w.left - s.left
      shared.current.edge = [x0, x0 + w.width, w.top - s.top]
      const small = s.width < 760
      const x = x0 + w.width * (0.5 + 0.5 * (POSTER ? 0.24 : small ? 0.7 + want * 0.1 : want))
      if (first) beam.jump(x)
      target.set(x)
      first = false
      win.current!.style.setProperty('--bx', `${(beam.get() - x0).toFixed(1)}px`)
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', move)
    }
  }, [beam, target])

  const send = useCallback(() => {
    if (running.current) return
    running.current = true
    lastSend.current = performance.now()
    setBusy(true)
    const s = shared.current
    const from = performance.now()
    let landed = false
    const step = () => {
      const t = (performance.now() - from) / 1000
      s.pulse = Math.min(1, (t / 0.55) ** 1.7)
      if (t > 0.55) {
        if (!landed) {
          landed = true
          const [what, branch, who] = QUEUE[count.current % QUEUE.length]
          const id = ++count.current
          const at = performance.now() - t0.current
          setNow(at)
          setRows((r) => [{ id, what, branch, who, at }, ...r].slice(0, 5))
        }
        s.hit = Math.max(0, 1 - (t - 0.55) / 1.1) ** 1.6
        s.pulse = 0
      }
      win.current?.style.setProperty('--hit', s.hit.toFixed(3))
      if (t < 1.7) requestAnimationFrame(step)
      else {
        s.hit = 0
        running.current = false
        setBusy(false)
      }
    }
    requestAnimationFrame(step)
  }, [])

  useEffect(() => {
    if (POSTER) return
    const id = setInterval(() => {
      setNow(performance.now() - t0.current)
      if (!document.hidden && performance.now() - lastSend.current > 6500) send()
    }, 1000)
    return () => clearInterval(id)
  }, [send])

  return (
    <div
      ref={stage}
      className="stage lbm"
      style={{ '--tint': TONES[tone].tint, '--hot': TONES[tone].hot } as React.CSSProperties}
      onClick={(e) => !(e.target as HTMLElement).closest('button, a') && send()}
    >
      <style>{css}</style>
      <Canvas className="lbm-gl" flat dpr={[1, 1.5]} gl={{ antialias: false }}>
        <Beam shared={shared} beam={beam} tone={tone} />
      </Canvas>
      <div className="overlay lbm-top">
        <div className="lbm-copy">
          <h1>写完就上线</h1>
          <p>推上代码，剩下的交给它：构建、检查、发布，平均 38 秒。光落下的地方，就是你的新版本。</p>
          <div className="hero-actions">
            <button className="btn primary" onClick={send}>
              发布一次
            </button>
          </div>
        </div>
      </div>
      <div ref={win} className="lbm-win">
        <div className="lbm-in">
          <aside>
            <b className="lbm-logo">
              <i />
              落点
            </b>
            {NAV.map((n, i) => (
              <span key={n} data-on={!i || undefined}>
                {n}
              </span>
            ))}
          </aside>
          <main>
            <header>
              <h2>发布记录</h2>
              <span className="lbm-state" data-busy={busy || undefined}>
                <i />
                {busy ? '正在发布' : '全部在线'}
              </span>
            </header>
            <ul>
              <AnimatePresence initial={false} mode="popLayout">
                {rows.map((r, i) => (
                  <motion.li
                    key={r.id}
                    layout
                    initial={{ opacity: 0, y: -34, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                  >
                    {r.id > 0 && i === 0 && <motion.u key={r.id} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 2.4 }} />}
                    <i className="lbm-dot" />
                    <b>{r.what}</b>
                    <code>{r.branch}</code>
                    <span>{r.who}</span>
                    <time>{ago(now - r.at)}</time>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </main>
        </div>
      </div>
      <div className="overlay lbm-ui">
        <div className="dock">
          <Seg<Tone> value={tone} onChange={setTone} items={(Object.keys(TONES) as Tone[]).map((k) => ({ value: k, label: TONES[k].label }))} />
        </div>
      </div>
    </div>
  )
}

const css = `
.lbm { background: #05070d; overflow: hidden; }
.lbm-gl { position: absolute !important; inset: 0; }
.lbm .overlay { pointer-events: none; }
.lbm-ui { z-index: 3; }
.lbm-copy { position: absolute; left: max(24px, calc(50% - 580px)); top: clamp(92px, 14vh, 150px); width: min(430px, calc(100% - 48px)); pointer-events: none; }
.lbm-copy .btn { pointer-events: auto; }
.lbm-copy h1 { margin: 0; font: 600 clamp(44px, 5.4vw, 76px)/1.05 var(--display); letter-spacing: -.035em; color: #f4f6fb; }
.lbm-copy p { margin: 18px 0 0; font-size: 16px; line-height: 1.75; color: rgba(226,232,246,.72); }
.lbm-win { --bx: 70%; --hit: 0; position: absolute; left: 50%; top: max(460px, 54vh); width: min(1160px, calc(100% - 48px)); height: 560px; margin-left: calc(min(1160px, 100% - 48px) / -2); border-radius: 16px; background: #0b0e17; box-shadow: 0 40px 120px 20px #05070d; }
/* the rim: a 1px ring that is only bright near the landing point */
.lbm-win::before { content: ''; position: absolute; inset: 0; z-index: 2; padding: 1px; border-radius: inherit; pointer-events: none;
  background: radial-gradient(calc(300px + var(--hit) * 500px) 130px at var(--bx) 0, var(--hot), color-mix(in srgb, var(--tint) 80%, transparent) 45%, transparent 100%), rgba(255,255,255,.09);
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
/* and what gets through the glass */
.lbm-win::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; transition: background .4s;
  background: radial-gradient(520px 210px at var(--bx) 0, color-mix(in srgb, var(--tint) calc(20% + var(--hit) * 22%), transparent), transparent 100%); }
.lbm-in { display: grid; grid-template-columns: 200px minmax(0, 1fr); height: 100%; font-size: 14px; color: #dfe5f3; }
.lbm-in aside { display: flex; flex-direction: column; gap: 2px; padding: 20px 14px; box-shadow: inset -1px 0 0 rgba(255,255,255,.07); }
.lbm-in aside span { height: 34px; padding: 0 10px; border-radius: 8px; line-height: 34px; color: rgba(214,222,240,.62); }
.lbm-in aside span[data-on] { background: rgba(255,255,255,.07); color: #f4f6fb; }
.lbm-logo { display: flex; align-items: center; gap: 9px; height: 28px; margin-bottom: 14px; padding: 0 10px; font-size: 15px; font-weight: 600; }
.lbm-logo i { width: 3px; height: 17px; border-radius: 2px; background: var(--hot); box-shadow: 0 0 12px 1px var(--tint); }
.lbm-in main { padding: 20px 26px; min-width: 0; }
.lbm-in header { display: flex; align-items: center; justify-content: space-between; height: 32px; margin-bottom: 14px; }
.lbm-in h2 { margin: 0; font-size: 17px; font-weight: 600; }
.lbm-state { display: inline-flex; align-items: center; gap: 8px; color: rgba(214,222,240,.7); font-size: 13px; }
.lbm-state i, .lbm-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: #35d08c; }
.lbm-state[data-busy] i { background: var(--hot); box-shadow: 0 0 10px 2px var(--tint); }
.lbm-in ul { position: relative; margin: 0; padding: 0; list-style: none; }
.lbm-in li { position: relative; display: grid; grid-template-columns: 7px minmax(0, 1.5fr) minmax(0, 1fr) 56px 84px; align-items: center; gap: 16px; height: 48px; padding: 0 12px; box-shadow: 0 -1px 0 rgba(255,255,255,.06); }
.lbm-in li u { position: absolute; inset: 0; background: linear-gradient(90deg, color-mix(in srgb, var(--tint) 34%, transparent), transparent 80%); }
.lbm-in li > :not(u) { position: relative; }
.lbm-in li b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lbm-in li code { font: 12.5px var(--mono); color: rgba(214,222,240,.56); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lbm-in li span, .lbm-in li time { font-size: 13px; color: rgba(214,222,240,.62); white-space: nowrap; }
.lbm-in li time { text-align: right; }
body.poster .lbm-win { top: 330px; width: 1010px; margin-left: -505px; }
@media (max-width: 760px) {
  .lbm-copy { top: 84px; }
  .lbm-copy h1 { font-size: 44px; }
  .lbm-copy p { width: 78%; font-size: 15px; }
  .lbm-win { top: 432px; width: calc(100% - 32px); margin-left: 0; left: 16px; }
  .lbm-in { grid-template-columns: minmax(0, 1fr); }
  .lbm-in aside { display: none; }
  .lbm-in main { padding: 16px 10px; }
  .lbm-in header { padding: 0 8px; }
  .lbm-in li { grid-template-columns: 7px minmax(0, 1fr) auto; gap: 12px; padding: 0 8px; }
  .lbm-in li code, .lbm-in li span { display: none; }
}
`
