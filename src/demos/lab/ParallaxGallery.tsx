import { AnimatePresence, animate, motion, useMotionValue, type AnimationPlaybackControls } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { POSTER } from '../../lib/iso'
import { demos } from '../registry'

/*
 * 视差画廊 — a strip of frames that moves, over pictures that lag behind. Each picture is as tall as its frame but much
 * wider; how far the frame is from the middle of the screen decides which part of it shows, as if the frame were a hole
 * cut into the wall. Plain DOM: one loop writes two translates per frame, so it can be lifted straight into a site.
 */

// the pictures on show are the lab's own; w and h are fractions of the strip's height
const PICKS: { id: string; w: number; h: number; y: number }[] = [
  { id: 'iso-lighthouse', w: 0.72, h: 1, y: 0 },
  { id: 'shader-aurora', w: 0.96, h: 0.66, y: 0.3 },
  { id: 'lab-jiangshan', w: 0.62, h: 0.92, y: 0.02 },
  { id: 'shader-ocean', w: 0.54, h: 0.7, y: 0.26 },
  { id: 'iso-ski', w: 0.78, h: 1, y: 0 },
  { id: 'particle-jellyfish', w: 0.58, h: 0.74, y: 0.06 },
  { id: 'shader-grass', w: 1.04, h: 0.8, y: 0.2 },
  { id: 'lab-popup', w: 0.66, h: 0.94, y: 0 },
  { id: 'shader-clouds', w: 0.56, h: 0.68, y: 0.28 },
  { id: 'stylize-dunhuang', w: 0.74, h: 1, y: 0 },
  { id: 'particle-tornado', w: 0.9, h: 0.7, y: 0.14 },
  { id: 'lab-window', w: 0.7, h: 0.96, y: 0.04 },
]
const RATIO = 1.6 // the posters are 1280 × 800
const GAP = 0.13

type Rect = { l: number; t: number; w: number; h: number; ix: number; iw: number }

