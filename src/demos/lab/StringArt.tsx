import { Canvas, useFrame } from '@react-three/fiber'
import { AnimatePresence, motion, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useLook } from '../../lib/look'
import { INKS, LIMIT, NAILS, PICS, WIDTH, createSolver, fromFile, nailAt, paint, type Pic, type Solver, type Thread } from './stringCore'

/*
 * 绕线画 — the picture is nothing but one thread running between nails (four threads in the colour version). stringCore
 * works out the next line from the current nail; here every line is an instanced quad as wide as a real thread would be.
 * Dark threads multiply what is under them and white ones screen it, so no line has to be sorted.
 */

const R = 2.3 // radius of the nail ring
const MAXN = Math.max(...Object.values(LIMIT))
const THREADS: { value: Thread; label: string }[] = [
  { value: 'black', label: '黑线' },
  { value: 'white', label: '白线' },
  { value: 'cmyk', label: '四色线' },
]
const NOTE: Record<Thread, string> = {
  black: '线越密的地方越暗，整张画只有一根黑线',
  white: '黑板白线，反过来算：线越密的地方越亮',
  cmyk: '青、品红、黄、黑各一根，和印刷一样叠出颜色',
}

type Job = { pic: Pic; thread: Thread; key: number }
type Ctl = { want: Job; shown: number; goal: number | null; restart: boolean; solver: Solver | null }

const VERT = /* glsl */ `
uniform float uWidth, uPx;
uniform vec2 uRes;
attribute vec4 aEnds;
attribute vec3 aInk;
attribute float aRank;
uniform float uTip, uLast;
varying float vD, vHalf, vA;
varying vec3 vInk;
void main() {
  vec2 a = aEnds.xy, b = aEnds.zw;
  if (abs(aRank - uLast) < 0.5) b = mix(a, b, uTip);
  float z = 0.05 + 0.10 * fract(aRank * 0.000317);
  vec4 A = projectionMatrix * modelViewMatrix * vec4(a, z, 1.0);
  vec4 B = projectionMatrix * modelViewMatrix * vec4(b, z, 1.0);
  vec2 sa = A.xy / A.w * uRes * 0.5, sb = B.xy / B.w * uRes * 0.5;
  vec2 d = sb - sa;
  float l = max(length(d), 1e-4);
  vec2 n = vec2(-d.y, d.x) / l;
  vec4 P = position.x < 0.0 ? A : B;
  float w = uWidth * uPx / P.w;       // real width in pixels
  float W = max(w, 1.0);
  vHalf = (W + 1.0) * 0.5;
  vD = position.y * 2.0 * vHalf;
  vA = min(w, 1.0);
  P.xy += n * vD * 2.0 / uRes * P.w;
  vInk = aInk;
  gl_Position = P;
}`
const FRAG = /* glsl */ `
uniform float uScreen;
varying float vD, vHalf, vA;
varying vec3 vInk;
void main() {
  float a = clamp(vHalf - abs(vD), 0.0, 1.0) * vA;
  gl_FragColor = vec4(mix(1.0 - a * (1.0 - vInk), a * vInk, uScreen), 1.0);
}`

