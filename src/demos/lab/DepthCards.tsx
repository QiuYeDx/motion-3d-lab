import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from 'motion/react'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { POSTER } from '../../lib/iso'

/*
 * 景深卡片 — no WebGL: each card is a window onto a little stage of flat SVG layers. Layers behind the glass are clipped
 * by the card and slide with the viewing angle, the farther the more; a few things stand in front of the frame on
 * their own translateZ and lean out over its edge. One pointer lights the whole row, so every card, shadow and rim
 * answers it together; with nobody there, the light wanders by itself.
 */

const ease = [0.23, 1, 0.32, 1] as const
type View = { x: MotionValue<number>; y: MotionValue<number> }
const ViewCtx = createContext<View | null>(null)

/** a layer behind the glass: depth 0 = on the glass, 1 = the far wall */
function Back({ depth, children }: { depth: number; children: ReactNode }) {
  const v = useContext(ViewCtx)!
  const x = useTransform(v.x, (k) => k * depth * 46)
  const y = useTransform(v.y, (k) => k * depth * 34)
  return (
    <motion.div className="dc-back" style={{ x, y }}>
      <svg viewBox="-60 -60 440 580" preserveAspectRatio="xMidYMid slice" aria-hidden>
        {children}
      </svg>
    </motion.div>
  )
}

/** something in front of the frame, `z` px towards the viewer, with its own soft shadow on the card */
function Front({ z, className, children }: { z: number; className: string; children: ReactNode }) {
  const v = useContext(ViewCtx)!
  const sx = useTransform(v.x, (k) => k * z * 0.55)
  const sy = useTransform(v.y, (k) => k * z * 0.4 + z * 0.22)
  return (
    <div className={`dc-front ${className}`}>
      <motion.div className="dc-cast" style={{ x: sx, y: sy }} aria-hidden>
        {children}
      </motion.div>
      <div className="dc-pop" style={{ transform: `translateZ(${z}px)` }}>
        {children}
      </div>
    </div>
  )
}

function Card({ i, n, light, tone, title, sub, back, front }: { i: number; n: number; light: View; tone: string; title: string; sub: string; back: ReactNode; front: ReactNode }) {
  const [on, setOn] = useState(false)
  // each card sees the light from its own place in the row
  const place = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
  const rx = useTransform(light.y, (v) => v * -9)
  const ry = useTransform(light.x, (v) => (v - place * 0.45) * 13)
  const rotateX = useSpring(rx, { stiffness: 120, damping: 17, mass: 0.7 })
  const rotateY = useSpring(ry, { stiffness: 120, damping: 17, mass: 0.7 })
  const lift = useSpring(on ? 46 : 0, { stiffness: 220, damping: 20 })
  useEffect(() => lift.set(on ? 46 : 0), [lift, on])
  // what the layers get: −1 … 1, taken from the sprung angle so that everything moves as one piece
  const x = useTransform(rotateY, (v) => -v / 13)
  const y = useTransform(rotateX, (v) => v / 9)
  const glare = useTransform([rotateX, rotateY], ([a, b]: number[]) => `linear-gradient(${115 + b * 2.2}deg, rgba(255,255,255,0) ${30 + b * 1.6 + a}%, rgba(255,255,255,.16) ${44 + b * 1.6 + a}%, rgba(255,255,255,0) ${58 + b * 1.6 + a}%)`)
  const rim = useTransform([rotateX, rotateY], ([a, b]: number[]) => `linear-gradient(${180 + Math.atan2(-b, a + 5) * 57.3}deg, rgba(255,255,255,.75), rgba(255,255,255,.08) 45%, rgba(255,255,255,.03))`)
  const shadow = useTransform([rotateX, rotateY, lift], ([a, b, l]: number[]) => `${(-b * 2.2).toFixed(1)}px ${(38 + a * 2 + l * 0.5).toFixed(1)}px ${(70 + l).toFixed(0)}px -24px rgba(0,0,0,.72)`)
  return (
    <motion.div className="dc-wrap" initial={POSTER ? false : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.12 + i * 0.1, ease }}>
      <motion.article
        className="dc-card"
        style={{ rotateX, rotateY, z: lift, boxShadow: shadow, background: tone }}
        onPointerEnter={() => setOn(true)}
        onPointerLeave={() => setOn(false)}
      >
        <ViewCtx.Provider value={{ x, y }}>
          <div className="dc-window">
            {back}
            <div className="dc-shade" />
            <motion.div className="dc-glare" style={{ background: glare }} />
          </div>
          <motion.div className="dc-rim" style={{ background: rim }} />
          {front}
          <div className="dc-text">
            <h3>{title}</h3>
            <p>{sub}</p>
          </div>
        </ViewCtx.Provider>
      </motion.article>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ scenes (window is x 0…320, y 0…460; drawn 60 px beyond on all sides) */

const hash = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453
  return v - Math.floor(v)
}
/** a ridge line from left to right, closed at the bottom */
const ridge = (y: number, amp: number, seed: number, step = 44) => {
  let d = `M-60 520 L-60 ${y}`
  for (let x = -60, k = 0; x <= 380; x += step, k++) d += ` L${x + step / 2} ${(y - amp * (0.35 + 0.65 * hash(seed + k))).toFixed(1)} L${x + step} ${(y - amp * 0.28 * hash(seed + k + 50)).toFixed(1)}`
  return `${d} L380 520 Z`
}
const swell = (y: number, amp: number, phase: number) => {
  let d = `M-60 520 L-60 ${y}`
  for (let x = -60; x <= 380; x += 10) d += ` L${x} ${(y + Math.sin(x * 0.0165 + phase) * amp + Math.sin(x * 0.034 + phase * 2) * amp * 0.3).toFixed(1)}`
  return `${d} L380 520 Z`
}

