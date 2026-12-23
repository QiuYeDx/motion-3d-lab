import { PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BigLabel } from '../../components/BigLabel'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'
import { FIELD_H, FIELD_W, SDF_FRAG, SDF_VERT, TEX_H, TEX_W, wordField } from './sdfTypeShader'

/*
 * SDF 字体 — a word becomes a distance field, and the field becomes a solid (see sdfTypeShader). Because a distance is
 * just a number, everything here is arithmetic on it: two words blend by mixing their fields, a balloon is a bigger
 * rounding radius, melting is the minimum of the word and itself a little lower.
 */

type Look = 'extrude' | 'puff' | 'melt' | 'slice'
type Skin = 'coral' | 'indigo' | 'chrome'

const LOOKS: { value: Look; label: string; word: string; sub: string }[] = [
  { value: 'extrude', label: '挤出', word: 'MOTION', sub: '给平面的距离场一个厚度，再磨圆边角' },
  { value: 'puff', label: '充气', word: '气球', sub: '把圆角半径加大，笔画就鼓成气球' },
  { value: 'melt', label: '融化', word: 'MELT', sub: '再算一张带滴痕的距离场，慢慢混过去' },
  { value: 'slice', label: '切片', word: 'SLICE', sub: '横着切成薄片，每片各自滑动、转动' },
]
const SKINS: { id: Skin; label: string; a: string; b: string; top: string; low: string; chrome: number }[] = [
  { id: 'coral', label: '珊瑚', a: '#ff3d24', b: '#ff9a3c', top: '#f6f0e6', low: '#e9ddcd', chrome: 0 },
  { id: 'indigo', label: '靛蓝', a: '#2b35e0', b: '#8a6bff', top: '#eef0f7', low: '#d5daea', chrome: 0 },
  { id: 'chrome', label: '液态铬', a: '#a9b2c0', b: '#dfe3ea', top: '#f0efec', low: '#cfcdc8', chrome: 1 },
]
const MAX_LEN = 8

type Ctl = {
  puff: MotionValue<number>
  melt: MotionValue<number>
  slice: MotionValue<number>
  morph: MotionValue<number> // 0 → slot A, 1 → slot B
  chrome: MotionValue<number>
  yaw: MotionValue<number>
  pitch: MotionValue<number>
  skin: (typeof SKINS)[number]
  /** loads a word into slot 0 / 1 */
  load: (slot: 0 | 1, word: string) => void
}

const _c = new THREE.Color()