function Board({ ctl, look, onTick }: { ctl: Ctl; look: { x: MotionValue<number>; y: MotionValue<number> }; onTick: (n: number, s: Solver | null) => void }) {
  const g = useRef<THREE.Group>(null)
  const bob = useRef<THREE.Mesh>(null)
  const S = useMemo(() => {
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    geo.setAttribute('aEnds', new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 4), 4).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aInk', new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 3), 3).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('aRank', new THREE.InstancedBufferAttribute(Float32Array.from({ length: MAXN }, (_, i) => i), 1))
    geo.instanceCount = 0
    const mk = (screen: boolean) =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { uWidth: { value: 0 }, uPx: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) }, uTip: { value: 1 }, uLast: { value: -1 }, uScreen: { value: screen ? 1 : 0 } },
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: screen ? THREE.OneFactor : THREE.ZeroFactor,
        blendDst: screen ? THREE.OneMinusSrcColorFactor : THREE.SrcColorFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      })
    const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd2', roughness: 0.35, metalness: 0.55 })
    const nails = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.24, 8).rotateX(Math.PI / 2).translate(0, 0, 0.12), steel, NAILS)
    const heads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.017, 0.014, 12).rotateX(Math.PI / 2).translate(0, 0, 0.245), steel, NAILS)
    const m = new THREE.Matrix4()
    for (let i = 0; i < NAILS; i++) {
      const [x, y] = nailAt(i)
      m.makeTranslation(x * R, y * R, 0)
      nails.setMatrixAt(i, m)
      heads.setMatrixAt(i, m)
    }
    nails.castShadow = heads.castShadow = true
    return { geo, dark: mk(false), light: mk(true), nails, heads, face: new THREE.MeshStandardMaterial({ color: '#fbf9f4', roughness: 0.92 }), rim: new THREE.MeshStandardMaterial({ color: '#c58f5c', roughness: 0.6 }), written: 0, job: -1, speed: 1.5, away: false, sent: -1, rest: 0, col: new THREE.Color(), lines: null as THREE.Mesh | null }
  }, [])
  useEffect(() => () => void [S.geo, S.dark, S.light, S.face, S.rim, S.nails.geometry, S.heads.geometry].forEach((d) => d.dispose()), [S])
  const mesh = useRef<THREE.Mesh>(null)

  useFrame((st, raw) => {
    const dt = Math.min(raw, 1 / 30)
    const want = ctl.want
    // take the old picture off first: the thread runs back the way it came
    if (S.job !== want.key || ctl.restart) {
      if (ctl.shown > 0 && !POSTER) {
        ctl.shown = Math.max(0, ctl.shown - Math.max(30, ctl.shown * 7) * dt)
        if (ctl.shown < 1) ctl.shown = 0
      } else {
        if (S.job !== want.key) {
          ctl.solver = createSolver(want.pic, want.thread)
          S.written = 0
          S.job = want.key
        }
        ctl.restart = false
        ctl.goal = null
        S.speed = 1.6
      }
    }
    const sv = ctl.solver
    if (!sv) return
    const busy = S.job !== want.key || ctl.restart
    if (!busy) {
      sv.run(POSTER ? 4000 : 5)
      const e = S.geo.attributes.aEnds as THREE.InstancedBufferAttribute
      const k = S.geo.attributes.aInk as THREE.InstancedBufferAttribute
      if (S.written < sv.count) {
        const from = S.written
        for (let i = from; i < sv.count; i++) {
          const a = nailAt(sv.from[i])
          const b = nailAt(sv.to[i])
          e.setXYZW(i, a[0] * R, a[1] * R, b[0] * R, b[1] * R)
          k.setXYZ(i, ...INKS[want.thread][sv.ink[i]])
        }
        for (const [at, n] of [[e, 4], [k, 3]] as const) {
          at.clearUpdateRanges()
          at.addUpdateRange(from * n, (sv.count - from) * n)
          at.needsUpdate = true
        }
        S.written = sv.count
      }
      if (POSTER) ctl.shown = sv.count
      else if (ctl.goal !== null) {
        const to = Math.min(ctl.goal, sv.count)
        ctl.shown += (to - ctl.shown) * (1 - Math.exp(-dt * 12))
        if (Math.abs(to - ctl.shown) < 0.6) ctl.shown = to
      } else {
        // a few lines slow enough to follow, then faster and faster
        S.speed = Math.min(560, S.speed * Math.exp(dt * (S.speed < 5 ? 0.42 : 1.25)))
        ctl.shown = Math.min(sv.count, ctl.shown + S.speed * dt)
      }
    }
    const n = Math.ceil(ctl.shown)
    const tip = n ? ctl.shown - (n - 1) : 0
    S.geo.instanceCount = n
    // the material belongs to the lines on the board, not to the ones being asked for
    const screen = shownThread.current === 'white'
    if (!busy || ctl.shown === 0) shownThread.current = want.thread
    const mat = screen ? S.light : S.dark
    mesh.current!.material = mat
    const u = mat.uniforms
    const cam = st.camera as THREE.PerspectiveCamera
    const H = st.size.height * st.viewport.dpr
    u.uRes.value.set(st.size.width * st.viewport.dpr, H)
    u.uPx.value = H / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)))
    u.uWidth.value = WIDTH[shownThread.current] * R * 2
    u.uTip.value = tip
    u.uLast.value = n - 1
    S.face.color.lerp(S.col.set(want.thread === 'white' ? '#15161b' : '#fbf9f4'), 1 - Math.exp(-dt * 4))
    // the bobbin at the end of the thread, while it is slow enough to see
    const b = bob.current!
    const showBob = n > 0 && n <= sv.count && S.speed < 60 && ctl.goal === null && !busy && !POSTER
    b.scale.setScalar(THREE.MathUtils.damp(b.scale.x, showBob ? 1 : 0.0001, 9, dt))
    if (n > 0 && n <= S.written) {
      const e = S.geo.attributes.aEnds
      b.position.set(THREE.MathUtils.lerp(e.getX(n - 1), e.getZ(n - 1), tip), THREE.MathUtils.lerp(e.getY(n - 1), e.getW(n - 1), tip), 0.2)
    }
    const shown = Math.round(ctl.shown)
    if (shown !== S.sent) {
      S.sent = shown
      onTick(shown, sv)
    }
    const mobile = st.size.width < 760
    g.current!.rotation.set(0.06 + look.y.get() * 0.2, look.x.get() * 0.34 - (mobile || POSTER ? 0 : 0.08), 0)
    const aspect = st.size.width / st.size.height
    cam.position.set(0, 0, POSTER ? 12.2 : mobile ? Math.max(12.4, 5.25 / (0.4617 * aspect)) : 13.1 * Math.max(1, 1.5 / aspect))
    cam.lookAt(0, 0, 0)
    cam.setViewOffset(st.size.width, st.size.height, mobile || POSTER ? 0 : -0.145 * st.size.width, mobile && !POSTER ? 0.13 * st.size.height : 0, st.size.width, st.size.height)
  })
  const shownThread = useRef<Thread>(ctl.want.thread)
  return (
    <group ref={g}>
      <mesh material={S.rim} position-z={-0.13} rotation-x={Math.PI / 2} castShadow>
        <cylinderGeometry args={[R + 0.2, R + 0.2, 0.24, 160]} />
      </mesh>
      <mesh material={S.face} position-z={0} receiveShadow>
        <circleGeometry args={[R + 0.165, 160]} />
      </mesh>
      <primitive object={S.nails} />
      <primitive object={S.heads} />
      <mesh ref={mesh} geometry={S.geo} material={S.dark} frustumCulled={false} renderOrder={3} />
      <mesh ref={bob} castShadow>
        <sphereGeometry args={[0.055, 24, 18]} />
        <meshStandardMaterial color="#e8573d" roughness={0.4} />
      </mesh>
    </group>
  )
}

