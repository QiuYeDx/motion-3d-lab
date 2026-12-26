import { animate, AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { POSTER } from '../../lib/iso'

/*
 * 手机界面分层 — an app section where the screenshot is not a picture. Every part of the screen is its own element on its
 * own depth; a feature is a pose of the phone plus a table of how far each part is lifted. All CSS 3D, no canvas, so the
 * type stays sharp and any real UI can be dropped into the layers.
 */

type F = 'route' | 'rain' | 'photo' | 'lock'
const FEATURES: { id: F; t: string; d: string; pose: [number, number, number] }[] = [
  { id: 'route', t: '挑一条好走的路', d: '避开大马路，优先树荫和河边。说好走半小时，就不会多绕十分钟。', pose: [52, 0, -36] },
  { id: 'rain', t: '下雨前叫你回家', d: '出门前看未来三小时，路上再盯着云。要下雨了，提前一刻钟说一声。', pose: [10, -31, 3] },
  { id: 'photo', t: '拍的照片留在路上', d: '照片会钉在拍它的地方。明年再走到这儿，它会自己冒出来。', pose: [24, 27, -7] },
  { id: 'lock', t: '不用解锁也能看', d: '还剩多远、下个路口往哪拐，锁屏上抬手就能看见。', pose: [12, -26, 4] },
]
type By<T> = Record<F, T>
const all = <T,>(v: T): By<T> => ({ route: v, rain: v, photo: v, lock: v })

const SPRING = { type: 'spring', stiffness: 70, damping: 17, mass: 0.9 } as const

/** shadows are cast on the glass and stop at its edge, so they all live in one clipped sheet */
const Glass = createContext<HTMLElement | null>(null)

/** one sheet of the exploded screen: z in px per feature, plus where it goes and whether it is there at all */
function Layer({ f, k, z, o, x, y, r, s, className = '', shade, children }: { f: F; k: number; z: By<number>; o?: By<number>; x?: By<number>; y?: By<number>; r?: By<number>; s?: By<number>; className?: string; shade?: string; children: ReactNode }) {
  const pose = { x: x?.[f] ?? 0, y: y?.[f] ?? 0, rotate: r?.[f] ?? 0, scale: s?.[f] ?? 1 }
  const lift = z[f] * k
  const seen = o?.[f] ?? 1
  const glass = useContext(Glass)
  return (
    <>
      {shade && glass && createPortal(
        <motion.div
          aria-hidden
          className={`lpf-shade ${shade}`}
          initial={false}
          animate={{ ...pose, x: pose.x + lift * 0.16, y: pose.y + lift * 0.24, opacity: seen * Math.min(1, lift / 50) * 0.5 }}
          transition={SPRING}
        />,
        glass,
      )}
      <motion.div className={`lpf-layer ${className}`} initial={false} animate={{ ...pose, z: 4 + lift, opacity: seen }} transition={{ ...SPRING, opacity: { duration: 0.35 } }}>
        {children}
      </motion.div>
    </>
  )
}

const ROUTE = 'M62 548 C64 500 96 486 112 452 S92 384 118 350 S196 336 206 292 S176 232 196 190 S238 150 236 112'
const PINS = [
  { x: 118, y: 350, n: '1' },
  { x: 206, y: 292, n: '2' },
  { x: 196, y: 190, n: '3' },
]

function MapBase() {
  return (
    <svg viewBox="0 0 300 640" width="300" height="640" aria-hidden>
      <rect width="300" height="640" fill="#eaeee2" />
      <g fill="#dfe5d5">
        {[
          [14, 60, 70, 54], [96, 52, 74, 66], [14, 130, 58, 78], [84, 134, 66, 60], [12, 226, 76, 60], [228, 216, 62, 70], [240, 306, 52, 84], [16, 304, 58, 56],
          [150, 380, 74, 56], [238, 410, 54, 66], [10, 404, 50, 64], [136, 456, 80, 60], [104, 536, 84, 70], [212, 500, 76, 58], [12, 580, 72, 54], [206, 576, 82, 58],
        ].map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} rx="6" />
        ))}
      </g>
      <path d="M-10 250 C60 262 92 300 150 272 S250 176 320 184 V148 C246 138 216 206 150 234 S70 226 -10 208Z" fill="#a9d3dc" />
      <path d="M160 300 C186 284 236 292 230 330 S196 372 166 356 S136 316 160 300Z" fill="#b8d79a" />
      <path d="M176 60 C214 44 288 58 286 100 S232 134 204 128 S146 74 176 60Z" fill="#b8d79a" />
      <path d="M22 482 C46 466 84 478 86 512 S50 560 26 546 S4 494 22 482Z" fill="#c4dea8" />
    </svg>
  )
}
function Roads() {
  return (
    <svg viewBox="0 0 300 640" width="300" height="640" aria-hidden>
      <g fill="none" stroke="#fff" strokeLinecap="round">
        <path strokeWidth="11" d="M-6 122 H306 M-6 392 H306 M-6 526 H306 M90 -6 V646 M228 -6 V646" />
        <path strokeWidth="5" d="M-6 296 H140 M150 446 H306 M-6 566 H306 M160 126 V210 M130 392 V646 M-6 216 H80 M228 300 H306" />
      </g>
      <g fill="#7b8a72" fontSize="10" fontFamily="PingFang SC, Microsoft YaHei UI, sans-serif" textAnchor="middle">
        <text x="236" y="86">北坡公园</text>
        <text x="196" y="334">圆湖</text>
        <text x="50" y="512">苗圃</text>
        <text x="36" y="236" fill="#5b93a3" transform="rotate(8 36 236)">清水河</text>
      </g>
    </svg>
  )
}

