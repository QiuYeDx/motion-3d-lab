import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, animate, motion, useMotionValue, type MotionValue } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useLook, type Look } from '../../lib/look'
import { SHOT, shoot, type SetName, type Shot } from './depthPhotoScenes'

/*
 * 照片变立体 — one flat picture and one grey picture that says how near everything is. For every pixel the shader walks
 * from near to far until it meets the surface (parallax occlusion mapping), then a second pass opens the aperture:
 * whatever is off the focal plane spreads into a disc. Your own photo starts with a guessed depth; the brush only has to
 * be rough, because a colour-guided filter pulls every stroke to the nearest edge in the picture.
 */

type Pick = SetName | 'own'
const PICKS: { value: Pick; label: string }[] = [
  { value: 'town', label: '玩具小镇' },
  { value: 'alley', label: '灯笼巷' },
  { value: 'fruit', label: '静物' },
]
const DW = 384 // size of the hand-painted depth map

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
/** clean up the depth: samples get slightly fatter foregrounds, photos are snapped to colour edges */
const REFINE = /* glsl */ `
precision highp float;
uniform sampler2D uColor, uRaw; uniform float uOwn; uniform vec2 uPx;
varying vec2 vUv;
void main() {
  float d;
  if (uOwn < 0.5) {
    d = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) d = max(d, texture2D(uRaw, vUv + vec2(x, y) * uPx * 1.5).r);
  } else {
    vec3 c = texture2D(uColor, vUv).rgb; float s = 0.0, w = 0.0;
    for (int y = -7; y <= 7; y++) for (int x = -7; x <= 7; x++) {
      vec2 o = vec2(x, y);
      vec2 q = vUv + o * uPx * 3.4;
      vec3 e = texture2D(uColor, q).rgb - c;
      float k = exp(-dot(o, o) / 38.0 - dot(e, e) * 130.0) + 1e-4;
      s += texture2D(uRaw, q).r * k; w += k;
    }
    d = s / w;
  }
  gl_FragColor = vec4(d, d, d, 1.0);
}`
const WARP = /* glsl */ `
precision highp float;
uniform sampler2D uColor, uDepth; uniform vec2 uEye, uFit; uniform float uFocus, uLinear;
varying vec2 vUv;
float D(vec2 p) { return textureLod(uDepth, p, 0.0).r; }
void main() {
  vec2 p = (vUv - 0.5) * uFit + 0.5;
  vec2 q = p; float hit = 0.0, prev = 1.0;
  // from the nearest layer to the farthest; the first one the picture reaches is what this eye sees
  for (int i = 0; i <= 40; i++) {
    float l = 1.0 - float(i) / 40.0;
    q = p + uEye * (l - uFocus);
    if (D(q) >= l) { hit = l; break; }
    prev = l;
  }
  float a = hit, b = prev;
  for (int i = 0; i < 5; i++) { float m = (a + b) * 0.5; if (D(p + uEye * (m - uFocus)) >= m) a = m; else b = m; }
  q = p + uEye * (a - uFocus);
  vec3 c = textureLod(uColor, clamp(q, 0.001, 0.999), 0.0).rgb;
  if (uLinear > 0.5) {
    c = max(c, 0.0); c = c * (1.0 + c * 0.08) / (1.0 + c * 0.42) * 1.18;   // gentle shoulder
  } else c = pow(c, vec3(2.2));
  float inside = step(abs(p.x - 0.5), 0.5) * step(abs(p.y - 0.5), 0.5);
  gl_FragColor = vec4(c * inside, inside > 0.5 ? D(q) : uFocus);
}`
const LENS = /* glsl */ `
precision highp float;
uniform sampler2D uTex, uDepth; uniform vec2 uRes, uFit, uCur; uniform float uFocus, uOpen, uMap, uBrush, uTime;
varying vec2 vUv;
vec3 ramp(float d) {
  vec3 a = vec3(0.10, 0.07, 0.26), b = vec3(0.63, 0.18, 0.42), c = vec3(0.98, 0.55, 0.30), e = vec3(1.0, 0.95, 0.72);
  return d < 0.33 ? mix(a, b, d * 3.0) : d < 0.66 ? mix(b, c, d * 3.0 - 1.0) : mix(c, e, d * 3.0 - 2.0);
}
void main() {
  vec4 c0 = texture2D(uTex, vUv);
  float asp = uRes.x / uRes.y;
  float r0 = abs(c0.a - uFocus) * uOpen;
  float maxR = uOpen * 0.8;
  vec3 s = c0.rgb; float w = 1.0;
  float spin = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
  if (uOpen > 0.0005) for (int i = 1; i < 56; i++) {
    float t = sqrt(float(i) / 56.0), a = float(i) * 2.39996 + spin * 0.12;
    float r = t * maxR;
    vec4 c = texture2D(uTex, vUv + vec2(cos(a) / asp, sin(a)) * r);
    // a sample reaches this pixel if its own disc is that big; things behind never bleed over what is sharp in front
    float cr = abs(c.a - uFocus) * uOpen;
    if (c.a < c0.a) cr = min(cr, r0);
    float k = smoothstep(r - 0.0012, r + 0.0012, cr);
    float hot = 1.0 + 3.0 * smoothstep(0.75, 1.6, max(c.r, max(c.g, c.b)));
    s += c.rgb * k * hot; w += k * hot;
  }
  vec3 col = s / w;
  float vig = smoothstep(1.25, 0.35, length((vUv - 0.5) * vec2(1.1, 1.0)) * 1.25);
  col *= mix(0.62, 1.0, vig);
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  if (uMap > 0.001) {
    float d = c0.a;
    vec3 m = ramp(d) * (0.9 + 0.1 * step(0.5, fract(d * 14.0)));
    float edge = smoothstep(0.02, 0.0, abs(d - uFocus));
    m = mix(m, vec3(0.45, 1.0, 0.85), edge * 0.7);
    // the map is wiped in from the left
    col = mix(col, m, step(vUv.x, uMap * 1.001));
  }
  if (uBrush > 0.0) {
    float q = length((vUv - uCur) * vec2(asp, 1.0)), e = 1.5 / uRes.y;
    col = mix(col, vec3(1.0), 0.9 * smoothstep(e * 1.6, e * 0.4, abs(q - uBrush)));
  }
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(41.7, 289.1)) + uTime) * 43758.5453) - 0.5) * 0.018;
  gl_FragColor = vec4(col, 1.0);
}`

