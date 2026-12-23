import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { animate, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Seg } from '../../components/Seg'
import { POSTER } from '../../lib/iso'
import { useScreenWarmup } from '../iso/isoWarmup'

/*
 * 万花筒 — the real thing, taken apart: a round cell at the end of the tube holds loose glass that is simulated as
 * colliding discs in the tube's own frame, where turning the tube means turning gravity. The cell is rendered to a
 * texture by transmitted light (overlapping glass multiplies), then a second pass looks at it down the mirrors,
 * folding the view until it lands inside them and losing a little light at every bounce.
 */

const N = 74
const BG = '#0c0a14'

type Mirror = 'tri' | 'six' | 'ten'
type Fill = 'glass' | 'petal' | 'bead'
const MIRRORS: { value: Mirror; label: string; note: string }[] = [
  { value: 'tri', label: '三镜', note: '三面镜子围成三角，图案向四面八方铺满' },
  { value: 'six', label: '六瓣', note: '两面镜子夹 30°，正好映出六瓣' },
  { value: 'ten', label: '十瓣', note: '夹角收到 18°，瓣更窄更密' },
]
const FILLS: { value: Fill; label: string }[] = [
  { value: 'glass', label: '碎玻璃' },
  { value: 'petal', label: '花瓣' },
  { value: 'bead', label: '珠子' },
]
const PALETTE: Record<Fill, string[]> = {
  glass: ['#ff4d3d', '#ff9a2e', '#ffd23f', '#22b573', '#1ba7d8', '#3557e8', '#8a3ff0', '#ff5fa2'],
  petal: ['#ff7f9c', '#ffb3a1', '#ffd9a0', '#c8e6a0', '#8fd3c4', '#f45d7a', '#d98ae0', '#fff0c8'],
  bead: ['#e8343f', '#f2b01e', '#0fa3a3', '#1f5fd0', '#f27a24', '#6b3fc4', '#29a34a', '#f0f0ea'],
}

type Ctl = {
  angle: MotionValue<number>
  held: boolean
  mirror: Mirror
  fill: Fill
  /** 0 three mirrors, 1 two mirrors (cross-faded) */
  mix: MotionValue<number>
  folds: MotionValue<number>
  shake: number
  auto: number
}

/* ------------------------------------------------------------------ the loose pieces */

type Piece = { x: number; y: number; vx: number; vy: number; a: number; w: number; r: number }

function step(ps: Piece[], gx: number, gy: number, dt: number) {
  for (const p of ps) {
    p.vx += gx * dt
    p.vy += gy * dt
    const drag = Math.exp(-dt * 1.4) // the cell is filled with oil
    p.vx *= drag
    p.vy *= drag
    p.w *= Math.exp(-dt * 2.2)
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.a += p.w * dt
  }
  for (let it = 0; it < 3; it++) {
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i]
      for (let j = i + 1; j < ps.length; j++) {
        const q = ps[j]
        const dx = q.x - p.x
        const dy = q.y - p.y
        // pieces are thin: they overlap a good deal before they push
        const min = (p.r + q.r) * 0.62
        const d2 = dx * dx + dy * dy
        if (d2 >= min * min || d2 < 1e-9) continue
        const d = Math.sqrt(d2)
        const nx = dx / d
        const ny = dy / d
        const k = (min - d) * 0.42
        p.x -= nx * k
        p.y -= ny * k
        q.x += nx * k
        q.y += ny * k
        const vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny
        const vt = -(q.vx - p.vx) * ny + (q.vy - p.vy) * nx
        if (vn < 0) {
          p.vx += nx * vn * 0.55
          p.vy += ny * vn * 0.55
          q.vx -= nx * vn * 0.55
          q.vy -= ny * vn * 0.55
        }
        p.w += vt * 0.5
        q.w += vt * 0.5
      }
      const l = Math.hypot(p.x, p.y)
      const max = 1 - p.r * 0.55
      if (l > max) {
        const nx = p.x / l
        const ny = p.y / l
        p.x = nx * max
        p.y = ny * max
        const vn = p.vx * nx + p.vy * ny
        const vt = -p.vx * ny + p.vy * nx
        if (vn > 0) {
          p.vx -= nx * vn * 1.25
          p.vy -= ny * vn * 1.25
        }
        p.vx += ny * vt * 0.12
        p.vy -= nx * vt * 0.12
        p.w -= vt * 0.9
      }
    }
  }
}