const Scene = ({ k }: { k: 0 | 1 | 2 }) => (
  <svg viewBox="0 0 120 120" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden>
    {k === 0 && (
      <>
        <rect width="120" height="120" fill="#f6b98a" />
        <circle cx="78" cy="52" r="15" fill="#fff0cf" />
        <path d="M0 66 L28 44 L52 64 L82 48 L120 70 V120 H0Z" fill="#b2697a" />
        <rect y="78" width="120" height="42" fill="#e59b83" />
        <path d="M62 84 h34 M56 92 h42 M66 100 h26 M60 108 h36" stroke="#fff0cf" strokeWidth="3" strokeLinecap="round" />
      </>
    )}
    {k === 1 && (
      <>
        <rect width="120" height="120" fill="#cfe3e8" />
        <rect y="90" width="120" height="30" fill="#d9a441" />
        <path d="M30 92 V52 M62 96 V40 M94 92 V56" stroke="#6b4a33" strokeWidth="6" strokeLinecap="round" />
        <g fill="#f0b429">
          <circle cx="30" cy="44" r="21" />
          <circle cx="62" cy="32" r="26" />
          <circle cx="96" cy="48" r="21" />
        </g>
        <g fill="#ffd25e">
          <circle cx="24" cy="38" r="9" />
          <circle cx="54" cy="24" r="11" />
          <circle cx="90" cy="42" r="8" />
        </g>
      </>
    )}
    {k === 2 && (
      <>
        <rect width="120" height="120" fill="#2f5d57" />
        <path d="M0 74 H120 V120 H0Z" fill="#244a46" />
        <path d="M14 78 C28 40 92 40 106 78 L94 78 C84 58 36 58 26 78Z" fill="#f2e6cf" />
        <path d="M14 82 C28 116 92 116 106 82 L94 82 C84 100 36 100 26 82Z" fill="#f2e6cf" opacity=".32" />
        <circle cx="92" cy="26" r="9" fill="#f7e3a8" />
      </>
    )}
  </svg>
)

const RAIN = [0, 0, 0.05, 0.1, 0.35, 0.8, 1, 0.9, 0.6, 0.3, 0.12, 0.05]