export default function ParallaxGallery() {
  const list = useMemo(() => PICKS.map((p) => ({ ...p, demo: demos.find((d) => d.id === p.id)! })).filter((p) => p.demo), [])
  const stage = useRef<HTMLDivElement>(null)
  const frames = useRef<(HTMLButtonElement | null)[]>([])
  const pics = useRef<(HTMLImageElement | null)[]>([])
  const ghosts = useRef<(HTMLImageElement | null)[]>([])
  const caps = useRef<(HTMLElement | null)[]>([])
  const words = useRef<(HTMLDivElement | null)[]>([])
  const bar = useRef<HTMLElement>(null)
  const x = useMotionValue(0)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const drag = useRef<{ id: number; x: number; moved: number } | null>(null)
  const dragged = useRef(false)
  const idle = useRef(0)
  const amount = useRef(1)
  const live = useRef(1)
  const geo = useRef({ sh: 0, total: 1, at: [] as number[] })
  const [k, setK] = useState(100)
  const [bare, setBare] = useState(false)
  const [open, setOpen] = useState<{ i: number; from: Rect; dir: number } | null>(null)
  const [settled, setSettled] = useState(false)
  const openRef = useRef(false)
  openRef.current = !!open
  const grow = useMotionValue(0)
  const hero = useRef<HTMLDivElement>(null)
  const heroImg = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const el = stage.current!
    const layout = () => {
      const phone = el.clientWidth < 760
      const sh = Math.min(el.clientHeight * (phone ? 0.46 : 0.56), 640)
      let a = 0
      const at = list.map((p) => {
        const v = a
        a += p.w * sh + GAP * sh
        return v
      })
      geo.current = { sh, total: a, at }
      list.forEach((p, i) => {
        const f = frames.current[i]!
        f.style.width = `${p.w * sh}px`
        f.style.height = `${p.h * sh}px`
        f.style.top = `calc(50% + ${(p.y - 0.53) * sh}px)`
        for (const im of [pics.current[i], ghosts.current[i]]) if (im) im.style.width = `${Math.max(p.w * 1.24, p.h * RATIO) * sh}px`
      })
    }
    layout()
    const ro = new ResizeObserver(layout)
    ro.observe(el)
    let raf = 0
    let last = performance.now()
    let prev = x.get()
    let speed = 0
    if (POSTER) x.set(geo.current.sh * 0.42)
    idle.current = performance.now() + 600
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const W = el.clientWidth
      const { sh, total, at } = geo.current
      if (!POSTER && now > idle.current && !drag.current && !openRef.current) x.set(x.get() - dt * 34 * Math.min(1, (now - idle.current) / 1500))
      const X = x.get()
      speed += ((X - prev) / Math.max(dt, 0.001) - speed) * (1 - Math.exp(-dt * 8))
      prev = X
      live.current += (amount.current - live.current) * (1 - Math.exp(-dt * 6))
      const lean = Math.max(-1, Math.min(1, speed / 2600))
      list.forEach((p, i) => {
        const w = p.w * sh
        // wrap round: a frame that leaves on one side comes back on the other
        const span = Math.max(total, W + sh * 1.3)
        const fx = ((((at[i] + X + sh * 1.2) % span) + span) % span) - sh * 1.2
        const f = frames.current[i]!
        const off = fx > W + 20 || fx + w < -20
        f.style.visibility = off ? 'hidden' : 'visible'
        if (off) return
        const rel = Math.max(-1.1, Math.min(1.1, (fx + w / 2 - W / 2) / ((W + w) / 2)))
        const iw = Math.max(p.w * 1.24, p.h * RATIO) * sh
        const slack = iw - w
        const ix = -slack / 2 - (rel * slack * live.current) / 2.2
        f.style.transform = `translate3d(${fx.toFixed(2)}px,0,0)`
        f.dataset.ix = ix.toFixed(2)
        const z = 1 + Math.abs(lean) * 0.05
        pics.current[i]!.style.transform = `translate3d(${ix.toFixed(2)}px,0,0) scale(${z.toFixed(4)})`
        ghosts.current[i]!.style.transform = `translate3d(${ix.toFixed(2)}px,0,0)`
        // the caption is closer than the wall and runs a little ahead
        caps.current[i]!.style.transform = `translate3d(${(rel * 46 * live.current).toFixed(2)}px,0,0)`
      })
      words.current.forEach((n, i) => {
        if (!n) return
        const w = n.scrollWidth / 2
        const v = X * (i ? 0.42 : 0.2) * (live.current * 0.999 + 0.001) + (1 - live.current) * X
        n.style.transform = `translate3d(${((((i ? v : v) % w) - w) % w).toFixed(2)}px,0,0)`
      })
      if (bar.current) bar.current.style.transform = `translateX(${((((-X / total) % 1) + 1) % 1) * 100}%)`
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      run.current?.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rest = (ms = 4000) => (idle.current = performance.now() + ms)
  const release = () => {
    const d = drag.current
    drag.current = null
    rest()
    if (d && d.moved > 5) run.current = animate(x, x.get(), { type: 'inertia', velocity: x.getVelocity(), power: 0.55, timeConstant: 380 })
  }

  /* ---- a frame grows to fill the screen; the picture inside keeps its place until it has room */
  const place = (r: Rect, t: number) => {
    const b = hero.current
    const im = heroImg.current
    if (!b || !im || !stage.current) return
    const W = stage.current!.clientWidth
    const H = stage.current!.clientHeight
    const cw = Math.max(W, H * RATIO)
    const m = (a: number, c: number) => a + (c - a) * t
    b.style.transform = `translate3d(${m(r.l, 0)}px,${m(r.t, 0)}px,0)`
    b.style.width = `${m(r.w, W)}px`
    b.style.height = `${m(r.h, H)}px`
    b.style.borderRadius = `${m(6, 0)}px`
    const iw = m(r.iw, cw)
    im.style.width = `${iw}px`
    im.style.height = `${m(Math.max(r.h, r.iw / RATIO), cw / RATIO)}px`
    im.style.transform = `translate3d(${m(r.ix, (W - cw) / 2)}px,${m(Math.min(0, (r.h - r.iw / RATIO) / 2), (H - cw / RATIO) / 2)}px,0)`
  }
  const rectOf = (i: number): Rect => {
    const f = frames.current[i]!
    const s = stage.current!.getBoundingClientRect()
    const b = f.getBoundingClientRect()
    return { l: b.left - s.left, t: b.top - s.top, w: b.width, h: b.height, ix: +(f.dataset.ix ?? 0), iw: pics.current[i]!.offsetWidth }
  }
  const show = (i: number) => {
    run.current?.stop()
    const from = rectOf(i)
    setOpen({ i, from, dir: 0 })
    setSettled(false)
    grow.set(0)
    requestAnimationFrame(() => {
      place(from, 0)
      animate(grow, 1, { duration: 0.85, ease: [0.7, 0, 0.12, 1], onUpdate: (v) => place(from, v), onComplete: () => setSettled(true) })
    })
  }
  const step = (d: number) => setOpen((o) => o && { ...o, i: (o.i + d + list.length) % list.length, dir: d })
  const close = () => {
    if (!open) return
    // bring the matching frame to the middle first, so that there is somewhere to go back to
    const { sh, at } = geo.current
    const W = stage.current!.clientWidth
    x.set(W / 2 - at[open.i] - (list[open.i].w * sh) / 2)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!stage.current) return // the page was left in the meantime
        const to = rectOf(open.i)
        setSettled(false)
        requestAnimationFrame(() => animate(grow, 0, { duration: 0.75, ease: [0.7, 0, 0.12, 1], onUpdate: (v) => place(to, v), onComplete: () => (setOpen(null), rest(2500)) }))
      }),
    )
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!openRef.current) {
        const d = e.key === 'ArrowRight' ? -1 : e.key === 'ArrowLeft' ? 1 : 0
        if (!d || e.altKey) return
        rest()
        run.current?.stop()
        run.current = animate(x, x.get() + d * geo.current.sh * 0.9, { type: 'spring', stiffness: 90, damping: 20 })
      } else if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'Escape') {
        // Esc puts the picture back; only from the strip does it leave the page
        e.stopImmediatePropagation()
        closeRef.current()
      }
    }
    addEventListener('keydown', key, true)
    return () => removeEventListener('keydown', key, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const closeRef = useRef(close)
  closeRef.current = close

  const cur = open && list[open.i]
  return (
    <div
      ref={stage}
      className="stage pgl"
      data-bare={bare || undefined}
      onWheel={(e) => {
        if (open) return
        run.current?.stop()
        rest()
        x.set(x.get() - (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY))
      }}
      onPointerDown={(e) => {
        if (open || (e.target as HTMLElement).closest('.dock')) return
        run.current?.stop()
        drag.current = { id: e.pointerId, x: e.clientX, moved: 0 }
        dragged.current = false
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d?.id !== e.pointerId) return
        d.moved += Math.abs(e.clientX - d.x)
        if (d.moved > 5) dragged.current = true
        // capture only once it is a drag, so that a plain click still reaches the frame
        if (d.moved > 5 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId)
        x.set(x.get() + (e.clientX - d.x) * 1.25)
        d.x = e.clientX
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <style>{css}</style>
      <div className="pgl-words" aria-hidden>
        {['隔着窗看风景 · ', 'PARALLAX GALLERY — '].map((w, i) => (
          <div key={w} ref={(n) => void (words.current[i] = n)}>
            <span>{w.repeat(4)}</span>
            <span>{w.repeat(4)}</span>
          </div>
        ))}
      </div>
      {list.map((p, i) => (
        <button key={p.id} ref={(n) => void (frames.current[i] = n)} className="pgl-frame" aria-label={`放大：${p.demo.title}`} onClick={() => !dragged.current && show(i)}>
          <img ref={(n) => void (ghosts.current[i] = n)} className="pgl-ghost" src={`posters/${p.id}.webp`} alt="" draggable={false} aria-hidden />
          <span className="pgl-hole">
            <img ref={(n) => void (pics.current[i] = n)} src={`posters/${p.id}.webp`} alt="" draggable={false} />
          </span>
          <span className="pgl-cap" ref={(n) => void (caps.current[i] = n)}>
            <b>{p.demo.title}</b>
            <em>{p.demo.en}</em>
          </span>
        </button>
      ))}
      <div className="overlay">
        <div className="pgl-bar" aria-hidden>
          <i ref={bar} />
        </div>
        <div className="dock">
          <label className="pgl-k">
            <span>视差</span>
            <input
              type="range"
              min={0}
              max={100}
              value={k}
              onChange={(e) => {
                setK(+e.target.value)
                amount.current = +e.target.value / 100
              }}
            />
            <b>{k}%</b>
          </label>
          <span className="dock-sep" />
          <button className="seg" aria-pressed={bare} onClick={() => setBare(!bare)}>
            <span>{bare ? '收起画框外' : '看画框外面'}</span>
          </button>
        </div>
        <p className="hint">拖动 · 滚轮 · 点开放大</p>
      </div>
      {open && cur && (
        <div className="pgl-full">
          <div ref={hero} className="pgl-hero">
            <img ref={heroImg} src={`posters/${cur.id}.webp`} alt="" draggable={false} />
          </div>
          {settled && (
            <>
              <AnimatePresence initial={false} custom={open.dir}>
                <motion.div
                  key={cur.id}
                  className="pgl-slide"
                  custom={open.dir}
                  variants={{ in: (d: number) => ({ x: `${d * 100}%`, zIndex: 2 }), on: { x: '0%', zIndex: 2 }, out: (d: number) => ({ x: `${d * -34}%`, zIndex: 1 }) }}
                  initial="in"
                  animate="on"
                  exit="out"
                  transition={{ duration: 0.95, ease: [0.7, 0, 0.12, 1] }}
                >
                  {/* the picture comes in slower than the edge that uncovers it */}
                  <motion.img custom={open.dir} variants={{ in: (d: number) => ({ x: `${d * -66}%` }), on: { x: '0%' }, out: { x: '0%' } }} transition={{ duration: 0.95, ease: [0.7, 0, 0.12, 1] }} src={`posters/${cur.id}.webp`} alt="" draggable={false} />
                </motion.div>
              </AnimatePresence>
              <motion.div className="pgl-info" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div key={cur.id} initial={{ opacity: 0, x: 60 * (open.dir || 1) }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 * (open.dir || 1) }} transition={{ duration: 0.6, delay: 0.12, ease: [0.23, 1, 0.32, 1] }}>
                    <h2>{cur.demo.title}</h2>
                    <p>{cur.demo.desc}</p>
                  </motion.div>
                </AnimatePresence>
                <div className="pgl-act">
                  <a className="btn primary" href={`#/${cur.id}`}>
                    打开这个 demo
                  </a>
                  <button className="btn" onClick={() => step(-1)} aria-label="上一张">
                    ←
                  </button>
                  <button className="btn" onClick={() => step(1)} aria-label="下一张">
                    →
                  </button>
                  <button className="btn" onClick={close}>
                    放回去
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

const css = `
.pgl { background: #eceae4; overflow: hidden; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.pgl:active { cursor: grabbing; }
.pgl-words { position: absolute; inset: 0; pointer-events: none; color: #1d1c1a; }
.pgl-words div { position: absolute; left: 0; white-space: nowrap; will-change: transform; font: 700 clamp(90px, 17vh, 190px)/1 var(--display); letter-spacing: -.03em; opacity: .075; }
.pgl-words div:nth-child(1) { top: 9vh; }
.pgl-words div:nth-child(2) { bottom: 11vh; }
.pgl-frame { position: absolute; left: 0; border: 0; padding: 0; background: none; cursor: inherit; will-change: transform; color: var(--ink); text-align: left; }
.pgl-hole { position: absolute; inset: 0; overflow: hidden; border-radius: 6px; background: #cfcabf; box-shadow: 0 26px 50px -26px rgba(40,32,20,.5); transition: box-shadow .5s; }
.pgl-frame img { position: absolute; left: 0; top: 0; height: 100%; max-width: none; object-fit: cover; will-change: transform; pointer-events: none; }
.pgl-ghost { opacity: 0; border-radius: 6px; transition: opacity .5s; }
.pgl[data-bare] .pgl-ghost { opacity: .26; }
.pgl[data-bare] .pgl-hole { box-shadow: 0 0 0 3px #1d1c1a; }
.pgl[data-bare] .pgl-frame:nth-of-type(even) { z-index: 1; }
.pgl-frame:focus-visible .pgl-hole { box-shadow: 0 0 0 3px #ff6b4a; }
.pgl-cap { position: absolute; left: 2px; top: calc(100% + 14px); white-space: nowrap; will-change: transform; }
.pgl-cap b { font: 600 17px/1.2 var(--display); }
.pgl-cap em { margin-left: 8px; font-size: 13px; color: var(--ink-3); }
.pgl-bar { position: absolute; left: 24px; bottom: 44px; width: min(200px, 16vw); height: 2px; overflow: hidden; border-radius: 2px; background: rgba(29,28,26,.14); }
.pgl-bar i { position: absolute; inset: 0; background: linear-gradient(90deg, var(--ink) 9%, transparent 9%); }
.pgl-k { flex: none; white-space: nowrap; display: flex; align-items: center; gap: 10px; padding: 0 12px 0 14px; font-size: 13px; }
.pgl-k input { width: 130px; accent-color: #2f5d50; }
.pgl-k b { min-width: 38px; font: 500 12px/1 var(--mono); color: var(--fg-2); }
.pgl-full { position: absolute; inset: 0; z-index: 20; overflow: hidden; cursor: default; }
.pgl-hero { position: absolute; left: 0; top: 0; overflow: hidden; will-change: transform, width, height; }
.pgl-hero img { position: absolute; left: 0; top: 0; max-width: none; }
.pgl-slide { position: absolute; inset: 0; overflow: hidden; }
.pgl-slide img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.pgl-info { position: absolute; z-index: 5; left: 0; right: 0; bottom: 0; padding: 150px clamp(24px, 6vw, 96px) 44px; color: #fff; background: linear-gradient(180deg, transparent, rgba(12,10,8,.74)); }
.pgl-info h2 { margin: 0; font: 600 clamp(38px, 5vw, 72px)/1.05 var(--display); letter-spacing: -.03em; }
.pgl-info p { max-width: 560px; margin: 14px 0 0; font-size: 15px; line-height: 1.75; color: rgba(255,255,255,.86); }
.pgl-act { display: flex; gap: 8px; margin-top: 24px; }
.pgl-act .btn { color: #fff; box-shadow: inset 0 0 0 1px rgba(255,255,255,.4); }
.pgl-act .btn.primary { background: #fff; color: #1d1c1a; box-shadow: none; }
@media (max-width: 760px) {
  .pgl-bar { display: none; }
  .pgl-k input { width: 90px; }
  .pgl-info { padding-bottom: 32px; }
  .pgl-act .btn { padding: 0 14px; }
}
`