const night = {
  back: (
    <>
      <Back depth={1}>
        <defs>
          <linearGradient id="dcN" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#131138" />
            <stop offset=".55" stopColor="#4a3a93" />
            <stop offset=".8" stopColor="#e07a8f" />
          </linearGradient>
          <radialGradient id="dcM">
            <stop offset="0" stopColor="#fff6d8" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff6d8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="-60" y="-60" width="440" height="580" fill="url(#dcN)" />
        {Array.from({ length: 70 }, (_, i) => (
          <circle key={i} cx={-50 + hash(i) * 420} cy={-50 + hash(i + 99) * 300} r={0.5 + hash(i + 7) * 1.3} fill="#fff" opacity={0.35 + hash(i + 31) * 0.6} />
        ))}
      </Back>
      <Back depth={0.86}>
        <circle cx="222" cy="104" r="92" fill="url(#dcM)" />
        <circle cx="222" cy="104" r="40" fill="#fff3cf" />
        <circle cx="209" cy="95" r="7" fill="#ecd9a8" />
        <circle cx="233" cy="117" r="10" fill="#ecd9a8" />
        <circle cx="234" cy="88" r="4.5" fill="#ecd9a8" />
      </Back>
      <Back depth={0.68}>
        <path d={ridge(292, 96, 3)} fill="#6a4c9c" />
      </Back>
      <Back depth={0.5}>
        <path d={ridge(332, 84, 21, 52)} fill="#46347c" />
      </Back>
      <Back depth={0.32}>
        <path d={swell(360, 9, 1)} fill="#2c2358" />
        {Array.from({ length: 13 }, (_, i) => {
          const x = -40 + i * 33 + hash(i) * 12
          const h = 30 + hash(i + 5) * 34
          return <path key={i} d={`M${x} 368 l${h * 0.24} 0 l${-h * 0.12} ${-h} Z M${x + h * 0.03} ${368 - h * 0.35} l${h * 0.18} 0 l${-h * 0.09} ${-h * 0.75} Z`} fill="#241c4a" />
        })}
      </Back>
      <Back depth={0.12}>
        <path d={swell(404, 12, 3.4)} fill="#171233" />
        <path d="M238 402 v-24 l17 -14 l17 14 v24 Z" fill="#0f0b26" />
        <rect x="249" y="383" width="11" height="11" fill="#ffd27a" />
      </Back>
    </>
  ),
  front: (
    <Front z={74} className="dc-balloon">
      <svg viewBox="0 0 130 180" aria-hidden>
        <path d="M65 4 C28 4 8 32 8 62 C8 92 40 112 50 128 H80 C90 112 122 92 122 62 C122 32 102 4 65 4 Z" fill="#ff6a4d" />
        <path d="M65 4 C48 4 38 32 38 62 C38 92 52 112 57 128 H73 C78 112 92 92 92 62 C92 32 82 4 65 4 Z" fill="#ffd9a8" />
        <path d="M65 4 C60 4 57 32 57 62 C57 92 61 112 62 128 H68 C69 112 73 92 73 62 C73 32 70 4 65 4 Z" fill="#ff6a4d" />
        <path d="M22 34 C30 16 46 8 60 6 C40 14 28 30 24 50 Z" fill="#fff" opacity=".35" />
        <path d="M52 128 L56 148 M78 128 L74 148" stroke="#6b3a2a" strokeWidth="2" />
        <rect x="53" y="147" width="24" height="18" rx="4" fill="#9a5a36" />
        <rect x="53" y="147" width="24" height="5" rx="2" fill="#c98650" />
      </svg>
    </Front>
  ),
}