function Phone({ f, k }: { f: F; k: number }) {
  const now = new Date()
  const [glass, setGlass] = useState<HTMLElement | null>(null)
  return (
    <Glass.Provider value={glass}>
    <div className="lpf-phone">
      <div className="lpf-cast" />
      {Array.from({ length: 13 }, (_, i) => (
        <div key={i} className="lpf-body" data-rim={i === 0 || i === 12 || undefined} style={{ transform: `translateZ(${-26 + i * 2}px)` }} />
      ))}
      <div className="lpf-face" />
      <Layer f={f} k={k} z={all(0)} className="lpf-screen">
        <MapBase />
        <motion.div className="lpf-dim" initial={false} animate={{ opacity: f === 'rain' ? 0.5 : 0 }} />
      </Layer>
      <Layer f={f} k={k} z={{ route: 26, rain: 0, photo: 0, lock: 0 }} o={{ route: 1, rain: 0.55, photo: 1, lock: 0 }} className="lpf-screen">
        <Roads />
      </Layer>
      <Layer f={f} k={k} z={{ route: 62, rain: 0, photo: 18, lock: 0 }} o={{ route: 1, rain: 0.35, photo: 1, lock: 0 }}>
        <svg viewBox="0 0 300 640" width="300" height="640" aria-hidden>
          <path d={ROUTE} fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" />
          <motion.path key={f === 'route' ? 'a' : 'b'} d={ROUTE} fill="none" stroke="#1f8f63" strokeWidth="7" strokeLinecap="round" initial={{ pathLength: POSTER || f !== 'route' ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, delay: 0.5, ease: [0.4, 0, 0.2, 1] }} />
          <circle cx="62" cy="548" r="8" fill="#fff" stroke="#1f8f63" strokeWidth="5" />
        </svg>
      </Layer>
      {f === 'route' && (
        <motion.svg key="sh" className="lpf-layer" viewBox="0 0 300 640" width="300" height="640" aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 0.2, z: 28 * k }} style={{ filter: 'blur(5px)' }}>
          <path d={ROUTE} transform={`translate(${9 * k} ${13 * k})`} fill="none" stroke="#16382a" strokeWidth="11" strokeLinecap="round" />
        </motion.svg>
      )}
      {PINS.map((p, i) => (
        <Layer key={p.n} f={f} k={k} z={{ route: 96 + i * 10, rain: 0, photo: 24, lock: 0 }} o={{ route: 1, rain: 0, photo: 0, lock: 0 }} className="lpf-at">
          <span className="lpf-pin" style={{ left: p.x, top: p.y }}>
            {p.n}
          </span>
        </Layer>
      ))}

      {/* photos: small on the map, large when they are the subject */}
      {([0, 1, 2] as const).map((i) => (
        <Layer
          key={i}
          f={f}
          k={k}
          z={{ route: 0, rain: 0, photo: [150, 96, 190][i], lock: 0 }}
          o={{ route: 0, rain: 0, photo: 1, lock: 0 }}
          x={{ ...all([54, 150, 96][i]), photo: [-58, 168, 74][i] }}
          y={{ ...all([300, 240, 130][i]), photo: [300, 196, 60][i] }}
          r={{ ...all(0), photo: [-7, 6, -2][i] }}
          s={{ ...all(0.3), photo: 1 }}
          className="lpf-at"
          shade="lpf-photo-s"
        >
          <figure className="lpf-photo">
            <Scene k={i} />
            <figcaption>{['河堤，去年十月', '银杏路，上周日', '石桥，昨晚'][i]}</figcaption>
          </figure>
        </Layer>
      ))}

      {/* weather */}
      <Layer f={f} k={k} z={{ route: 124, rain: 128, photo: 30, lock: 0 }} o={{ route: 1, rain: 1, photo: 1, lock: 0 }} x={all(14)} y={all(50)} className="lpf-at" shade={f === 'rain' ? 'lpf-wx-s' : 'lpf-pill-s'}>
        <motion.div className="lpf-wx" initial={false} animate={{ height: f === 'rain' ? 246 : 44 }} transition={SPRING}>
          <div className="lpf-wx-top">
            <b>{f === 'rain' ? '40 分钟后有雨' : '清水河环线'}</b>
            <span>17°</span>
          </div>
          <motion.div className="lpf-wx-more" initial={false} animate={{ opacity: f === 'rain' ? 1 : 0 }}>
            <p>现在出门，走完正好回到家。</p>
            <div className="lpf-bars">
              {RAIN.map((v, i) => (
                <motion.i key={i} initial={false} animate={{ scaleY: f === 'rain' ? 0.06 + v * 0.94 : 0.06 }} transition={{ ...SPRING, delay: f === 'rain' ? 0.25 + i * 0.035 : 0 }} style={{ background: v > 0.3 ? '#3f86d8' : '#b9d2ea' }} />
              ))}
            </div>
            <div className="lpf-hours">
              <span>现在</span>
              <span>1 小时</span>
              <span>2 小时</span>
              <span>3 小时</span>
            </div>
          </motion.div>
        </motion.div>
      </Layer>
      <Layer f={f} k={k} z={{ ...all(0), rain: 186 }} o={{ ...all(0), rain: 1 }} x={{ ...all(150), rain: 176 }} y={{ ...all(300), rain: 336 }} s={{ ...all(0.7), rain: 1 }} className="lpf-at" shade="lpf-tip-s">
        <div className="lpf-tip">
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
            <path d="M11 2.5C11 2.5 4.6 9.4 4.6 13.4a6.4 6.4 0 0 0 12.8 0C17.4 9.4 11 2.5 11 2.5Z" fill="#fff" />
          </svg>
          <span>
            该往回走了
            <em>距家 1.2 公里</em>
          </span>
        </div>
      </Layer>

      {/* bottom sheet */}
      <Layer f={f} k={k} z={{ route: 124, rain: 34, photo: 44, lock: 0 }} o={{ ...all(1), lock: 0 }} x={all(10)} y={all(536)} className="lpf-at" shade="lpf-sheet-s">
        <div className="lpf-sheet">
          {[
            ['2.6', '公里'],
            ['34', '分钟'],
            ['81%', '树荫'],
          ].map(([a, b]) => (
            <div key={b}>
              <b>{a}</b>
              <span>{b}</span>
            </div>
          ))}
          <i>出发</i>
        </div>
      </Layer>

      {/* lock screen */}
      <Layer f={f} k={k} z={all(0)} o={{ ...all(0), lock: 1 }} className="lpf-screen lpf-lock">
        <svg viewBox="0 0 300 640" width="300" height="640" aria-hidden>
          <defs>
            <linearGradient id="lpf-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2b5a63" />
              <stop offset=".55" stopColor="#7fa99a" />
              <stop offset="1" stopColor="#e6c793" />
            </linearGradient>
          </defs>
          <rect width="300" height="640" fill="url(#lpf-sky)" />
          <path d="M0 402 C60 360 110 372 160 398 S250 350 300 372 V640 H0Z" fill="#4c7f74" />
          <path d="M0 470 C70 430 130 452 190 474 S270 446 300 440 V640 H0Z" fill="#2f6258" />
          <path d="M0 560 C80 512 150 540 210 552 S280 528 300 520 V640 H0Z" fill="#1c4540" />
        </svg>
      </Layer>
      <div ref={setGlass} className="lpf-layer lpf-screen" style={{ transform: 'translateZ(4.5px)' }} />
      <Layer f={f} k={k} z={{ ...all(0), lock: 24 }} o={{ ...all(0), lock: 1 }}>
        <svg viewBox="0 0 300 640" width="300" height="640" aria-hidden>
          <g fill="#0f2c29" fillOpacity=".55">
            <circle cx="56" cy="580" r="25" />
            <circle cx="244" cy="580" r="25" />
          </g>
          <path d="M51 569 h10 v5 l-2.6 4 v13 h-4.8 v-13 l-2.6 -4Z" fill="#fff" />
          <path d="M233 573.5 h5 l2 -3 h8 l2 3 h5 v14 h-22Z M244 577 a4 4 0 1 0 .01 0Z" fill="#fff" fillRule="evenodd" />
        </svg>
      </Layer>
      <Layer f={f} k={k} z={{ ...all(0), lock: 64 }} o={{ ...all(0), lock: 1 }} y={all(84)} className="lpf-clock">
        <span>{`${now.getMonth() + 1}月${now.getDate()}日 星期${'日一二三四五六'[now.getDay()]}`}</span>
        <b>{`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`}</b>
      </Layer>
      <Layer f={f} k={k} z={{ ...all(0), lock: 138 }} o={{ ...all(0), lock: 1 }} x={all(12)} y={{ ...all(470), lock: 420 }} className="lpf-at" shade="lpf-live-s">
        <div className="lpf-live">
          <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden>
            <circle cx="22" cy="22" r="22" fill="#1f8f63" />
            <path d="M15 31 V22 a5 5 0 0 1 5-5 h8 m-5-5.5 5.5 5.5 -5.5 5.5" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            <b>80 米后右转</b>
            <span>进银杏路，还剩 1.4 公里</span>
          </div>
          <u>
            <motion.i initial={false} animate={{ scaleX: f === 'lock' ? 0.46 : 0 }} transition={{ duration: 1.1, delay: 0.5, ease: [0.23, 1, 0.32, 1] }} />
          </u>
        </div>
      </Layer>
      <Layer f={f} k={k} z={{ ...all(6), lock: 30 }} className="lpf-bar">
        <span className="lpf-island" />
      </Layer>
    </div>
    </Glass.Provider>
  )
}