type Own = { tex: THREE.Texture; aspect: number; paint: Float32Array; h: number }
type Api = {
  /** depth under a point of the screen (0 … 1, y down) */
  probe: (x: number, y: number) => number
  dab: (x: number, y: number, r: number, to: number) => void
}
type Ctl = { focus: MotionValue<number>; open: MotionValue<number>; map: MotionValue<number>; cur: { x: number; y: number; r: number } }

function guessDepth(img: CanvasImageSource, w: number, h: number) {
  // no neural net here, just what is usually true: low and central is near, high and pale is far
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0, w, h)
  const px = g.getImageData(0, 0, w, h).data
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = ((h - 1 - y) * w + x) * 4
      const v = y / h // 0 at the bottom of the picture
      const u = (x / w - 0.5) * 2
      const mx = Math.max(px[i], px[i + 1], px[i + 2]) / 255
      const mn = Math.min(px[i], px[i + 1], px[i + 2]) / 255
      const ground = 1 - Math.min(1, v * 1.25)
      const subject = Math.exp(-(u * u * 2.6 + (v - 0.42) * (v - 0.42) * 7))
      const haze = mx * (1 - (mx - mn)) * v
      out[y * w + x] = Math.min(1, Math.max(0, ground * 0.62 + subject * 0.42 - haze * 0.3 + 0.06))
    }
  return out
}