const nf = (n: number) => n.toLocaleString('en-US')

export default function StringArt() {
  const look = useLook({ stiffness: 50, damping: 15, wander: 0.5 })
  const pics = useMemo(() => PICS.map((p) => ({ ...p, ...paint(p.draw) })), [])
  const first = 0
  const [id, setId] = useState(PICS[first].id)
  const [thread, setThread] = useState<Thread>(PICS[first].thread)
  const [mine, setMine] = useState<{ pic: Pic; url: string } | null>(null)
  const [ui, setUi] = useState({ n: 0, total: 0, m: 0, done: false })
  const touched = useRef(false)
  const ctl = useMemo<Ctl>(() => ({ want: { pic: pics[first].pic, thread: pics[first].thread, key: 0 }, shown: 0, goal: null, restart: false, solver: null }), [pics, first])
  const file = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState('')

  const go = (pic: Pic, t: Thread) => {
    ctl.want = { pic, thread: t, key: ctl.want.key + 1 }
    setThread(t)
  }
  const pick = (k: string) => {
    const p = pics.find((x) => x.id === k)!
    setId(k)
    go(p.pic, p.thread)
  }
  const take = async (f?: File) => {
    if (!f) return
    touched.current = true
    try {
      const m = await fromFile(f)
      setMine(m)
      setId('mine')
      setErr('')
      go(m.pic, thread)
    } catch {
      setErr('这个文件读不出来，换一张 JPG 或 PNG 试试')
    }
  }
  // left alone, it moves on to the next picture a while after finishing
  const finished = ui.done && ui.n >= ui.total && ui.total > 0
  useEffect(() => {
    if (!finished || touched.current || POSTER) return
    const t = setTimeout(() => {
      const i = pics.findIndex((p) => p.id === id)
      pick(pics[(i + 1) % pics.length].id)
    }, 7000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, id])

  const save = () => {
    const s = ctl.solver
    if (!s) return
    const names = { black: ['黑'], white: ['白'], cmyk: ['青', '品红', '黄', '黑'] }[ctl.want.thread]
    let out = `绕线画钉序\n钉子：${NAILS} 颗，均匀钉成一圈，最上面是 1 号，顺时针数\n圆板直径按 60 厘米算，线粗约 ${(600 * WIDTH[ctl.want.thread]).toFixed(2)} 毫米\n`
    names.forEach((c, k) => {
      const seq: string[] = []
      let last = -1
      for (let i = 0; i < s.count; i++) {
        if (s.ink[i] !== k) continue
        if (s.from[i] !== last) seq.push(String(s.from[i] + 1))
        seq.push(String(s.to[i] + 1))
        last = s.to[i]
      }
      out += `\n${c}线，共 ${seq.length} 站\n${seq.join(' ')}\n`
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([out], { type: 'text/plain;charset=utf-8' }))
    a.download = '绕线画钉序.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className="stage sta" onDragOver={(e) => e.preventDefault()} onDrop={(e) => (e.preventDefault(), void take(e.dataTransfer.files[0]))}>
      <style>{css}</style>
      <Canvas flat shadows="percentage" dpr={[1, 2]} camera={{ fov: 26, near: 1, far: 60 }} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={1.55} />
        <directionalLight position={[-3.4, 4.6, 6]} intensity={1.9} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0004} shadow-radius={3} />
        <Board ctl={ctl} look={look} onTick={(n, s) => setUi({ n, total: s?.count ?? 0, m: s?.metres[Math.min(n, s.count)] ?? 0, done: !!s?.done })} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            一根线，
            <br />
            拉出一张脸
          </h1>
          <p className="sta-text">{NAILS} 颗钉子围成一圈。每到一颗钉子，就把剩下的都试一遍，挑最该变深的那条直线拉过去，然后接着挑。</p>
          <div className="sta-num">
            <b>{nf(ui.n)}</b>
            <span>
              条线
              <br />
              用线 {ui.m >= 1000 ? `${(ui.m / 1000).toFixed(2)} 公里` : `${Math.round(ui.m)} 米`}
            </span>
          </div>
          <div className="sta-note">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={err || thread} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
                {err || NOTE[thread]}
              </motion.p>
            </AnimatePresence>
          </div>
        </motion.div>
        <div className="sta-pics">
          {[...pics, ...(mine ? [{ id: 'mine', label: '你的照片', url: mine.url }] : [])].map((p) => (
            <button
              key={p.id}
              aria-pressed={id === p.id}
              onClick={() => {
                touched.current = true
                if (p.id === 'mine') {
                  setId('mine')
                  go(mine!.pic, thread)
                } else pick(p.id)
              }}
            >
              <img src={p.url} alt="" />
              <span>{p.label}</span>
            </button>
          ))}
          <button onClick={() => file.current!.click()}>
            <i aria-hidden>+</i>
            <span>{mine ? '再换一张' : '用你的照片'}</span>
          </button>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => (void take(e.target.files?.[0]), (e.target.value = ''))} />
        </div>
        <div className="dock">
          <Seg
            items={THREADS}
            value={thread}
            onChange={(t) => {
              touched.current = true
              go(ctl.want.pic, t)
            }}
          />
          <span className="dock-sep" />
          <label className="sta-range">
            <span>线数</span>
            <input
              type="range"
              min={0}
              max={Math.max(1, ui.total)}
              value={Math.min(ui.n, ui.total)}
              onChange={(e) => {
                touched.current = true
                ctl.goal = +e.target.value
              }}
            />
          </label>
          <button
            className="seg"
            onClick={() => {
              touched.current = true
              ctl.restart = true
            }}
          >
            <span>重绕</span>
          </button>
          <button className="seg sta-save" onClick={save} disabled={!ui.done}>
            <span>下载钉序</span>
          </button>
        </div>
        {look.canTilt ? (
          <button className="hint sta-tilt" onClick={look.enableTilt}>
            倾斜手机来看
          </button>
        ) : (
          <p className="hint">移动鼠标转动画板</p>
        )}
      </div>
    </div>
  )
}