/* ------------------------------------------------------------------ shaders */

const PIECE_VERT = /* glsl */ `
attribute vec4 aPose;    // x, y, angle, radius
attribute vec4 aLook;    // rgb, seed
varying vec2 vP;
varying vec3 vC;
varying float vS;
varying float vA;
void main() {
  vP = position.xy * 1.15;
  vC = aLook.rgb;
  vS = aLook.a;
  vA = aPose.z;
  float c = cos(aPose.z), s = sin(aPose.z);
  vec2 p = mat2(c, s, -s, c) * vP * aPose.w + aPose.xy;
  gl_Position = vec4(p, 0.0, 1.0);
}`
const PIECE_FRAG = /* glsl */ `
uniform vec3 uFill;      // weights: glass, petal, bead
varying vec2 vP;
varying vec3 vC;
varying float vS;
varying float vA;
float poly(vec2 p, float n, float skew) {
  p.x *= 1.0 + skew;
  float a = atan(p.x, p.y), k = 6.2831853 / n;
  return cos(floor(0.5 + a / k) * k - a) * length(p) - 0.62;
}
void main() {
  vec2 p = vP;
  // chips: triangles, quads and long splinters
  float g = vS < 0.34 ? poly(p, 3.0, 0.15) : (vS < 0.7 ? poly(p, 4.0, 0.5 * fract(vS * 9.0)) : max(abs(p.x) - 0.92, abs(p.y + p.x * 0.12) - 0.17));
  // petals: a drop with a notch
  float w = 0.52 * sqrt(max(0.0, 1.0 - p.y * p.y)) * (0.78 - 0.36 * p.y);
  float f = max(abs(p.x) - w, abs(p.y) - 0.98);
  f = max(f, 0.10 - length(p - vec2(0.0, 1.0)));
  // beads and rings
  float r = length(p);
  float b = vS < 0.72 ? r - 0.74 : abs(r - 0.66) - 0.17;
  float d = g * uFill.x + f * uFill.y + b * uFill.z;
  float e = fwidth(d);
  float cov = 1.0 - smoothstep(-e, e, d);
  if (cov < 0.002) discard;
  float edge = smoothstep(-0.16, 0.0, d);
  // light through coloured glass: thicker towards the rim, a bright facet that stays put while the piece turns
  vec3 c = pow(vC, vec3(1.15));
  c = mix(c, c * c * 0.62, edge * (0.75 - 0.3 * uFill.y));
  vec2 l = mat2(cos(vA), -sin(vA), sin(vA), cos(vA)) * vec2(-0.5, 0.62);
  float facet = uFill.x * smoothstep(0.0, 0.03, dot(p, normalize(l)) - 0.12) * 0.22;
  float lens = uFill.z * exp(-dot(p - l * 0.42, p - l * 0.42) * 16.0) * 1.1;
  float vein = uFill.y * 0.16 * smoothstep(0.35, 1.0, abs(sin(p.x * 13.0 / (0.35 + 0.65 * w)))) * (1.0 - edge);
  c = c * (1.0 + facet - vein) + lens * (c + 0.25);
  gl_FragColor = vec4(mix(vec3(1.0), c, cov), 1.0);
}`

const VIEW_VERT = 'varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const VIEW_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tCell;
uniform float uAngle;
uniform float uAspect;
uniform vec2 uCentre;
uniform float uZoom;
uniform float uMix;
uniform float uFolds;
uniform float uTime;
varying vec2 vUv;
vec3 cell(vec2 p, float n) {
  // each bounce splits the colours a hair further
  float k = 1.0 + 0.0010 * n;
  vec3 c;
  c.r = texture2D(tCell, p * k * 0.5 + 0.5).r;
  c.g = texture2D(tCell, p * 0.5 + 0.5).g;
  c.b = texture2D(tCell, p / k * 0.5 + 0.5).b;
  return c;
}
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

