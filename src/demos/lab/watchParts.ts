import * as THREE from 'three'

/*
 * A small hand-wound movement seen from the back. Everything is laid out in a plan (x right, y towards 12 o'clock) and
 * stands on the plate; `rot()` turns by plan angle. Tooth counts give the real ratios:
 *   barrel 72 : 12 centre · 64 : 8 third · 60 : 8 fourth · 70 : 7 escape, 15 teeth, 5 beats a second
 * so the centre wheel turns once an hour and the fourth wheel once a minute.
 */

export type P2 = [number, number]
export const DEG = Math.PI / 180
const polar = (o: P2, r: number, deg: number): P2 => [o[0] + r * Math.cos(deg * DEG), o[1] + r * Math.sin(deg * DEG)]

const M1 = 0.032
const M2 = 0.0275
const M3 = 0.024
const M4 = 0.01886
export const C: P2 = [0, 0]
export const B = polar(C, 42 * M1, 140)
export const T3 = polar(C, 36 * M2, 40)
export const F4 = polar(T3, 34 * M3, -30)
export const E5 = polar(F4, 38.5 * M4, -80)
export const BAL: P2 = [0.15, -1.65]
export const ER = 0.42 // escape wheel
const L = Math.hypot(BAL[0] - E5[0], BAL[1] - E5[1])
/** direction from the escape wheel through the fork to the balance */
export const AXIS = Math.atan2(BAL[1] - E5[1], BAL[0] - E5[0])
const PD = ER / Math.cos(30 * DEG)
export const PAL: P2 = [E5[0] + Math.cos(AXIS) * PD, E5[1] + Math.sin(AXIS) * PD]
export const FORK = ((L - PD) * 4.3) / 5.3 // lever length; the rest is the roller
export const ROLLER = L - PD - FORK
export const TEETH = { barrel: 72, cp: 12, centre: 64, tp: 8, third: 60, fp: 8, fourth: 70, ep: 7 }
export const MOD = { M1, M2, M3, M4 }

/** where gear b must stand so its teeth sit in the gaps of gear a, which stands at `a` */
const mate = (from: P2, to: P2, a: number, Ta: number, Tb: number) => {
  const al = Math.atan2(to[1] - from[1], to[0] - from[0])
  return al + Math.PI + Math.PI / Tb + ((al - a) * Ta) / Tb
}
export type Angles = { barrel: number; centre: number; third: number; fourth: number; escape: number; fork: number; balance: number }
const AMP = 268 * DEG
const LIFT = 26 * DEG
const FORK_A = 6 * DEG
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** the whole train at a given beat (5 beats = 1 second); `phase` drives the balance and is normally the same number */
export function pose(beat: number, phase: number, out: Angles) {
  const n = Math.floor(beat)
  const k = n - 1 + smooth(0, 0.055, beat - n)
  // the balance passes the middle on every whole beat; its pin throws the fork over while it is within the lift angle
  out.balance = -AMP * Math.sin(Math.PI * (phase % 2))
  out.fork = FORK_A * Math.max(-1, Math.min(1, -out.balance / LIFT))
  // a tooth rests on one ruby, then half a tooth later on the other
  out.escape = AXIS + 34 * DEG - (k % 30) * 12 * DEG
  const e = AXIS + 34 * DEG - k * 12 * DEG
  out.fourth = mate(E5, F4, e, TEETH.ep, TEETH.fourth)
  out.third = mate(F4, T3, out.fourth, TEETH.fp, TEETH.third)
  out.centre = mate(T3, C, out.third, TEETH.tp, TEETH.centre)
  out.barrel = mate(C, B, out.centre, TEETH.cp, TEETH.barrel)
}

/* ------------------------------------------------------------------ shapes */