const fish = (x: number, y: number, s: number, c: string) => <path key={`${x}${y}`} d={`M${x} ${y} q${10 * s} ${-8 * s} ${22 * s} 0 l${8 * s} ${-6 * s} v${12 * s} l${-8 * s} ${-6 * s} q${-12 * s} ${8 * s} ${-22 * s} 0 Z`} fill={c} />
const sea = {
  back: (
    <>
      <Back depth={1}>
        <defs>
          <linearGradient id="dcS" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7fe3e0" />
            <stop offset=".35" stopColor="#1f9bb0" />
            <stop offset="1" stopColor="#07304f" />
          </linearGradient>
          <linearGradient id="dcR" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".42" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="-60" y="-60" width="440" height="580" fill="url(#dcS)" />
      </Back>
      <Back depth={0.88}>
        {[
          [20, 40],
          [92, 26],
          [150, 58],
          [246, 34],
        ].map(([x, w]) => (
          <path key={x} d={`M${x} -60 h${w} l70 400 h${-w - 70} Z`} fill="url(#dcR)" />
        ))}
      </Back>
      <Back depth={0.72}>
        <path d={ridge(400, 110, 61, 70)} fill="#125a78" />
        {Array.from({ length: 15 }, (_, i) => fish(24 + hash(i) * 150, 140 + hash(i + 9) * 90, 0.36 + hash(i + 4) * 0.24, '#bdf3ea'))}
      </Back>
      <Back depth={0.5}>
        <path d={ridge(424, 96, 88, 64)} fill="#0c4563" />
        {[
          [36, 1],
          [300, -1],
        ].map(([x, d]) => (
          <path key={x} d={`M${x} 440 q${-16 * d} -60 ${4 * d} -110 q${18 * d} -50 ${-4 * d} -96`} stroke="#1f8f7f" strokeWidth="9" strokeLinecap="round" fill="none" />
        ))}
      </Back>
      <Back depth={0.28}>
        <path d={swell(404, 12, 2)} fill="#083450" />
        {[
          [214, '#ff7f6a'],
          [178, '#ffb45c'],
          [262, '#ff7fa8'],
        ].map(([x, c]) => (
          <g key={x} stroke={c as string} strokeWidth="8" strokeLinecap="round" fill="none">
            <path d={`M${x} 410 v-34 M${x} 392 l-15 -20 v-14 M${x} 386 l15 -17 v-18 M${x} 376 l-5 -26`} />
          </g>
        ))}
      </Back>
      <Back depth={0.08}>
        <path d={swell(436, 10, 5)} fill="#041f36" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={30 + hash(i + 3) * 270} cy={60 + hash(i + 13) * 330} r={2 + hash(i + 8) * 5} fill="none" stroke="#dffcff" strokeWidth="1.4" opacity=".7" />
        ))}
      </Back>
    </>
  ),
  front: (
    <Front z={82} className="dc-whale">
      <svg viewBox="0 0 250 130" aria-hidden>
        <path d="M14 66 C18 26 74 10 122 18 C160 24 184 46 204 52 C212 40 214 24 234 16 C240 34 234 48 224 56 C236 58 246 68 246 82 C228 84 214 78 206 68 C188 96 150 114 104 112 C54 110 10 98 14 66 Z" fill="#2f6fc0" />
        <path d="M18 76 C40 92 92 96 142 88 C128 104 108 112 92 111 C50 109 20 98 18 76 Z" fill="#dff1f6" />
        <path d="M34 90 C60 98 96 100 126 95 M42 97 C64 104 90 105 112 102" stroke="#9cc6d8" strokeWidth="2" fill="none" />
        <path d="M96 82 C100 104 116 122 138 124 C138 106 126 88 114 80 Z" fill="#245a9e" />
        <circle cx="52" cy="66" r="4.6" fill="#0d2238" />
        <circle cx="50.6" cy="64.6" r="1.5" fill="#fff" />
        <path d="M40 40 C64 22 106 18 136 28 C108 24 70 30 48 46 Z" fill="#fff" opacity=".22" />
      </svg>
    </Front>
  ),
}