vec3 three(vec2 p) {
  // an equilateral tube, inradius h: reflect at whichever wall we are behind
  const float h = 0.44;
  float n = 0.0, seam = 1e3;
  for (int i = 0; i < 14; i++) {
    float worst = 0.0; vec2 wn = vec2(0.0);
    for (int k = 0; k < 3; k++) {
      float a = float(k) * 2.0943951 + 1.5707963;
      vec2 m = vec2(cos(a), sin(a));
      float o = dot(p, m) - h;
      if (o > worst) { worst = o; wn = m; }
    }
    if (worst <= 0.0) break;
    p -= 2.0 * worst * wn;
    n += 1.0;
  }
  for (int k = 0; k < 3; k++) {
    float a = float(k) * 2.0943951 + 1.5707963;
    seam = min(seam, h - dot(p, vec2(cos(a), sin(a))));
  }
  return cell(p, n) * pow(0.865, n) * (0.70 + 0.30 * smoothstep(0.0, 0.012, seam));
}
vec3 two(vec2 p) {
  float r = length(p), k = 3.14159265 / uFolds;
  float a = atan(p.y, p.x);
  float n = floor(abs(a) / k);
  a = abs(mod(a + k, 2.0 * k) - k);
  float seam = min(a, k - a) * r;
  // past the rim the polished tube wall mirrors the cell once more
  float ring = floor(r);
  float rr = mod(ring, 2.0) < 0.5 ? r - ring : 1.0 - (r - ring);
  rr = min(rr, 0.985);
  vec3 c = cell(rr * vec2(cos(a), sin(a)), n + ring * 3.0);
  float rim = smoothstep(0.0, 0.012, abs(r - floor(r + 0.5))) ;
  return c * pow(0.955, n) * pow(0.42, ring) * (0.72 + 0.28 * smoothstep(0.0, 0.007, seam)) * (r > 0.5 ? mix(0.25, 1.0, rim) : 1.0);
}
void main() {
  vec2 p = (vUv * vec2(uAspect, 1.0) - uCentre) * uZoom;
  vec3 col = vec3(0.0);
  vec2 q = rot(p, -uAngle);
  if (uMix < 0.999) col += three(q) * (1.0 - uMix);
  if (uMix > 0.001) col += two(q) * uMix;
  float r = length(p);
  col *= mix(1.0, 0.16, smoothstep(0.75, 2.5, r));
  col += vec3(1.0, 0.92, 0.8) * exp(-r * r * 3.5) * 0.05;
  col = col / (1.0 + max(col - 0.8, 0.0) * 0.6);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`

/* ------------------------------------------------------------------ scene */

const _c = new THREE.Color()

function Tube({ ctl }: { ctl: Ctl }) {
  const gl = useThree((s) => s.gl)
  useScreenWarmup()
  const S = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(1400, 1400, { type: THREE.HalfFloatType, samples: 4, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    rt.texture.anisotropy = 4
    // sunflower start, big pieces first so that small ones end up on top
    const pieces: Piece[] = Array.from({ length: N }, (_, i) => {
      const r = Math.sqrt((i + 0.5) / N) * 0.86
      const a = i * 2.39996
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, a: i * 1.7, w: 0, r: 0.225 - 0.125 * (i / N) + 0.02 * Math.sin(i * 7.7) }
    })
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)
    pose.setUsage(THREE.DynamicDrawUsage)
    const look = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)
    geo.setAttribute('aPose', pose)
    geo.setAttribute('aLook', look)
    for (let i = 0; i < N; i++) {
      _c.set(PALETTE[ctl.fill][i % 8])
      look.setXYZW(i, _c.r, _c.g, _c.b, (i * 0.6180339) % 1)
    }
    const pieceMat = new THREE.ShaderMaterial({
      vertexShader: PIECE_VERT,
      fragmentShader: PIECE_FRAG,
      uniforms: { uFill: { value: new THREE.Vector3(1, 0, 0) } },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      // transmitted light: what is behind times the colour of the glass
      blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.ZeroFactor,
    })
    const mesh = new THREE.Mesh(geo, pieceMat)
    mesh.frustumCulled = false
    const scene = new THREE.Scene()
    scene.add(mesh)
    const view = new THREE.ShaderMaterial({
      vertexShader: VIEW_VERT,
      fragmentShader: VIEW_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tCell: { value: rt.texture },
        uAngle: { value: 0 },
        uAspect: { value: 1 },
        uCentre: { value: new THREE.Vector2() },
        uZoom: { value: 1 },
        uMix: { value: 0 },
        uFolds: { value: 6 },
        uTime: { value: 0 },
      },
    })
    const quad = new THREE.BufferGeometry()
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    return { rt, pieces, geo, pose, look, pieceMat, scene, cam: new THREE.Camera(), view, quad, clear: new THREE.Color(), t: 0, ready: false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(
    () => () => {
      S.rt.dispose()
      S.geo.dispose()
      S.quad.dispose()
      S.pieceMat.dispose()
      S.view.dispose()
    },
    [S],
  )

  useFrame(({ size }, raw) => {
    const dt = Math.min(raw, 1 / 30)
    S.t += dt
    // idle: the tube is turned a little, rests, is turned again
    if (!ctl.held && !POSTER) {
      const push = Math.max(0, Math.sin(S.t * 0.75)) ** 2 * 0.42 * ctl.auto
      ctl.auto = Math.min(1, ctl.auto + dt * 0.4)
      if (ctl.auto > 0) ctl.angle.set(ctl.angle.get() + push * dt)
    }
    const a = ctl.angle.get()
    if (ctl.shake > 0) {
      for (const p of S.pieces) {
        p.vx += (Math.random() - 0.5) * 6 * ctl.shake
        p.vy += (Math.random() - 0.5) * 6 * ctl.shake
        p.w += (Math.random() - 0.5) * 16 * ctl.shake
      }
      ctl.shake = 0
    }
    const n = S.ready ? 2 : POSTER ? 260 : 90
    const h = S.ready ? dt / 2 : 1 / 60
    S.ready = true
    // gravity, seen from inside the turning tube
    for (let i = 0; i < n; i++) step(S.pieces, -Math.sin(a) * 2.6, -Math.cos(a) * 2.6, h)
    const k = 1 - Math.exp(-dt * 6)
    S.pieces.forEach((p, i) => {
      S.pose.setXYZW(i, p.x, p.y, p.a, p.r)
      _c.set(PALETTE[ctl.fill][i % 8])
      S.look.setXYZ(i, S.look.getX(i) + (_c.r - S.look.getX(i)) * k, S.look.getY(i) + (_c.g - S.look.getY(i)) * k, S.look.getZ(i) + (_c.b - S.look.getZ(i)) * k)
    })
    S.pose.needsUpdate = S.look.needsUpdate = true
    const f = S.pieceMat.uniforms.uFill.value as THREE.Vector3
    f.x += ((ctl.fill === 'glass' ? 1 : 0) - f.x) * k
    f.y += ((ctl.fill === 'petal' ? 1 : 0) - f.y) * k
    f.z += ((ctl.fill === 'bead' ? 1 : 0) - f.z) * k

    const prev = gl.getRenderTarget()
    gl.getClearColor(S.clear)
    const alpha = gl.getClearAlpha()
    gl.setRenderTarget(S.rt)
    gl.setClearColor('#fff3df', 1)
    gl.clear(true, false, false)
    gl.render(S.scene, S.cam)
    gl.setRenderTarget(prev)
    gl.setClearColor(S.clear, alpha)

    const U = S.view.uniforms
    const aspect = size.width / size.height
    const mobile = size.width < 760
    U.uAngle.value = a
    U.uAspect.value = aspect
    U.uCentre.value.set(POSTER || mobile ? 0 : aspect * 0.34, POSTER ? 0 : mobile ? 0.3 : 0.06)
    U.uZoom.value = POSTER ? 1.12 : mobile ? 2.1 : 1.16
    U.uMix.value = ctl.mix.get()
    U.uFolds.value = ctl.folds.get()
    U.uTime.value = S.t
  })
  return <mesh geometry={S.quad} material={S.view} frustumCulled={false} />
}

/* ------------------------------------------------------------------ page */

export default function Kaleidoscope() {
  const [mirror, setMirror] = useState<Mirror>('tri')
  const [fill, setFill] = useState<Fill>('glass')
  const ctl = useMemo<Ctl>(
    () => ({ angle: motionValue(0.3), held: false, mirror: 'tri', fill: 'glass', mix: motionValue(0), folds: motionValue(6), shake: 0, auto: 1 }),
    [],
  )
  const stage = useRef<HTMLDivElement>(null)
  const grab = useRef<{ id: number; a: number } | null>(null)
  const glide = useRef<AnimationPlaybackControls | null>(null)

  const pickMirror = (m: Mirror) => {
    setMirror(m)
    ctl.mirror = m
    animate(ctl.mix, m === 'tri' ? 0 : 1, { duration: 0.7, ease: [0.4, 0, 0.2, 1] })
    // the fold count must be whole, or the last petal would not close: change it while the other view covers it
    if (m !== 'tri') {
      if (ctl.mix.get() < 0.05) ctl.folds.set(m === 'six' ? 6 : 10)
      else animate(ctl.mix, 0, { duration: 0.28 }).then(() => {
        if (ctl.mirror === 'tri') return
        ctl.folds.set(ctl.mirror === 'six' ? 6 : 10)
        animate(ctl.mix, 1, { duration: 0.45 })
      })
    }
  }
  /** pointer angle round the middle of the tube */
  const at = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect()
    const mobile = r.width < 760
    const cx = r.left + r.width / 2 + (mobile ? 0 : 0.17 * r.width)
    const cy = r.top + r.height / 2 - (mobile ? 0.15 : 0.03) * r.height
    return Math.atan2(-(e.clientY - cy), e.clientX - cx)
  }
  const up = (e: React.PointerEvent) => {
    if (grab.current?.id !== e.pointerId) return
    grab.current = null
    ctl.held = false
    ctl.auto = -1.6
    glide.current = animate(ctl.angle, ctl.angle.get(), { type: 'inertia', velocity: ctl.angle.getVelocity(), power: 0.4, timeConstant: 500 })
  }
  const note = MIRRORS.find((m) => m.value === mirror)!.note

  return (
    <div
      ref={stage}
      className="stage kal"
      style={{ background: BG }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('.dock')) return
        glide.current?.stop()
        ctl.held = true
        grab.current = { id: e.pointerId, a: at(e) }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const g = grab.current
        if (!g || g.id !== e.pointerId) return
        const a = at(e)
        let d = a - g.a
        d -= Math.PI * 2 * Math.round(d / (Math.PI * 2))
        g.a = a
        ctl.angle.set(ctl.angle.get() + d)
      }}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <style>{css}</style>
      <Canvas flat dpr={[1, 2]} gl={{ antialias: false, alpha: false }}>
        <Tube ctl={ctl} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <p className="kicker">
            <i />
            万花筒 · Kaleidoscope
          </p>
          <h1>
            转一下，
            <br />
            就再也回不去
          </h1>
          <p>镜筒那头是一只小圆盒，几十片彩色玻璃在里面按重力翻滚、互相挤开。镜子把其中一角反复折射，每反射一次就暗一点。</p>
          <p className="kal-note">{note}</p>
        </motion.div>
        <div className="dock">
          <Seg items={MIRRORS} value={mirror} onChange={pickMirror} />
          <span className="dock-sep" />
          <Seg
            items={FILLS}
            value={fill}
            onChange={(f) => {
              ctl.fill = f
              setFill(f)
            }}
          />
          <span className="dock-sep" />
          <button className="seg" onClick={() => (ctl.shake = 1)}>
            <span>摇一摇</span>
          </button>
        </div>
        <p className="hint">拖动转动镜筒</p>
      </div>
    </div>
  )
}

const css = `
.kal { cursor: grab; touch-action: none; }
.kal:active { cursor: grabbing; }
.kal canvas { display: block; }
.kal .hero-copy { pointer-events: none; width: min(400px, calc(100% - 48px)); }
.kal .hero-copy .kicker i { background: #ff7a59; }
.kal .scrim { left: -200px; right: -180px; height: 680px; background: radial-gradient(closest-side, ${BG} 0%, ${BG}e8 48%, ${BG}88 74%, transparent 100%); }
.kal-note { font-size: 13.5px !important; color: var(--fg) !important; }
.kal .dock { background: rgba(12, 10, 20, .78); }
.kal .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: ${BG}d0; }
@media (max-width: 760px) {
  .kal .hero-copy h1 { font-size: 30px; }
  .kal .hero-copy > p:not(.kicker):not(.kal-note) { display: none; }
  .kal .hero-copy .kicker { margin-bottom: 12px; }
  .kal-note { margin-top: 12px !important; }
  .kal .scrim { height: 420px; }
  .kal .dock .seg { padding: 0 9px; }
}
`