/** plan shape → solid standing on the plate */
export function solid(s: THREE.Shape, depth: number, bevel = 0, seg = 24) {
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: seg })
  return g.translate(0, 0, bevel).rotateX(-Math.PI / 2)
}
export function gear(teeth: number, mod: number, depth: number, spokes = 0, hub = 0.1, bore = 0) {
  const s = new THREE.Shape()
  const r = (teeth * mod) / 2
  const pts: P2[] = [[-0.3, -1.25], [-0.21, 0], [-0.1, 0.9], [0.1, 0.9], [0.21, 0], [0.3, -1.25]]
  for (let i = 0; i < teeth; i++)
    pts.forEach(([f, k], j) => {
      const a = ((i + f) / teeth) * Math.PI * 2
      const q = r + k * mod
      if (!i && !j) s.moveTo(Math.cos(a) * q, Math.sin(a) * q)
      else s.lineTo(Math.cos(a) * q, Math.sin(a) * q)
    })
  s.closePath()
  if (spokes) {
    const ro = r - mod * 1.25 - Math.max(0.045, r * 0.085)
    const half = 0.03 + r * 0.018
    for (let i = 0; i < spokes; i++) {
      const a0 = (i / spokes) * Math.PI * 2
      const a1 = ((i + 1) / spokes) * Math.PI * 2
      const h = new THREE.Path()
      const wo = half / ro
      const wi = half / hub
      h.absarc(0, 0, ro, a0 + wo, a1 - wo, false)
      h.absarc(0, 0, hub, a1 - Math.min(wi, 0.45 * (a1 - a0)), a0 + Math.min(wi, 0.45 * (a1 - a0)), true)
      h.closePath()
      s.holes.push(h)
    }
  }
  if (bore) {
    const h = new THREE.Path()
    h.absarc(0, 0, bore, 0, Math.PI * 2, true)
    s.holes.push(h)
  }
  return solid(s, depth, depth > 0.03 ? 0.005 : 0, 12)
}
/** fifteen club teeth leaning into the turn */
export function escapeWheel() {
  const s = new THREE.Shape()
  const n = 15
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const at = (r: number, d: number): P2 => [Math.cos(a + d * DEG) * r, Math.sin(a + d * DEG) * r]
    const pts = [at(ER * 0.76, 3.5), at(ER * 0.975, 0.4), at(ER, -0.2), at(ER * 1.02, 4.2), at(ER * 0.96, 5.2), at(ER * 0.79, 9), at(ER * 0.75, 16)]
    pts.forEach((p, j) => (!i && !j ? s.moveTo(...p) : s.lineTo(...p)))
  }
  s.closePath()
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2
    const h = new THREE.Path()
    h.absarc(0, 0, ER * 0.63, a0 + 0.12, a0 + Math.PI / 2 - 0.12, false)
    h.absarc(0, 0, ER * 0.26, a0 + Math.PI / 2 - 0.3, a0 + 0.3, true)
    h.closePath()
    s.holes.push(h)
  }
  return solid(s, 0.045, 0.006, 10)
}
/** the Swiss lever: anchor arms on the left (towards the wheel), slot and horns on the right */
export function forkShape() {
  const s = new THREE.Shape()
  const x = -0.2887 * ER
  const y = 0.5 * ER
  s.moveTo(FORK + 0.085, 0.13)
  s.lineTo(FORK + 0.0, 0.055)
  s.lineTo(FORK + 0.0, 0.034)
  s.lineTo(FORK - 0.085, 0.034)
  s.lineTo(FORK - 0.085, -0.034)
  s.lineTo(FORK, -0.034)
  s.lineTo(FORK, -0.055)
  s.lineTo(FORK + 0.085, -0.13)
  s.quadraticCurveTo(FORK - 0.06, -0.13, FORK - 0.14, -0.045)
  s.lineTo(0.16, -0.032)
  s.quadraticCurveTo(0.08, -0.06, 0.05, -0.1)
  s.quadraticCurveTo(0.03, -y - 0.03, x + 0.06, -y - 0.065)
  s.lineTo(x - 0.035, -y + 0.0)
  s.quadraticCurveTo(-0.06, -0.12, -0.075, 0)
  s.quadraticCurveTo(-0.06, 0.12, x - 0.035, y)
  s.lineTo(x + 0.06, y + 0.065)
  s.quadraticCurveTo(0.03, y + 0.03, 0.05, 0.1)
  s.quadraticCurveTo(0.08, 0.06, 0.16, 0.032)
  s.lineTo(FORK - 0.14, 0.045)
  s.quadraticCurveTo(FORK - 0.06, 0.13, FORK + 0.085, 0.13)
  return solid(s, 0.05, 0.007, 10)
}
export const STONES: { at: P2; turn: number }[] = [1, -1].map((k) => ({ at: [-0.2887 * ER - 0.02, k * (0.5 * ER)] as P2, turn: k * 24 * DEG }))

