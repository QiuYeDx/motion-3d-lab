import { Canvas, useFrame } from '@react-three/fiber'
import { AnimatePresence, animate, motion, useMotionValue, type MotionValue } from 'motion/react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { Stylize, createOriginalEffect, type StylizeEffect } from '../../lib/stylize'
import { OriginalSplit, useOriginalSplit } from './OriginalSplit'
import { usePrecompiled } from './precompile'

/*
 * The frame a stylize showcase lives in: canvas + effect, copy on the left, a dock with the effect's modes, one extra
 * parameter and the 原图 split, and a turntable that keeps its spin when let go. A page brings its effect and scene.
 */

type Opt<T> = { value: T; label: string }
type Props<M extends string, P extends string | number> = {
  fx: StylizeEffect
  background: string
  /** colour of the soft backdrop behind the copy, and the kicker dot */
  soft: string
  accent: string
  modes: readonly { id: M; label: string }[]
  mode: M
  onMode: (m: M) => void
  param: { label: string; items: Opt<P>[]; value: P; onChange: (v: P) => void }
  kicker: string
  title: ReactNode
  text: string
  /** one line about the current mode */
  note: string
  hint: string
  camera: { y: number; z: number; look: number; fov?: number; posterZ?: number; /** step back this much further on a phone */ phone?: number }
  /** pointer position over the stage, −1 … 1 */
  onPointer?: (x: number, y: number) => void
  /** takes over dragging (instead of turning the scene): stage positions 0 … 1, y down */
  onDraw?: (x0: number, y0: number, x1: number, y1: number) => void
  lights: ReactNode
  /** gets the turntable angle; must not contain lights */
  children: (spin: MotionValue<number>) => ReactNode
}

function Content({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const ready = usePrecompiled(g)
  return (
    <group ref={g} visible={ready}>
      {children}
    </group>
  )
}

function Rig({ camera: c }: { camera: Props<string, string>['camera'] }) {
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const aspect = size.width / size.height
    const k = POSTER ? (c.posterZ ?? c.z) / c.z : Math.max(1, (mobile ? 0.78 * (c.phone ?? 1) : 1.45) / aspect)
    cam.position.set(0, c.look + (c.y - c.look) * k, c.z * k)
    cam.lookAt(0, c.look, 0)
    cam.setViewOffset(size.width, size.height, mobile || POSTER ? 0 : -0.19 * size.width, (mobile && !POSTER ? 0.15 : 0.02) * size.height, size.width, size.height)
  }, -1)
  return null
}