const camel = (x: number, y: number, s: number) => (
  <g key={x} transform={`translate(${x} ${y}) scale(${s})`} fill="#6b2f24">
    <path d="M0 0 C2 -14 10 -15 13 -7 C17 -18 27 -18 29 -6 C33 -5 35 -9 38 -20 L46 -22 L47 -18 L41 -16 C40 -6 38 0 34 3 L34 20 H31 L30 6 H8 L7 20 H4 L3 6 C1 5 0 3 0 0 Z" />
    <path d="M10 -10 h20 v8 h-20 Z" fill="#e9b04a" />
  </g>
)
const dune = {
  back: (
    <>
      <Back depth={1}>
        <defs>
          <linearGradient id="dcD" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f3865f" />
            <stop offset=".6" stopColor="#ffd59a" />
          </linearGradient>
        </defs>
        <rect x="-60" y="-60" width="440" height="580" fill="url(#dcD)" />
      </Back>
      <Back depth={0.9}>
        <circle cx="112" cy="150" r="86" fill="#ffe9bd" opacity=".45" />
        <circle cx="112" cy="150" r="58" fill="#fff4d6" />
      </Back>
      <Back depth={0.74}>
        <path d="M150 300 L212 206 L282 300 Z" fill="#dd8a5a" />
        <path d="M212 206 L282 300 H236 Z" fill="#b9623f" />
        <path d="M60 300 L98 244 L142 300 Z" fill="#e39a66" />
        <path d="M98 244 L142 300 H112 Z" fill="#c06d47" />
        <path d={swell(300, 8, 0.6)} fill="#eba267" />
      </Back>
      <Back depth={0.52}>
        <path d={swell(330, 17, 2.4)} fill="#dc8350" />
        {camel(120, 318, 0.92)}
        {camel(172, 326, 0.92)}
        {camel(224, 331, 0.92)}
      </Back>
      <Back depth={0.3}>
        <path d={swell(366, 20, 4.4)} fill="#b85c3a" />
      </Back>
      <Back depth={0.08}>
        <path d={swell(418, 16, 0.4)} fill="#7c3628" />
        {[
          [262, 1],
          [286, 0.72],
        ].map(([x, s]) => (
          <path key={x} d={`M${x} 424 v${-58 * s} M${x} ${424 - 26 * s} h${-13 * s} v${-16 * s} M${x} ${424 - 34 * s} h${13 * s} v${-14 * s}`} stroke="#3f6a4c" strokeWidth={9 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Back>
    </>
  ),
  front: (
    <Front z={78} className="dc-kite">
      <svg viewBox="0 0 150 210" aria-hidden>
        <path d="M78 96 C60 128 104 142 82 170 C70 186 84 198 78 208" stroke="#fff3dc" strokeWidth="2.4" fill="none" />
        {[
          [78, 124, 20],
          [92, 150, -24],
          [78, 180, 16],
        ].map(([x, y, r]) => (
          <path key={y} d="M-11 -6 L0 0 L-11 6 Z M11 -6 L0 0 L11 6 Z" transform={`translate(${x} ${y}) rotate(${r})`} fill="#2aa7a0" />
        ))}
        <path d="M78 4 L28 50 L78 98 Z" fill="#2aa7a0" />
        <path d="M78 4 L124 46 L78 98 Z" fill="#157d7c" />
        <path d="M78 4 L78 98 L52 74 Z" fill="#ffd05a" />
        <path d="M78 4 L78 98 L102 70 Z" fill="#f0a93a" />
        <path d="M28 50 L124 46 M78 4 V98" stroke="#fff3dc" strokeWidth="1.8" />
      </svg>
    </Front>
  ),
}

/* ------------------------------------------------------------------ page */

export default function DepthCards() {
  const stage = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()
  const x = useMotionValue(POSTER ? 0.35 : 0)
  const y = useMotionValue(POSTER ? -0.3 : 0)
  const last = useRef(-1e9)
  // the glow behind the cards sits where the light is
  const gx = useTransform(useSpring(x, { stiffness: 60, damping: 20 }), (v) => `${50 + v * 38}%`)
  const gy = useTransform(useSpring(y, { stiffness: 60, damping: 20 }), (v) => `${50 + v * 34}%`)

  useEffect(() => {
    if (POSTER || still) return
    let raf = 0
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      if (performance.now() - last.current < 2400) return
      x.set(x.get() + (Math.sin(t * 0.00055) * 0.85 - x.get()) * 0.03)
      y.set(y.get() + (Math.sin(t * 0.00083 + 1) * 0.6 - y.get()) * 0.03)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [x, y, still])

  const light = { x, y }
  const cards = [
    { title: '夜航', sub: '月亮在最远处，几乎不动', tone: '#1b1740', ...night },
    { title: '深潜', sub: '鲸鱼游到了画框外面', tone: '#07304f', ...sea },
    { title: '驼铃', sub: '近处的沙丘滑得最快', tone: '#8a3f2c', ...dune },
  ]
  return (
    <div
      ref={stage}
      className="stage dc-stage"
      onPointerMove={(e) => {
        const r = stage.current!.getBoundingClientRect()
        last.current = performance.now()
        x.set(((e.clientX - r.left) / r.width) * 2 - 1)
        y.set(((e.clientY - r.top) / r.height) * 2 - 1)
      }}
    >
      <style>{css}</style>
      {/* the glow is larger than the page and follows the pointer: clipped here, or it would make the stage scroll */}
      <div className="dc-air" aria-hidden>
        <motion.div className="dc-glow" style={{ left: gx, top: gy }} />
      </div>
      <div className="dc-row">
        {cards.map((c, i) => (
          <Card key={c.title} i={i} n={cards.length} light={light} {...c} />
        ))}
      </div>
      <motion.header className="dc-head" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3, ease }}>
        <h1>一张卡片，六层纵深</h1>
        <p>全是平面图形，越靠里的层挪得越多，有几样站到了画框外面。</p>
      </motion.header>
      <p className="hint">移动指针换个角度看</p>
    </div>
  )
}

const css = `
.dc-stage { user-select: none; -webkit-user-select: none; overflow: hidden auto; background: #101018; color: var(--fg); display: flex; flex-direction: column; justify-content: center; align-items: center; gap: clamp(26px, 4.6vh, 48px); padding: 84px 24px 56px; }
.dc-air { position: absolute; inset: 0; overflow: clip; pointer-events: none; }
.dc-glow { position: absolute; width: 1100px; height: 1100px; margin: -550px 0 0 -550px; pointer-events: none; background: radial-gradient(closest-side, rgba(128, 118, 210, .30), rgba(128, 118, 210, 0)); }
.dc-head { position: relative; text-align: center; }
.dc-head h1 { margin: 0; font: 600 clamp(28px, 3.1vw, 44px)/1.1 var(--display); letter-spacing: -0.025em; }
.dc-head p { max-width: 520px; margin: 14px auto 0; font-size: 15px; line-height: 1.7; color: var(--fg-2); }
.dc-row { position: relative; display: flex; justify-content: center; gap: clamp(26px, 4vw, 64px); perspective: 1300px; transform-style: preserve-3d; }
.dc-wrap, .dc-card { transform-style: preserve-3d; }
.dc-card { --w: min(320px, 24vw, 40vh); position: relative; width: var(--w); height: calc(var(--w) * 1.4375); border-radius: calc(var(--w) * .085); }
.dc-window { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; }
.dc-back { position: absolute; inset: 0; }
.dc-back svg { position: absolute; left: -18.75%; top: -13.04%; width: 137.5%; height: 126.08%; display: block; }
.dc-shade { position: absolute; inset: auto 0 0; height: 46%; background: linear-gradient(transparent, rgba(8, 6, 18, .72)); }
.dc-glare { position: absolute; inset: 0; }
.dc-rim { position: absolute; inset: 0; border-radius: inherit; padding: 1.5px; pointer-events: none; -webkit-mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
.dc-front { position: absolute; transform-style: preserve-3d; pointer-events: none; }
.dc-front svg { display: block; width: 100%; height: auto; overflow: visible; }
.dc-pop { position: relative; }
.dc-cast { position: absolute; inset: 0; filter: brightness(0) blur(9px); opacity: .36; }
.dc-balloon { width: 40%; left: -13%; top: 15%; }
.dc-whale { width: 78%; right: -20%; top: 36%; }
.dc-kite { width: 46%; right: -15%; top: 5%; }
.dc-text { position: absolute; left: 8%; right: 8%; bottom: 6.5%; transform: translateZ(38px); }
.dc-text h3 { margin: 0; font: 600 clamp(20px, 1.9vw, 27px)/1.1 var(--display); color: #fff; }
.dc-text p { margin: 7px 0 0; font-size: 13px; line-height: 1.5; color: rgba(255, 255, 255, .78); }
@media (max-width: 760px) {
  .dc-stage { display: block; padding: 78px 0 60px; }
  .dc-head { padding: 0 24px; margin-top: 44px; }
  .dc-row { flex-direction: column; align-items: center; gap: 46px; }
  .dc-card { --w: min(270px, 70vw); }
  .dc-text h3 { font-size: 23px; }
}
`