/** outline round a chain of discs: a bridge with rounded ends */
export function hull(discs: [number, number, number][], holes: [number, number, number][] = []) {
  const pts: P2[] = []
  for (const [x, y, r] of discs) for (let i = 0; i < 72; i++) pts.push([x + r * Math.cos((i / 72) * Math.PI * 2), y + r * Math.sin((i / 72) * Math.PI * 2)])
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: P2[]) => {
    const h: P2[] = []
    for (const p of list) {
      while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop()
      h.push(p)
    }
    h.pop()
    return h
  }
  const s = new THREE.Shape([...half(pts), ...half([...pts].reverse())].map((p) => new THREE.Vector2(...p)))
  for (const [x, y, r] of holes) {
    const h = new THREE.Path()
    h.absarc(x, y, r, 0, Math.PI * 2, true)
    s.holes.push(h)
  }
  return s
}
/** a waisted bridge: two discs joined by concave sides */
export function finger(a: P2, ra: number, b: P2, rb: number, waist: number) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const t = Math.atan2(b[1] - a[1], b[0] - a[0])
  const s = new THREE.Shape()
  const at = (x: number, y: number): P2 => [a[0] + x * Math.cos(t) - y * Math.sin(t), a[1] + x * Math.sin(t) + y * Math.cos(t)]
  const q = 55 * DEG
  const N = 28
  for (let i = 0; i <= N; i++) {
    const g = q + ((Math.PI * 2 - 2 * q) * i) / N
    const p = at(Math.cos(g) * ra, Math.sin(g) * ra)
    if (i) s.lineTo(...p)
    else s.moveTo(...p)
  }
  const m1 = at(l * 0.42, -waist)
  s.bezierCurveTo(...m1, ...m1, ...at(l + Math.cos(Math.PI + q) * rb, Math.sin(Math.PI + q) * rb))
  for (let i = 1; i <= N; i++) {
    const g = Math.PI + q + ((Math.PI * 2 - 2 * q) * i) / N
    s.lineTo(...at(l + Math.cos(g) * rb, Math.sin(g) * rb))
  }
  const m2 = at(l * 0.42, waist)
  s.bezierCurveTo(...m2, ...m2, ...at(Math.cos(q) * ra, Math.sin(q) * ra))
  return s
}

/** a flat ribbon standing on edge along a spiral; `turn(s)` adds an angle along the way (s: 0 inside … 1 outside) */
export function spiral(n: number, h: number) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage))
  const idx: number[] = []
  for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  g.setIndex(idx)
  return {
    g,
    set(r0: number, r1: number, coils: number, a1: number, twist: number, ease = 1) {
      const p = g.attributes.position as THREE.BufferAttribute
      const q = g.attributes.normal as THREE.BufferAttribute
      for (let i = 0; i <= n; i++) {
        const s = i / n
        const r = r0 + (r1 - r0) * Math.pow(s, ease)
        const a = a1 + (s - 1) * coils * Math.PI * 2 + twist * (1 - s)
        const x = Math.cos(a)
        const z = -Math.sin(a)
        p.setXYZ(i * 2, x * r, 0, z * r)
        p.setXYZ(i * 2 + 1, x * r, h, z * r)
        q.setXYZ(i * 2, x, 0, z)
        q.setXYZ(i * 2 + 1, x, 0, z)
      }
      p.needsUpdate = q.needsUpdate = true
    },
  }
}

/* ------------------------------------------------------------------ surfaces */

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, colour = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', { willReadFrequently: true })!)
  const t = new THREE.CanvasTexture(c)
  if (colour) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