function Word({ ctl }: { ctl: Ctl }) {
  const gl = useThree((s) => s.gl)
  const px = useRef(0)
  const t = useRef(POSTER ? 2 : 0)
  useScreenWarmup()

  const S = useMemo(() => {
    const field = new Float32Array(TEX_W * TEX_H * 4)
    const slots = [0, 1].map(() => {
      const half = new Uint16Array(TEX_W * TEX_H * 4)
      const tex = new THREE.DataTexture(half, TEX_W, TEX_H, THREE.RGBAFormat, THREE.HalfFloatType)
      tex.minFilter = tex.magFilter = THREE.LinearFilter
      return { half, tex }
    })
    const s = ctl.skin
    const mat = new THREE.ShaderMaterial({
      vertexShader: SDF_VERT,
      fragmentShader: SDF_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tA: { value: slots[0].tex },
        tB: { value: slots[1].tex },
        uMorph: { value: 0 },
        uPuff: { value: 0 },
        uMelt: { value: 0 },
        uSlice: { value: 0 },
        uTime: { value: 0 },
        uYaw: { value: 0 },
        uPx: { value: 0.001 },
        uInvProj: { value: new THREE.Matrix4() },
        uCamWorld: { value: new THREE.Matrix4() },
        uCam: { value: new THREE.Vector3() },
        uColA: { value: new THREE.Color(s.a) },
        uColB: { value: new THREE.Color(s.b) },
        uChrome: { value: s.chrome },
        uBgTop: { value: new THREE.Color(s.top) },
        uBgLow: { value: new THREE.Color(s.low) },
      },
    })
    const load = (slot: 0 | 1, word: string) => {
      wordField(word, field)
      const { half, tex } = slots[slot]
      for (let i = 0; i < half.length; i++) if (i % 4 < 3) half[i] = THREE.DataUtils.toHalfFloat(field[i])
      tex.needsUpdate = true
    }
    load(0, POSTER ? LOOKS[1].word : LOOKS[0].word)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    return { slots, mat, geo, load }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctl])
  // StrictMode builds the memo twice: hand out the loader of the copy that is really on screen
  useLayoutEffect(() => void (ctl.load = S.load), [ctl, S])
  useEffect(
    () => () => {
      S.slots.forEach((s) => s.tex.dispose())
      S.mat.dispose()
      S.geo.dispose()
    },
    [S],
  )

  useFrame(({ camera, size, pointer }, raw) => {
    const dt = Math.min(raw, 1 / 30)
    t.current += dt
    const cam = camera as THREE.PerspectiveCamera
    const mobile = size.width < 760
    const aspect = size.width / size.height
    // frame the word by its width, whatever the window
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    const dist = Math.max(FIELD_H * 0.86, (FIELD_W * (mobile ? 0.96 : 1.08)) / aspect) / (2 * tan) + 0.6
    px.current += ((POSTER || mobile ? 0 : pointer.x) - px.current) * (1 - Math.exp(-dt * 3))
    const yaw = (POSTER ? 0.36 : Math.sin(t.current * 0.45) * 0.3) + ctl.yaw.get() - px.current * 0.16
    const pitch = THREE.MathUtils.clamp(0.17 + ctl.pitch.get(), 0.02, 1.1)
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist - 0.1, Math.cos(yaw) * Math.cos(pitch) * dist)
    cam.lookAt(0, -0.14, 0)
    cam.setViewOffset(size.width, size.height, 0, (POSTER ? 0 : mobile ? 0.1 : 0.06) * size.height, size.width, size.height)
    cam.updateMatrixWorld()
    const U = S.mat.uniforms
    U.uInvProj.value.copy(cam.projectionMatrixInverse)
    U.uCamWorld.value.copy(cam.matrixWorld)
    U.uCam.value.copy(cam.position)
    U.uYaw.value = yaw
    U.uPx.value = (2 * tan) / (size.height * gl.getPixelRatio())
    U.uTime.value = t.current
    U.uMorph.value = ctl.morph.get()
    U.uPuff.value = ctl.puff.get()
    U.uMelt.value = ctl.melt.get()
    U.uSlice.value = ctl.slice.get()
    U.uChrome.value = ctl.chrome.get()
    const k = 1 - Math.exp(-dt * 5)
    const s = ctl.skin
    U.uColA.value.lerp(_c.set(s.a), k)
    U.uColB.value.lerp(_c.set(s.b), k)
    U.uBgTop.value.lerp(_c.set(s.top), k)
    U.uBgLow.value.lerp(_c.set(s.low), k)
  })

  return <mesh geometry={S.geo} material={S.mat} frustumCulled={false} />
}

/* ------------------------------------------------------------------ page */