const HOLD = 6.5

export default function LayeredPhone() {
  const [i, setI] = useState(0)
  const [k, setK] = useState(100)
  const [held, setHeld] = useState(false)
  const f = FEATURES[i]
  const drag = useRef<{ x: number; y: number } | null>(null)
  const dx = useMotionValue(0)
  const dy = useMotionValue(0)
  const sx = useSpring(dx, { stiffness: 120, damping: 18 })
  const sy = useSpring(dy, { stiffness: 120, damping: 18 })
  const px = useMotionValue(f.pose[0])
  const py = useMotionValue(f.pose[1])
  const pz = useMotionValue(f.pose[2])
  const rx = useTransform(() => px.get() + sy.get())
  const ry = useTransform(() => py.get() + sx.get())
  const bob = useMotionValue(0)
  const bar = useMotionValue(0)

  useEffect(() => {
    const o = { type: 'spring', stiffness: 55, damping: 15 } as const
    const run = [animate(px, f.pose[0], o), animate(py, f.pose[1], o), animate(pz, f.pose[2], o)]
    return () => run.forEach((r) => r.stop())
  }, [f, px, py, pz])
  useEffect(() => {
    if (POSTER) return
    const c = animate(bob, [0, -9, 0], { duration: 6, repeat: Infinity, ease: 'easeInOut' })
    return () => c.stop()
  }, [bob])
  // the bar under the open feature runs out, then the next one opens
  useEffect(() => bar.set(0), [i, bar])
  useEffect(() => {
    if (POSTER || held) return
    const c = animate(bar, 1, { duration: HOLD * (1 - bar.get()), ease: 'linear', onComplete: () => setI((n) => (n + 1) % FEATURES.length) })
    return () => c.stop()
  }, [i, held, bar])

  return (
    <div className="stage lpf" data-f={f.id}>
      <style>{css}</style>
      <div
        className="lpf-hit"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
          setHeld(true)
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          dx.set(Math.max(-70, Math.min(70, (e.clientX - drag.current.x) * 0.28)))
          dy.set(Math.max(-40, Math.min(40, (drag.current.y - e.clientY) * 0.22)))
        }}
        onPointerUp={() => (drag.current = null, dx.set(0), dy.set(0), setHeld(false))}
        onPointerCancel={() => (drag.current = null, dx.set(0), dy.set(0), setHeld(false))}
      >
        <motion.div className="lpf-pose" style={{ y: bob, rotateX: rx, rotateY: ry, rotateZ: pz }}>
          <Phone f={f.id} k={k / 100} />
        </motion.div>
      </div>
      <div className="overlay">
        <div className="lpf-copy" onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)} onPointerLeave={() => setHeld(false)}>
          <h1>
            出门走走，
            <br />
            别的交给它
          </h1>
          <div className="lpf-tabs" role="tablist">
            {FEATURES.map((x, n) => (
              <button key={x.id} role="tab" aria-selected={n === i} onClick={() => setI(n)}>
                <b>{x.t}</b>
                <AnimatePresence initial={false}>
                  {n === i && (
                    <motion.span initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}>
                      <em>{x.d}</em>
                    </motion.span>
                  )}
                </AnimatePresence>
                <u>{n === i && <motion.i style={{ scaleX: bar }} />}</u>
              </button>
            ))}
          </div>
        </div>
        <div className="dock">
          <label className="lpf-k">
            <span>层距</span>
            <input type="range" min={0} max={170} value={k} onChange={(e) => setK(+e.target.value)} />
          </label>
        </div>
        <p className="hint">拖动手机转着看</p>
      </div>
    </div>
  )
}