/** Geneva stripes: each band is ground in one stroke, so it goes from bright to dark across its width */
export const stripes = () => {
  const t = tex(256, 256, (g) => {
    const f = g.createLinearGradient(0, 0, 256, 0)
    f.addColorStop(0, '#7c8088')
    f.addColorStop(0.1, '#a9adb5')
    f.addColorStop(0.6, '#ffffff')
    f.addColorStop(0.97, '#c4c8cf')
    f.addColorStop(1, '#7c8088')
    g.fillStyle = f
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 256
      g.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,44,54'},.035)`
      g.beginPath()
      g.arc(x - 420, 128, 420, -0.4, 0.4)
      g.stroke()
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2.7, 2.7)
  t.rotation = 0.5
  return t
}
/** perlage: rows of overlapping little ground discs */
export const perlage = () => {
  const t = tex(1024, 1024, (g) => {
    g.fillStyle = '#a4a6ab'
    g.fillRect(0, 0, 1024, 1024)
    for (let j = 0; j <= 32; j++)
      for (let i = 0; i <= 32; i++) {
        const x = i * 32 + (j % 2) * 16
        const y = j * 32
        const f = g.createConicGradient(0.9, x, y)
        for (let k = 0; k <= 4; k++) f.addColorStop(k / 4, k % 2 ? '#dcdde0' : '#8b8e95')
        g.fillStyle = f
        g.beginPath()
        g.arc(x, y, 21, 0, Math.PI * 2)
        g.fill()
      }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(0.105, 0.105)
  return t
}
export const DIAL_R = 2.86
export const dial = () =>
  tex(2048, 2048, (g) => {
    const k = 1024 / DIAL_R
    g.translate(1024, 1024)
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 1024)
    f.addColorStop(0, '#fffdf6')
    f.addColorStop(0.8, '#fbf7ec')
    f.addColorStop(1, '#efe8d8')
    g.fillStyle = f
    g.fillRect(-1024, -1024, 2048, 2048)
    const ring = (x: number, y: number, r: number, w: number) => {
      g.lineWidth = w
      g.beginPath()
      g.arc(x, y, r * k, 0, Math.PI * 2)
      g.stroke()
    }
    g.strokeStyle = g.fillStyle = '#1c2233'
    ring(0, 0, 2.72, 3)
    ring(0, 0, 2.6, 3)
    for (let i = 0; i < 60; i++) {
      g.save()
      g.rotate((i / 60) * Math.PI * 2)
      g.fillRect(i % 5 ? -2 : -5, -2.72 * k, i % 5 ? 4 : 10, 0.12 * k)
      g.restore()
    }
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    // small seconds sits on the fourth wheel, which from this side is on the left
    const sx = -F4[0] * k
    const sy = -F4[1] * k
    g.font = `600 ${0.47 * k}px "Didot","Bodoni 72","Songti SC",serif`
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const x = Math.sin(a) * 2.24 * k
      const y = -Math.cos(a) * 2.24 * k
      if (Math.hypot(x - sx, y - sy) < 0.95 * k) continue
      g.fillText(String(i), x, y + 0.02 * k)
    }
    g.fillStyle = '#f3ecdc'
    g.beginPath()
    g.arc(sx, sy, 0.8 * k, 0, Math.PI * 2)
    g.fill()
    ring(sx, sy, 0.8, 4)
    ring(sx, sy, 0.68, 2)
    g.fillStyle = '#1c2233'
    for (let i = 0; i < 60; i++) {
      g.save()
      g.translate(sx, sy)
      g.rotate((i / 60) * Math.PI * 2)
      g.fillRect(i % 5 ? -1.2 : -2.5, -0.8 * k, i % 5 ? 2.4 : 5, (i % 5 ? 0.07 : 0.12) * k)
      g.restore()
    }
    g.font = `600 ${0.19 * k}px "Didot","Bodoni 72",serif`
    for (const [t, a] of [['60', 0], ['15', 90], ['30', 180], ['45', 270]] as const) g.fillText(t, sx + Math.sin(a * DEG) * 0.53 * k, sy - Math.cos(a * DEG) * 0.53 * k)
    g.font = `500 ${0.2 * k}px "Songti SC","STSong",serif`
    g.fillText('实 验 室 机 芯', 0, -1.18 * k)
    g.font = `500 ${0.13 * k}px "Songti SC","STSong",serif`
    g.fillText('十七钻 · 每时一万八千次', 0, 1.3 * k)
  })