function Photo({ look, pick, own, ctl, api, onReady }: { look: Look; pick: Pick; own: Own | null; ctl: Ctl; api: { current: Api | null }; onReady: (p: Pick, focus: number) => void }) {
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const S = useMemo(() => {
    const mat = (f: string, u: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false })
    const v = (x: unknown) => ({ value: x })
    const scene = new THREE.Scene()
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
    quad.frustumCulled = false
    scene.add(quad)
    return {
      scene,
      quad,
      cam: new THREE.Camera(),
      refine: mat(REFINE, { uColor: v(null), uRaw: v(null), uOwn: v(0), uPx: v(new THREE.Vector2()) }),
      warp: mat(WARP, { uColor: v(null), uDepth: v(null), uEye: v(new THREE.Vector2()), uFit: v(new THREE.Vector2(1, 1)), uFocus: v(0.5), uLinear: v(1) }),
      lens: mat(LENS, { uTex: v(null), uDepth: v(null), uRes: v(new THREE.Vector2(1, 1)), uFit: v(new THREE.Vector2(1, 1)), uCur: v(new THREE.Vector2(-9, -9)), uFocus: v(0.5), uOpen: v(0), uMap: v(0), uBrush: v(0), uTime: v(0) }),
      depth: new THREE.WebGLRenderTarget(SHOT.dw, SHOT.dh, { type: THREE.HalfFloatType, depthBuffer: false }),
      frame: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }),
      shots: {} as Partial<Record<SetName, Shot>>,
      raw: null as THREE.DataTexture | null,
      now: null as { pick: Pick; aspect: number; read: Float32Array; w: number; h: number } | null,
      dirty: false,
      fit: new THREE.Vector2(1, 1),
      t: 0,
      programs: false,
    }
  }, [])
  const cb = useRef(onReady)
  cb.current = onReady

  // compile the three passes before anything is drawn, then develop the chosen picture
  useEffect(() => {
    let dead = false
    ;(async () => {
      if (!S.programs) {
        const tmp = new THREE.Scene()
        for (const m of [S.refine, S.warp, S.lens]) tmp.add(new THREE.Mesh(S.quad.geometry, m))
        gl.setRenderTarget(S.frame)
        const a = gl.compileAsync(tmp, S.cam)
        gl.setRenderTarget(null)
        const b = gl.compileAsync(tmp, S.cam)
        await Promise.all([a, b])
        S.programs = true
      }
      if (dead) return
      if (pick === 'own') {
        if (!own) return
        S.raw?.dispose()
        S.raw = new THREE.DataTexture(own.paint, DW, own.h, THREE.RedFormat, THREE.FloatType)
        S.raw.minFilter = S.raw.magFilter = THREE.LinearFilter
        S.raw.needsUpdate = true
        S.refine.uniforms.uColor.value = own.tex
        S.refine.uniforms.uRaw.value = S.raw
        S.refine.uniforms.uOwn.value = 1
        S.warp.uniforms.uColor.value = own.tex
        S.warp.uniforms.uLinear.value = 0
        S.now = { pick, aspect: own.aspect, read: own.paint, w: DW, h: own.h }
        S.dirty = true
        cb.current(pick, 0.55)
        return
      }
      const shot = (S.shots[pick] ??= await shoot(gl, pick))
      if (dead) return
      S.refine.uniforms.uRaw.value = shot.depth.texture
      S.refine.uniforms.uOwn.value = 0
      S.warp.uniforms.uColor.value = shot.color.texture
      S.warp.uniforms.uLinear.value = 1
      S.now = { pick, aspect: SHOT.w / SHOT.h, read: shot.read, w: SHOT.dw, h: SHOT.dh }
      S.dirty = true
      cb.current(pick, shot.focus)
    })()
    return () => {
      dead = true
    }
  }, [S, gl, pick, own])

  useEffect(() => {
    api.current = {
      probe: (x, y) => {
        const n = S.now
        if (!n) return 0.5
        const u = Math.min(0.999, Math.max(0, (x - 0.5) * S.fit.x + 0.5))
        const v = Math.min(0.999, Math.max(0, (0.5 - y) * S.fit.y + 0.5))
        return n.read[Math.floor(v * n.h) * n.w + Math.floor(u * n.w)]
      },
      dab: (x, y, r, to) => {
        const n = S.now
        if (!n || n.pick !== 'own') return
        const cx = ((x - 0.5) * S.fit.x + 0.5) * n.w
        const cy = ((0.5 - y) * S.fit.y + 0.5) * n.h
        const R = r * S.fit.y * n.h
        for (let j = Math.max(0, Math.floor(cy - R)); j < Math.min(n.h, cy + R); j++)
          for (let i = Math.max(0, Math.floor(cx - R)); i < Math.min(n.w, cx + R); i++) {
            const q = Math.hypot(i - cx, j - cy) / R
            if (q >= 1) continue
            const k = (1 - q * q) * 0.075
            const a = j * n.w + i
            n.read[a] += (to - n.read[a]) * k
          }
        S.raw!.needsUpdate = true
        S.dirty = true
      },
    }
  }, [S, api])

  useFrame((_, raw) => {
    const n = S.now
    if (!n) {
      gl.setRenderTarget(null)
      gl.clear()
      return
    }
    if (!POSTER) S.t += Math.min(raw, 0.05)
    const W = Math.round(size.width * dpr)
    const H = Math.round(size.height * dpr)
    if (S.frame.width !== W || S.frame.height !== H) S.frame.setSize(W, H)
    const draw = (m: THREE.Material, to: THREE.WebGLRenderTarget | null) => {
      S.quad.material = m
      gl.setRenderTarget(to)
      gl.render(S.scene, S.cam)
    }
    if (S.dirty) {
      S.dirty = false
      S.refine.uniforms.uPx.value.set(1 / SHOT.dw, 1 / SHOT.dh)
      draw(S.refine, S.depth)
    }
    // samples always fill the screen; a photo of a very different shape is shown whole
    const view = size.width / size.height
    const k = n.aspect / view
    const whole = n.pick === 'own' && (k > 1.7 || k < 0.6)
    const zoom = whole ? 1.0 : 0.94
    if (k > 1 !== whole) S.fit.set((1 / k) * zoom, zoom)
    else S.fit.set(zoom, k * zoom)
    if (whole) S.fit.set(k > 1 ? 1 : 1 / k, k > 1 ? k : 1).multiplyScalar(1.04)
    const f = ctl.focus.get()
    const w = S.warp.uniforms
    w.uDepth.value = S.depth.texture
    w.uFit.value.copy(S.fit)
    w.uFocus.value = f
    const reach = 0.062 * Math.min(1, S.fit.x + 0.25)
    w.uEye.value.set(look.x.get() * reach, -look.y.get() * reach * 0.62 * n.aspect * 0.7)
    draw(S.warp, S.frame)
    const l = S.lens.uniforms
    l.uTex.value = S.frame.texture
    l.uRes.value.set(W, H)
    l.uFocus.value = f
    l.uOpen.value = ctl.open.get() * 0.052
    l.uMap.value = ctl.map.get()
    l.uTime.value = S.t % 10
    l.uCur.value.set(ctl.cur.x, 1 - ctl.cur.y)
    l.uBrush.value = ctl.cur.r
    draw(S.lens, null)
  }, 1)
  return null
}