const css = `
.sta { background: radial-gradient(120% 90% at 66% 42%, #f8f5ef 0%, #e9e4da 60%, #dcd5c8 100%); --soft-bg: #f1ede5; }
.sta canvas { display: block; touch-action: none; }
.sta .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.sta-num { display: flex; align-items: flex-end; gap: 12px; margin-top: 30px; }
.sta-num b { font: 600 52px/0.9 var(--display); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; min-width: 3.1ch; }
.sta-num span { font-size: 13px; line-height: 1.5; color: var(--fg-2); font-variant-numeric: tabular-nums; }
.sta-note { min-height: 40px; }
.sta-note p { margin-top: 16px; font-size: 13.5px; color: var(--fg); }
.sta-pics { position: absolute; right: 28px; top: 50%; transform: translateY(-50%); display: grid; gap: 14px; }
.sta-pics button { display: grid; justify-items: center; gap: 6px; padding: 0; border: 0; background: none; cursor: pointer; font: 500 12px/1.2 var(--sans); color: var(--fg-2); }
.sta-pics img, .sta-pics i { width: 58px; height: 58px; border-radius: 50%; display: grid; place-items: center; box-shadow: 0 0 0 1px rgba(29,28,26,.12); transition: box-shadow .2s, transform .2s; }
.sta-pics i { font: 300 26px/1 var(--sans); font-style: normal; background: rgba(255,255,255,.5); color: var(--fg); }
.sta-pics button:hover img, .sta-pics button:hover i { transform: scale(1.05); }
.sta-pics button[aria-pressed='true'] { color: var(--fg); }
.sta-pics button[aria-pressed='true'] img { box-shadow: 0 0 0 2px #f1ede5, 0 0 0 4px #1d1c1a; }
.sta-pics button:focus-visible { outline: 2px solid #1d1c1a; outline-offset: 4px; border-radius: 10px; }
.sta-range { display: flex; align-items: center; gap: 10px; padding: 0 8px 0 10px; font: 500 13px/1 var(--sans); color: var(--fg-2); white-space: nowrap; }
.sta-range input { width: 170px; accent-color: #1d1c1a; }
.sta-save:disabled { opacity: .45; }
button.sta-tilt { border: 0; background: var(--glass); padding: 9px 14px; border-radius: 999px; }
@media (max-width: 1100px) { .sta-pics { right: 16px; } }
@media (max-width: 760px) {
  .sta .hero-copy h1 { font-size: 30px; }
  .sta .hero-copy h1 br, .sta-text, .sta-note { display: none; }
  .sta-num { margin-top: 12px; }
  .sta-num b { font-size: 38px; }
  .sta-pics { left: 0; right: 0; top: 62px; transform: none; display: flex; justify-content: center; gap: 16px; }
  .sta-pics img, .sta-pics i { width: 44px; height: 44px; }
  .sta-pics span { font-size: 11px; }
  .sta-range span, .sta-save { display: none; }
  .sta-range input { width: 84px; }
  .sta .dock .seg { padding: 0 9px; }
}
`