export default function SdfType() {
  const first: Look = POSTER ? 'puff' : 'extrude'
  const ctl = useMemo<Ctl>(
    () => ({
      puff: motionValue(POSTER ? 1 : 0),
      melt: motionValue(0),
      slice: motionValue(0),
      morph: motionValue(0),
      chrome: motionValue(0),
      yaw: motionValue(0),
      pitch: motionValue(0),
      skin: SKINS[0],
      load: () => {},
    }),
    [],
  )
  const [look, setLook] = useState<Look>(first)
  const [skin, setSkin] = useState<Skin>('coral')
  const [own, setOwn] = useState('')
  const [dpr, setDpr] = useState(1.5)
  const lastUser = useRef(-1e9)
  const lookRef = useRef<Look>(first)
  const ownRef = useRef('')

  /* words live in two slots; the field morphs from one to the other. A word asked for mid-morph waits its turn */
  const shown = useRef({ slot: 0 as 0 | 1, word: POSTER ? LOOKS[1].word : LOOKS[0].word, busy: false, next: null as string | null })
  const say = (word: string) => {
    const s = shown.current
    if (s.busy) {
      s.next = word
      return
    }
    if (word === s.word) return
    s.busy = true
    s.word = word
    s.slot = s.slot === 0 ? 1 : 0
    ctl.load(s.slot, word)
    animate(ctl.morph, s.slot, { duration: 0.95, ease: [0.6, 0, 0.25, 1] }).then(() => {
      s.busy = false
      const n = s.next
      s.next = null
      if (n !== null) say(n)
    })
  }

  const pick = (v: Look) => {
    lookRef.current = v
    setLook(v)
    for (const k of ['puff', 'melt', 'slice'] as const) {
      const on = k === v
      animate(ctl[k], on ? 1 : 0, on && k === 'melt' ? { duration: 3.2, ease: [0.3, 0, 0.3, 1] } : { type: 'spring', stiffness: 70, damping: k === 'puff' && on ? 9 : 17 })
    }
    if (!ownRef.current) say(LOOKS.find((l) => l.value === v)!.word)
  }
  const type = (raw: string) => {
    lastUser.current = performance.now()
    const v = [...raw].slice(0, MAX_LEN).join('')
    setOwn(v)
    ownRef.current = v.trim()
    say(ownRef.current || LOOKS.find((l) => l.value === lookRef.current)!.word)
  }
  const pickSkin = (id: Skin) => {
    lastUser.current = performance.now()
    setSkin(id)
    ctl.skin = SKINS.find((s) => s.id === id)!
    animate(ctl.chrome, ctl.skin.chrome, { duration: 0.7, ease: [0.4, 0, 0.2, 1] })
  }

  // unattended: walk through the looks
  useEffect(() => {
    if (POSTER) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      if (now - lastUser.current < 14000 || now - last < 6200 || document.hidden) return
      last = now
      const i = LOOKS.findIndex((l) => l.value === lookRef.current)
      pick(LOOKS[(i + 1) % LOOKS.length].value)
    }, 400)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)
  const L = LOOKS.find((l) => l.value === look)!
  const K = SKINS.find((s) => s.id === skin)!

  return (
    <div
      className="stage sdt"
      style={{ background: `linear-gradient(${K.top}, ${K.low})` }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        lastUser.current = performance.now()
        glide.current?.stop()
        ctl.pitch.stop()
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        ctl.yaw.set(ctl.yaw.get() - (e.clientX - d.x) * 0.006)
        ctl.pitch.set(THREE.MathUtils.clamp(ctl.pitch.get() + (e.clientY - d.y) * 0.004, -0.15, 0.9))
        d.x = e.clientX
        d.y = e.clientY
      }}
      onPointerUp={(e) => {
        if (drag.current?.id !== e.pointerId) return
        drag.current = null
        // swing back so the word faces the reader again
        const v = ctl.yaw.getVelocity()
        ctl.yaw.set(ctl.yaw.get() - Math.PI * 2 * Math.round(ctl.yaw.get() / (Math.PI * 2)))
        glide.current = animate(ctl.yaw, 0, { type: 'spring', stiffness: 26, damping: 7, velocity: v })
        animate(ctl.pitch, 0, { type: 'spring', stiffness: 40, damping: 12 })
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      <style>{css}</style>
      <Canvas dpr={dpr} camera={{ fov: 30, near: 0.1, far: 60 }} gl={{ antialias: false, alpha: false }}>
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} />
        <Word ctl={ctl} />
      </Canvas>

      <div className="overlay">
        <BigLabel id={look} meta="文字 → 距离场 → 光线步进" title={L.label} sub={L.sub} />
        <div className="dock">
          <Seg
            items={LOOKS}
            value={look}
            onChange={(v) => {
              lastUser.current = performance.now()
              pick(v)
            }}
          />
          <span className="dock-sep" />
          {SKINS.map((s) => (
            <button key={s.id} className="sdt-skin" aria-label={s.label} title={s.label} aria-pressed={skin === s.id} onClick={() => pickSkin(s.id)}>
              {skin === s.id && <motion.span layoutId="sdt-ring" className="sdt-ring" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />}
              <i style={{ background: `linear-gradient(135deg, ${s.a}, ${s.b})` }} />
            </button>
          ))}
          <span className="dock-sep" />
          <input className="sdt-input" value={own} maxLength={MAX_LEN} placeholder="输入你的词" aria-label="输入你的词" onChange={(e) => type(e.target.value)} />
        </div>
        <p className="hint">拖动转动文字</p>
      </div>
    </div>
  )
}

const css = `
.sdt { cursor: grab; touch-action: none; }
.sdt:active { cursor: grabbing; }
.sdt canvas { display: block; }
.sdt .big-label h1 { font-size: clamp(32px, 3.4vw, 48px); }
.sdt-skin { position: relative; flex: none; width: 32px; height: 34px; padding: 0; border: 0; background: none; cursor: pointer; display: grid; place-items: center; }
.sdt-skin i { width: 18px; height: 18px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); }
.sdt-ring { position: absolute; left: 3px; top: 4px; width: 26px; height: 26px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--fg); }
.sdt-input {
  width: 116px; height: 34px; padding: 0 14px; border: 0; border-radius: 999px; outline: none;
  background: color-mix(in srgb, var(--fg) 6%, transparent); color: var(--fg); font: 500 13px/1 var(--sans);
}
.sdt-input:focus { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--fg) 45%, transparent); }
.sdt-input::placeholder { color: var(--fg-2); }
@media (max-width: 760px) {
  .sdt .dock { left: 16px; right: 16px; transform: none; }
  .sdt .dock .seg { padding: 0 10px; flex: none; }
  .sdt-input { flex: none; width: 104px; font-size: 16px; }
}
`