export default function DepthPhoto() {
  const look = useLook({ poster: [0.35, -0.2], stiffness: 70, damping: 18 })
  const [pick, setPick] = useState<Pick>(POSTER ? 'alley' : 'town')
  const [shown, setShown] = useState<Pick | null>(null)
  const [own, setOwn] = useState<Own | null>(null)
  const [map, setMap] = useState(false)
  const [tool, setTool] = useState<'focus' | 'near' | 'far'>('focus')
  const [f, setF] = useState(55)
  const [mark, setMark] = useState<{ x: number; y: number; k: number } | null>(null)
  const [over, setOver] = useState(false)
  const focus = useMotionValue(0.5)
  const open = useMotionValue(0.55)
  const mapV = useMotionValue(0)
  const ctl = useMemo<Ctl>(() => ({ focus, open, map: mapV, cur: { x: -9, y: -9, r: 0 } }), [focus, open, mapV])
  const api = useRef<Api | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const painting = useRef(false)
  const touched = useRef(false)

  const ready = useCallback(
    (p: Pick, to: number) => {
      setShown(p)
      focus.set(to)
      touched.current = false
    },
    [focus],
  )
  // with nobody there, the focus drifts through the picture by itself
  useEffect(() => {
    if (POSTER || !shown || shown === 'own') return
    const at = focus.get()
    const a = animate(focus, [at, at, 0.12, 0.12, 0.9, 0.9, at], { duration: 15, times: [0, 0.18, 0.34, 0.5, 0.68, 0.84, 1], ease: 'easeInOut', repeat: Infinity })
    stopAuto.current = () => a.stop()
    return () => a.stop()
  }, [shown, focus])
  const stopAuto = useRef(() => {})
  const wipe = (on: boolean) => {
    setMap(on)
    animate(mapV, on ? 1 : 0, { duration: 0.8, ease: [0.6, 0, 0.1, 1] })
  }
  const load = async (fl?: File | null) => {
    if (!fl || !fl.type.startsWith('image/')) return
    const bmp = await createImageBitmap(fl).catch(() => null)
    if (!bmp) return
    // stays in this tab: drawn to a canvas, never uploaded anywhere
    const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * k)
    c.height = Math.round(bmp.height * k)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close()
    own?.tex.dispose()
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.NoColorSpace
    tex.generateMipmaps = false
    tex.minFilter = THREE.LinearFilter
    const h = Math.max(8, Math.round((DW * c.height) / c.width))
    setOwn({ tex, aspect: c.width / c.height, paint: guessDepth(c, DW, h), h })
    setPick('own')
    setTool('focus')
  }
  const brushR = 0.075
  const at = (e: React.PointerEvent) => {
    const b = stage.current!.getBoundingClientRect()
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] as const
  }
  const isOwn = pick === 'own'
  return (
    <div
      ref={stage}
      className="stage dph"
      data-tool={isOwn ? tool : 'focus'}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        load(e.dataTransfer.files[0])
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock, .dph-own')) return
        const [x, y] = at(e)
        if (isOwn && tool !== 'focus') {
          painting.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          api.current?.dab(x, y, brushR, tool === 'near' ? 1 : 0)
          return
        }
        stopAuto.current()
        const d = api.current?.probe(x, y) ?? 0.5
        animate(focus, d, { type: 'spring', stiffness: 90, damping: 17 })
        setMark((m) => ({ x, y, k: (m?.k ?? 0) + 1 }))
      }}
      onPointerMove={(e) => {
        const [x, y] = at(e)
        const brush = isOwn && tool !== 'focus'
        Object.assign(ctl.cur, { x, y, r: brush && !(e.target as HTMLElement).closest('.dock, .dph-own') ? brushR : 0 })
        if (painting.current) api.current?.dab(x, y, brushR, tool === 'near' ? 1 : 0)
      }}
      onPointerUp={() => (painting.current = false)}
      onPointerCancel={() => (painting.current = false)}
    >
      <style>{css}</style>
      <Canvas flat linear dpr={[1, 1.75]} gl={{ antialias: false, alpha: false }} onCreated={({ gl }) => gl.setClearColor('#14161c')}>
        <Photo look={look} pick={pick} own={own} ctl={ctl} api={api} onReady={ready} />
      </Canvas>
      <motion.div className="dph-veil" initial={false} animate={{ opacity: shown === pick ? 0 : 1 }} transition={{ duration: 0.45 }} />
      <AnimatePresence>
        {mark && (
          <motion.i key={mark.k} className="dph-mark" style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%` }} initial={{ opacity: 0, scale: 1.7 }} animate={{ opacity: [0, 1, 1, 0], scale: [1.7, 1, 1, 1] }} transition={{ duration: 1.3, times: [0, 0.18, 0.7, 1] }} />
        )}
      </AnimatePresence>
      <div className="overlay">
        <div className="dph-copy">
          <h1>
            {map ? (
              '这张图只记远近'
            ) : (
              <>
                <span>照片是平的，</span>
                <span>看着不是</span>
              </>
            )}
          </h1>
          <p>{map ? '越亮越近，越暗越远，绿线是对焦的位置。画面跟着视线错开多少，全由它决定。' : isOwn ? '先猜了一份远近，不对的地方用笔刷改。刷得粗一点没关系，它会自己贴到物体边缘。' : '移动鼠标，近处和远处会错开。点哪里，焦点就落在哪里。'}</p>
        </div>
        {isOwn && (
          <div className="dph-own">
            <Seg
              items={[
                { value: 'focus' as const, label: '对焦' },
                { value: 'near' as const, label: '刷近' },
                { value: 'far' as const, label: '刷远' },
              ]}
              value={tool}
              onChange={(t) => {
                setTool(t)
                if (t !== 'focus' && !map) wipe(true)
                if (t === 'focus') wipe(false)
              }}
            />
            <span className="dock-sep" />
            <button className="seg" onClick={() => file.current?.click()}>
              <span>换一张</span>
            </button>
          </div>
        )}
        <div className="dock">
          {look.canTilt && (
            <button className="seg" onClick={look.enableTilt}>
              <span>倾斜来看</span>
            </button>
          )}
          <Seg items={[...PICKS, { value: 'own' as Pick, label: own ? '我的照片' : '放自己的照片' }]} value={pick} onChange={(v) => (v === 'own' && !own ? file.current?.click() : (setPick(v), setTool('focus')))} />
          <span className="dock-sep" />
          <label className="dph-f">
            <span>光圈</span>
            <input
              type="range"
              min={0}
              max={100}
              value={f}
              onChange={(e) => {
                setF(+e.target.value)
                open.set(+e.target.value / 100)
              }}
            />
          </label>
          <button className="seg" aria-pressed={map} onClick={() => wipe(!map)}>
            <span>深度图</span>
          </button>
        </div>
        <p className="hint">点一下对焦 · 也可以把照片拖进来</p>
      </div>
      {over && <div className="dph-drop">松手，把这张照片变立体</div>}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => (load(e.target.files?.[0]), (e.target.value = ''))} />
    </div>
  )
}

const css = `
.dph { background: #14161c; cursor: crosshair; touch-action: none; user-select: none; -webkit-user-select: none; }
.dph[data-tool='near'], .dph[data-tool='far'] { cursor: none; }
.dph .dock, .dph-own { cursor: default; }
.dph canvas { display: block; }
.dph-veil { position: absolute; inset: 0; background: #14161c; pointer-events: none; }
.dph-copy { position: absolute; left: clamp(24px, 4vw, 60px); bottom: 104px; width: min(430px, calc(100% - 48px)); color: #fff; pointer-events: none !important; text-shadow: 0 1px 18px rgba(0,0,0,.7), 0 0 4px rgba(0,0,0,.35); isolation: isolate; }
.dph-copy::before { content: ''; position: absolute; z-index: -1; inset: -80px -120px -70px -100px; background: radial-gradient(closest-side, rgba(8,9,14,.62), rgba(8,9,14,.34) 55%, transparent); }
.dph-copy h1 { margin: 0; font: 600 clamp(28px, 3.2vw, 46px)/1.12 var(--display); letter-spacing: -.03em; }
.dph-copy h1 span { display: inline-block; }
.dph-copy p { margin: 12px 0 0; font-size: 15px; line-height: 1.75; color: rgba(255,255,255,.88); }
.dph-mark { position: absolute; width: 74px; height: 74px; margin: -37px 0 0 -37px; border-radius: 10px; box-shadow: inset 0 0 0 1.5px #ffd36b, 0 0 12px rgba(0,0,0,.35); pointer-events: none; }
.dph-f { display: flex; align-items: center; gap: 8px; padding: 0 8px 0 12px; font-size: 13px; color: var(--fg-2); flex: none; }
.dph-f input { width: 96px; accent-color: #f0a35a; }
.dph-own { position: absolute; left: 50%; bottom: 76px; transform: translateX(-50%); display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 999px; background: var(--glass); box-shadow: inset 0 0 0 1px var(--glass-line); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.dph-drop { position: absolute; inset: 14px; display: grid; place-items: center; border-radius: 20px; background: rgba(12,13,18,.72); box-shadow: inset 0 0 0 2px #f0a35a; color: #fff; font: 600 24px/1 var(--display); pointer-events: none; }
@media (max-width: 760px) {
  .dph-copy { bottom: 132px; }
  .dph-copy p { font-size: 14px; }
  .dph .dock .seg { padding: 0 10px; flex: none; }
  .dph-f input { width: 64px; }
}
`