const css = `
.lpf { overflow: hidden; background: radial-gradient(70% 80% at 68% 46%, #f6f8f1, #e2e9db 70%, #d6e0cf); --u: min(1, calc((100vh - 60px) / 860px)); }
.lpf-hit { position: absolute; inset: 0 0 0 36%; perspective: 1700px; touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; }
.lpf-hit:active { cursor: grabbing; }
.lpf-pose { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform-style: preserve-3d; }
.lpf-phone { position: absolute; left: -150px; top: -320px; width: 300px; height: 640px; transform-style: preserve-3d; }
.lpf-phone > * { position: absolute; }
.lpf-body, .lpf-face { inset: -10px; border-radius: 54px; background: #8d958d; }
.lpf-body[data-rim] { background: #c9cfc7; }
.lpf-face { background: #101412; box-shadow: inset 0 0 0 1.5px #b9c0b7; transform: translateZ(1px); }
.lpf-cast { inset: 0; border-radius: 60px; background: #2c4634; opacity: .34; filter: blur(34px); transform: translate3d(46px, 66px, -90px); }
.lpf-layer { left: 0; top: 0; width: 300px; height: 640px; will-change: transform; pointer-events: none; }
.lpf-layer svg { display: block; }
.lpf-screen { border-radius: 44px; overflow: hidden; }
.lpf-at { width: 0; height: 0; }
.lpf-dim { position: absolute; inset: 0; background: #1c3a4a; }
.lpf-shade { position: absolute; left: 0; top: 0; background: #16301f; filter: blur(13px); border-radius: 24px; pointer-events: none; }
.lpf-pill-s { width: 272px; height: 44px; }
.lpf-wx-s { width: 272px; height: 246px; }
.lpf-sheet-s { width: 280px; height: 92px; }
.lpf-tip-s { width: 170px; height: 58px; }
.lpf-photo-s { width: 150px; height: 176px; }
.lpf-live-s { width: 276px; height: 96px; }
.lpf-pin { position: absolute; display: grid; place-items: center; width: 30px; height: 30px; margin: -15px; border-radius: 50%; background: #ff7a45; box-shadow: 0 0 0 3px #fff; color: #fff; font: 600 14px/1 var(--sans); }
.lpf-photo { width: 150px; margin: 0; padding: 7px 7px 0; border-radius: 14px; background: #fff; color: #33413a; box-shadow: inset 0 0 0 .5px rgba(0,0,0,.08); }
.lpf-photo svg { height: 136px; border-radius: 8px; }
.lpf-photo figcaption { font: 500 11.5px/32px var(--sans); text-align: center; }
.lpf-wx { overflow: hidden; width: 272px; border-radius: 22px; background: #fff; color: #1f2c26; font-family: var(--sans); box-shadow: inset 0 0 0 .5px rgba(0,0,0,.08); }
.lpf-wx-top { display: flex; justify-content: space-between; align-items: center; height: 44px; padding: 0 16px; font-size: 15px; }
.lpf-wx-top b { font-weight: 600; }
.lpf-wx-more { padding: 0 16px; }
.lpf-wx-more p { margin: 0; font-size: 13px; color: #5b6a62; }
.lpf-bars { display: flex; align-items: flex-end; gap: 6px; height: 112px; margin-top: 18px; }
.lpf-bars i { flex: 1; height: 100%; border-radius: 5px; transform-origin: bottom; }
.lpf-hours { display: flex; justify-content: space-between; margin-top: 10px; font-size: 11px; color: #6b7a72; }
.lpf-tip { display: flex; align-items: center; gap: 10px; width: 170px; height: 58px; padding: 0 16px; border-radius: 20px; background: #2f74c8; color: #fff; font: 600 14px/1.3 var(--sans); }
.lpf-tip em { display: block; font-size: 12px; font-weight: 400; opacity: .85; }
.lpf-sheet { position: relative; display: grid; grid-template-columns: repeat(3, 1fr) 74px; align-items: center; width: 280px; height: 92px; padding: 0 12px 0 14px; border-radius: 34px; background: #fff; color: #1f2c26; font-family: var(--sans); box-shadow: inset 0 0 0 .5px rgba(0,0,0,.08); }
.lpf-sheet b { display: block; font: 600 20px/1.2 var(--display); letter-spacing: -.02em; }
.lpf-sheet span { font-size: 11px; color: #6b7a72; }
.lpf-sheet > i { display: grid; place-items: center; height: 68px; border-radius: 24px; background: #1f8f63; color: #fff; font: 600 15px/1 var(--sans); }
.lpf-clock { color: #fff; text-align: center; font-family: var(--display); }
.lpf-clock span { display: block; font-size: 15px; }
.lpf-clock b { display: block; margin-top: 2px; font-size: 82px; font-weight: 600; line-height: 1; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
.lpf-live { position: relative; display: flex; align-items: center; gap: 12px; width: 276px; height: 96px; padding: 0 16px 14px; border-radius: 26px; background: #fbfcf8; color: #1f2c26; font-family: var(--sans); }
.lpf-live b { display: block; font-size: 17px; font-weight: 600; }
.lpf-live span { display: block; margin-top: 3px; font-size: 12.5px; color: #5b6a62; }
.lpf-live u { position: absolute; left: 18px; right: 18px; bottom: 13px; height: 5px; border-radius: 3px; background: #dfe7da; overflow: hidden; }
.lpf-live u i { position: absolute; inset: 0; border-radius: 3px; background: #1f8f63; transform-origin: left; }
.lpf-island { position: absolute; left: 105px; top: 14px; width: 90px; height: 25px; border-radius: 13px; background: #0b0e0c; }

.lpf-copy { position: absolute; left: clamp(24px, 6vw, 96px); top: 50%; width: min(400px, 34vw); transform: translateY(-50%); }
.lpf-copy h1 { margin: 0 0 30px; font: 600 clamp(36px, 4vw, 56px)/1.12 var(--display); letter-spacing: -.03em; color: #1c2b22; }
.lpf-tabs button { position: relative; display: block; width: 100%; padding: 15px 0; border: 0; background: none; color: #55655b; font: inherit; text-align: left; cursor: pointer; transition: color .2s; }
.lpf-tabs button:hover, .lpf-tabs button[aria-selected='true'] { color: #1c2b22; }
.lpf-tabs b { font-size: 18px; font-weight: 600; }
.lpf-tabs span { display: block; overflow: hidden; }
.lpf-tabs em { display: block; padding: 7px 0 4px; font-size: 15px; min-height: calc(3.4em + 11px); line-height: 1.7; color: #4b5b51; }
.lpf-tabs u { position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: rgba(28,43,34,.14); }
.lpf-tabs u i { position: absolute; inset: -1px 0 0; background: #1f8f63; transform-origin: left; }
.lpf-k { display: flex; align-items: center; gap: 12px; height: 34px; padding: 0 14px; font: 500 13px/1 var(--sans); white-space: nowrap; }
.lpf-k input { width: 150px; accent-color: #1f8f63; }
@media (min-width: 761px) { .lpf-hit { scale: var(--u); } }
body.poster .lpf-hit { inset: 0; scale: 1.2; }
@media (max-width: 760px) {
  .lpf-hit { inset: 64px 0 auto; height: 410px; scale: .55; }
  .lpf-copy { top: auto; bottom: 86px; left: 24px; right: 24px; width: auto; transform: none; }
  .lpf-copy h1 { margin-bottom: 8px; font-size: 28px; }
  .lpf-copy h1 br { display: none; }
  .lpf-tabs button { padding: 10px 0; }
  .lpf-tabs b { font-size: 16px; }
  .lpf-tabs em { min-height: calc(3.2em + 6px); padding: 4px 0 2px; font-size: 14px; line-height: 1.6; }
}
`