export function StylePage<M extends string, P extends string | number>(p: Props<M, P>) {
  const original = useMemo(createOriginalEffect, [])
  const preload = useMemo(() => [p.fx], [p.fx])
  const [mobile] = useState(() => window.innerWidth < 760)
  const split = useOriginalSplit(mobile ? 0.5 : 0.68)
  const spin = useMotionValue(0)
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const glide = useRef<{ stop: () => void } | null>(null)
  const label = p.modes.find((m) => m.id === p.mode)!.label
  const i = p.param.items.findIndex((o) => o.value === p.param.value)

  const up = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    if (p.onDraw) return
    glide.current = animate(spin, spin.get(), { type: 'inertia', velocity: spin.getVelocity(), power: 0.5, timeConstant: 700 })
  }
  return (
    <div
      className={`stage stp${split.open ? ' stp-split' : ''}`}
      style={{ background: p.background, '--soft-bg': p.soft } as React.CSSProperties}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock, .osplit-knob')) return
        glide.current?.stop()
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
        if (p.onDraw) p.onDraw(e.clientX / window.innerWidth, e.clientY / window.innerHeight, e.clientX / window.innerWidth, e.clientY / window.innerHeight)
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        p.onPointer?.((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
        if (drag.current?.id !== e.pointerId) return
        if (p.onDraw) p.onDraw(drag.current.x / window.innerWidth, drag.current.y / window.innerHeight, e.clientX / window.innerWidth, e.clientY / window.innerHeight)
        else spin.set(spin.get() + (e.clientX - drag.current.x) * 0.008)
        drag.current.x = e.clientX
        drag.current.y = e.clientY
      }}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <style>{css}</style>
      <Canvas shadows="percentage" dpr={[1, 2]} gl={{ antialias: false, alpha: false }} camera={{ fov: p.camera.fov ?? 30, near: 0.5, far: 60 }}>
        <Rig camera={p.camera} />
        <Stylize effect={split.on ? original : p.fx} prev={split.on ? p.fx : null} wipe={split.wipe} background={p.background} preload={preload} />
        {p.lights}
        <Content>{p.children(spin)}</Content>
      </Canvas>
      <div className="overlay">
        <div className="hero-copy">
          <div className="scrim" />
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
            <p className="kicker">
              <i style={{ background: p.accent }} />
              {p.kicker}
            </p>
            <h1>{p.title}</h1>
            <p className="stp-text">{p.text}</p>
            <div className="stp-note">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={p.note}
                  initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }}
                  transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                >
                  {p.note}
                </motion.p>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
        <OriginalSplit split={split} label={label} />
        <div className="dock">
          <Seg items={p.modes.map((m) => ({ value: m.id, label: m.label }))} value={p.mode} onChange={p.onMode} />
          <span className="dock-sep" />
          {mobile ? (
            <button className="seg" onClick={() => p.param.onChange(p.param.items[(i + 1) % p.param.items.length].value)}>
              <span>
                {p.param.label} <b>{p.param.items[i]?.label}</b>
              </span>
            </button>
          ) : (
            <>
              <span className="stp-lbl">{p.param.label}</span>
              <Seg items={p.param.items} value={p.param.value} onChange={p.param.onChange} />
            </>
          )}
          <span className="dock-sep" />
          <button className="seg" aria-pressed={split.open} onClick={split.toggle}>
            {split.open && <motion.span layoutId="stp-split" className="seg-bg" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
            <span>原图</span>
          </button>
        </div>
        <p className="hint">{p.hint}</p>
      </div>
    </div>
  )
}

/** turns its children with the turntable plus a slow drift of its own */
export function Turntable({ spin, speed = 0.16, sway = 0, start = 0, children }: { spin: MotionValue<number>; speed?: number; sway?: number; start?: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    if (!POSTER) t.current += Math.min(dt, 1 / 30)
    g.current!.rotation.y = start + spin.get() + (sway ? Math.sin(t.current * speed * 2) * sway : t.current * speed)
  })
  return <group ref={g}>{children}</group>
}

const css = `
.stp { cursor: grab; touch-action: none; }
.stp:active { cursor: grabbing; }
.stp canvas { display: block; }
.stp .hero-copy { pointer-events: none; width: min(420px, calc(100% - 48px)); }
.stp .hero-copy h1 { font-size: clamp(38px, 4.3vw, 60px); }
.stp-note { min-height: 28px; }
.stp-note p { margin-top: 20px; font-size: 13.5px; color: var(--fg); }
.stp-lbl { font: 500 12px/1 var(--sans); color: var(--fg-2); margin: 0 2px 0 8px; white-space: nowrap; }
.stp .seg b { font-weight: 600; color: var(--fg); }
.stp .scrim { left: -180px; right: -170px; height: 640px; background: radial-gradient(closest-side, var(--soft-bg) 0%, color-mix(in srgb, var(--soft-bg) 88%, transparent) 50%, color-mix(in srgb, var(--soft-bg) 45%, transparent) 76%, transparent 100%); }
.stp .hint { transition: opacity .3s; padding: 6px 11px; margin: 0; border-radius: 999px; background: color-mix(in srgb, var(--soft-bg) 82%, transparent); }
.stp-split .hint { opacity: 0; }
@media (max-width: 760px) {
  .stp .hero-copy { transition: opacity .3s; }
  .stp-split .hero-copy { opacity: 0; }
  .stp .hero-copy h1 { font-size: 30px; }
  .stp .hero-copy .kicker { margin-bottom: 12px; }
  .stp-text { display: none; }
  .stp-note p { margin-top: 10px; }
  .stp .dock .seg { padding: 0 10px; }
}
`
