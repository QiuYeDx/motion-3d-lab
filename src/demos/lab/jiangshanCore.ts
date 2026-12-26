import * as THREE from 'three'

/*
 * Geometry of the blue-green scroll. Everything is flat and lives on a handful of upright sheets at different depths:
 * peaks are strips whose shading is worked out from "how far below the crest am I", props (pines, halls, bridges) are
 * polygons tagged with a pigment number, so the whole picture can be repainted by swapping a palette.
 */

export const TAN = Math.tan((15 * Math.PI) / 180)
export const REACH = 62 // how far the camera travels along the scroll

export type Sheet = { z: number; base: number; h: [number, number]; w: [number, number]; fade: number; gap: number; seed: number }
/** base / h are fractions of the half-height of the view at that depth */
export const SHEETS: Sheet[] = [
  { z: -60, base: 0.12, h: [0.22, 0.5], w: [5, 10], fade: 0.7, gap: 0.12, seed: 3 },
  { z: -44, base: 0.02, h: [0.3, 0.78], w: [3.6, 7], fade: 0.44, gap: 0.3, seed: 11 },
  { z: -30, base: -0.14, h: [0.32, 0.92], w: [2.4, 5], fade: 0.2, gap: 0.4, seed: 23 },
  { z: -20, base: -0.36, h: [0.28, 0.78], w: [1.6, 3.4], fade: 0.06, gap: 0.47, seed: 37 },
  { z: -13, base: -0.62, h: [0.2, 0.5], w: [1.1, 2.4], fade: 0, gap: 0.5, seed: 41 },
  { z: -8, base: -1.04, h: [0.2, 0.46], w: [0.8, 1.7], fade: 0, gap: 0.46, seed: 59 },
]

export function rng(seed: number) {
  let a = seed * 7919 + 13
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const h1 = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}
const n1 = (x: number) => {
  const i = Math.floor(x)
  const f = x - i
  const u = f * f * (3 - 2 * f)
  return h1(i) * (1 - u) + h1(i + 1) * u
}

type Peak = { x: number; w: number; y0: number; H: number; seed: number; bumps: number[][] }

function crest(p: Peak, x: number) {
  const u = (x - p.x) / p.w
  if (Math.abs(u) >= 1) return p.y0
  let m = 0
  for (const [c, w, a, e, q] of p.bumps) {
    const t = Math.abs(u - c) / w
    if (t < 1) m = Math.max(m, a * Math.pow(1 - Math.pow(t, e), q))
  }
  const rough = (n1(u * 9 + p.seed) - 0.5) * 0.09 + (n1(u * 26 + p.seed * 3) - 0.5) * 0.045
  const edge = Math.min(1, (1 - Math.abs(u)) * 5)
  return p.y0 + p.H * Math.max(0, m + rough * edge * (0.4 + m))
}

function buildPeaks(s: Sheet) {
  const r = rng(s.seed)
  const hh = -s.z * TAN
  const hw = hh * 2.6
  const peaks: Peak[] = []
  const step = (s.w[0] + s.w[1]) * 0.17
  for (let x = -hw; x < REACH + hw; x += step * (0.7 + r() * 0.6)) {
    const mass = n1(x / (hh * 1.9) + s.seed * 5) * 0.72 + n1(x / (hh * 0.6) + s.seed) * 0.28
    if (mass < s.gap) continue
    // keep the water open in front of the set pieces
    if (s.z > -14 && [PLACES.fisher, PLACES.bridge, PLACES.fall].some((c, i) => Math.abs(x - c) < [3.4, 5.4, 2.6][i] * (s.z > -9 ? 0.72 : 1))) continue
    const k = Math.min(1, (mass - s.gap) / (0.86 - s.gap))
    const back = r()
    const H = hh * (s.h[0] + (s.h[1] - s.h[0]) * Math.pow(k, 0.8) * (0.55 + back * 0.55))
    const w = (s.w[0] + (s.w[1] - s.w[0]) * r()) * (0.6 + 0.4 * k)
    const bumps = [[(r() - 0.5) * 0.3, 0.72 + r() * 0.2, 1, 1.05 + r() * 0.5, 1.05 + r() * 0.35]]
    const n = 2 + Math.floor(r() * 3)
    for (let i = 0; i < n; i++) {
      const c = (r() * 2 - 1) * 0.66
      bumps.push([c, Math.min(1 - Math.abs(c), 0.24 + r() * 0.2), 0.34 + r() * 0.42, 1.2 + r() * 0.6, 0.9 + r() * 0.3])
    }
    peaks.push({ x, w, y0: hh * (s.base - (1 - back) * 0.09), H, seed: r() * 50, bumps })
  }
  // tall ones at the back of the sheet, low ones in front of them
  peaks.sort((a, b) => b.y0 + b.H * 0.4 - (a.y0 + a.H * 0.4))
  return peaks
}

function peakGeometry(peaks: Peak[], hh: number) {
  const N = 72
  const pos: number[] = []
  const cr: number[] = []
  const info: number[] = []
  const idx: number[] = []
  for (const p of peaks) {
    const o = pos.length / 3
    for (let i = 0; i <= N; i++) {
      const x = p.x + p.w * ((i / N) * 2 - 1)
      const c = crest(p, x)
      pos.push(x, c, 0, x, p.y0 - hh * 0.05, 0)
      cr.push(c, c)
      for (let k = 0; k < 2; k++) info.push(p.x + p.bumps[0][0] * p.w, p.y0, p.H, p.seed)
      if (i < N) idx.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aCrest', new THREE.Float32BufferAttribute(cr, 1))
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4))
  g.setIndex(idx)
  return g
}

/* ---------------------------------------------------------------- flat props */

/** pigment slots */
export const TONE = { trunk: 0, leaf: 1, leafDark: 2, wall: 3, roof: 4, wood: 5, red: 6, white: 7 } as const
type P2 = [number, number]

export class Cutter {
  pos: number[] = []
  tone: number[] = []
  flap: number[] = []
  idx: number[] = []
  x = 0
  y = 0
  s = 1
  at(x: number, y: number, s: number) {
    this.x = x
    this.y = y
    this.s = s
    return this
  }
  poly(pts: P2[], tone: number, flap = 0) {
    const o = this.pos.length / 3
    const v = pts.map(([x, y]) => new THREE.Vector2(x, y))
    if (THREE.ShapeUtils.isClockWise(v)) v.reverse()
    for (const p of v) {
      this.pos.push(this.x + p.x * this.s, this.y + p.y * this.s, 0)
      this.tone.push(tone)
      this.flap.push(flap * Math.abs(p.x) * this.s)
    }
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) this.idx.push(o + t[0], o + t[1], o + t[2])
  }
  blob(cx: number, cy: number, rx: number, ry: number, tone: number, wob = 0.12, n = 18) {
    const pts: P2[] = []
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const k = 1 + (h1(cx * 31 + cy * 17 + i) - 0.5) * wob * 2
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k])
    }
    this.poly(pts, tone)
  }
  stroke(pts: P2[], w0: number, w1: number, tone: number) {
    const L: P2[] = []
    const R: P2[] = []
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(pts.length - 1, i + 1)]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const w = (w0 + ((w1 - w0) * i) / (pts.length - 1)) / 2
      const nx = (-(b[1] - a[1]) / l) * w
      const ny = ((b[0] - a[0]) / l) * w
      L.push([p[0] + nx, p[1] + ny])
      R.unshift([p[0] - nx, p[1] - ny])
    })
    this.poly([...L, ...R], tone)
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('aTone', new THREE.Float32BufferAttribute(this.tone, 1))
    g.setAttribute('aFlap', new THREE.Float32BufferAttribute(this.flap, 1))
    g.setIndex(this.idx)
    return g
  }
}

/** a pine about 1 unit tall, foliage in flat cloud-like pads */
function pine(c: Cutter, r: () => number) {
  const lean = (r() - 0.5) * 0.5
  const pt = (t: number): P2 => [lean * t * t + Math.sin(t * 5 + lean * 9) * 0.035, t * 0.9]
  c.stroke([0, 0.25, 0.5, 0.75, 1].map(pt), 0.06, 0.022, TONE.trunk)
  const n = 4 + Math.floor(r() * 2)
  for (let i = 0; i < n; i++) {
    const t = 0.42 + (i / (n - 1)) * 0.58
    const side = i === n - 1 ? 0 : i % 2 ? 1 : -1
    const [x, y] = pt(t)
    const len = (1.12 - t) * 0.42
    const ex = x + side * len
    if (side) c.stroke([[x, y - 0.04], [x + side * len * 0.5, y + 0.0], [ex, y + 0.02]], 0.022, 0.012, TONE.trunk)
    const w = 0.13 + (1 - t) * 0.17 + r() * 0.03
    c.blob(ex, y + 0.035, w * 1.08, 0.05, TONE.leafDark, 0.1)
    c.blob(ex, y + 0.056, w, 0.045, TONE.leaf, 0.12)
  }
}
/** a round leafy tree made of a few puffs */
function broad(c: Cutter, r: () => number) {
  c.stroke([[0, 0], [0.02, 0.4], [-0.02, 0.62]], 0.055, 0.02, TONE.trunk)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r()
    c.blob(Math.cos(a) * 0.17, 0.66 + Math.sin(a) * 0.13, 0.13, 0.1, i % 2 ? TONE.leaf : TONE.leafDark, 0.16, 14)
  }
}
/** hall with an upturned roof, about 1 unit wide */
function hall(c: Cutter, w = 1, floors = 1) {
  let y = 0
  c.poly([[-w * 0.52, -0.05], [w * 0.52, -0.05], [w * 0.52, 0.03], [-w * 0.52, 0.03]], TONE.wood)
  for (let f = 0; f < floors; f++) {
    const k = w * (1 - f * 0.24)
    c.poly([[-k * 0.4, y], [k * 0.4, y], [k * 0.4, y + 0.24], [-k * 0.4, y + 0.24]], TONE.wall)
    const cols = Math.max(3, Math.round(k * 5))
    for (let i = 0; i <= cols; i++) {
      const x = -k * 0.4 + (i / cols) * k * 0.8
      c.poly([[x - 0.012, y], [x + 0.012, y], [x + 0.012, y + 0.25], [x - 0.012, y + 0.25]], TONE.red)
    }
    y += 0.23
    c.poly([[-k * 0.6, y + 0.055], [-k * 0.5, y], [k * 0.5, y], [k * 0.6, y + 0.055], [k * 0.4, y + 0.09], [k * 0.27, y + 0.2], [-k * 0.27, y + 0.2], [-k * 0.4, y + 0.09]], TONE.roof)
    y += 0.17
  }
  c.poly([[-w * 0.05, y], [w * 0.05, y], [0, y + 0.12]], TONE.roof)
}
function pagoda(c: Cutter) {
  let y = 0
  for (let f = 0; f < 7; f++) {
    const k = 0.2 * (1 - f * 0.09)
    c.poly([[-k * 0.72, y], [k * 0.72, y], [k * 0.68, y + 0.13], [-k * 0.68, y + 0.13]], TONE.wall)
    c.poly([[-k * 0.16, y], [k * 0.16, y], [k * 0.16, y + 0.09], [-k * 0.16, y + 0.09]], TONE.red)
    c.poly([[-k * 1.25, y + 0.15], [-k, y + 0.115], [k, y + 0.115], [k * 1.25, y + 0.15], [k * 0.7, y + 0.18], [-k * 0.7, y + 0.18]], TONE.roof)
    y += 0.17
  }
  c.poly([[-0.018, y], [0.018, y], [0, y + 0.24]], TONE.roof)
}
/** the long bridge: `len` units, low trestles and a two-storey pavilion in the middle */
function bridge(c: Cutter, len: number) {
  const deck = (x: number) => 0.16 + 0.12 * Math.cos((x / len) * Math.PI)
  const top: P2[] = []
  const bot: P2[] = []
  for (let i = 0; i <= 24; i++) {
    const x = (i / 24 - 0.5) * len
    top.push([x, deck(x) + 0.045])
    bot.unshift([x, deck(x)])
  }
  c.poly([...top, ...bot], TONE.wood)
  for (let i = 0; i <= 26; i++) {
    const x = (i / 26 - 0.5) * len
    const y = deck(x)
    if (i % 2 === 0) for (const d of [-0.03, 0.03]) c.poly([[x + d - 0.01, -0.12], [x + d + 0.01, -0.12], [x + d * 0.6 + 0.01, y], [x + d * 0.6 - 0.01, y]], TONE.trunk)
    c.poly([[x - 0.006, y + 0.04], [x + 0.006, y + 0.04], [x + 0.006, y + 0.13], [x - 0.006, y + 0.13]], TONE.red)
  }
  c.stroke(top.map(([x, y]) => [x, y + 0.085]), 0.012, 0.012, TONE.red)
}

export function boatGeometry(sail: boolean) {
  const c = new Cutter()
  c.poly([[-0.62, 0.12], [-0.46, -0.02], [0.44, -0.02], [0.66, 0.17], [0.4, 0.06], [-0.4, 0.05]], TONE.wood)
  c.poly([[-0.24, 0.05], [0.16, 0.05], [0.14, 0.2], [0.02, 0.25], [-0.12, 0.25], [-0.22, 0.2]], TONE.wall)
  if (sail) {
    c.stroke([[0.24, 0.05], [0.24, 1.02]], 0.018, 0.012, TONE.trunk)
    c.poly([[0.22, 0.24], [-0.24, 0.3], [-0.2, 0.9], [0.22, 0.98]], TONE.white)
    for (let i = 1; i < 5; i++) c.stroke([[0.22, 0.24 + i * 0.148], [-0.235 + i * 0.008, 0.3 + i * 0.12]], 0.01, 0.01, TONE.wood)
  } else {
    // a man with a pole
    c.stroke([[0.36, 0.06], [0.38, 0.26]], 0.06, 0.035, TONE.trunk)
    c.blob(0.385, 0.29, 0.026, 0.028, TONE.white, 0, 10)
    c.poly([[0.32, 0.3], [0.45, 0.3], [0.385, 0.36]], TONE.roof)
    c.stroke([[0.28, 0.5], [0.62, -0.1]], 0.01, 0.01, TONE.trunk)
  }
  return c.geometry()
}

export function craneGeometry() {
  const c = new Cutter()
  const r = rng(5)
  for (let i = 0; i < 9; i++) {
    const row = Math.ceil(i / 2)
    c.at(-row * 0.62 + r() * 0.2, (i % 2 ? 1 : -1) * row * 0.3 + r() * 0.16, 0.5 + r() * 0.1)
    c.stroke([[-0.34, 0.02], [0, 0], [0.24, 0.05], [0.44, 0.03]], 0.05, 0.016, TONE.white)
    c.stroke([[-0.3, 0.01], [-0.56, -0.02]], 0.014, 0.008, TONE.trunk)
    c.blob(0.45, 0.034, 0.018, 0.014, TONE.red, 0, 8)
    // wings are drawn pointing away from the viewer and towards them; the shader beats them
    const o = c.pos.length / 3
    c.poly([[0.1, 0.02], [-0.12, 0.02], [-0.3, 0.44], [-0.14, 0.5], [0.02, 0.3]], TONE.white)
    c.poly([[-0.3, 0.44], [-0.14, 0.5], [-0.2, 0.56], [-0.36, 0.5]], TONE.trunk)
    for (let k = o; k < c.pos.length / 3; k++) c.flap[k] = c.pos[k * 3 + 1] - c.y + i * 10
  }
  return c.geometry()
}

type Fall = { x: number; y: number; w: number; h: number }
/** `peaks` from back to front; a fall belongs right after the mountain it runs down, so nearer hills still cover it */
export type Built = { peaks: { geo: THREE.BufferGeometry; fall?: Fall }[]; props: THREE.BufferGeometry }

/** where the set pieces stand; x is the camera position at which they are in the middle of the picture */
export const PLACES = { fisher: 9, bridge: 23, fall: 36, hall: 47, end: 60 }

export function buildSheet(i: number): Built {
  const s = SHEETS[i]
  const hh = -s.z * TAN
  const list = buildPeaks(s)
  const r = rng(s.seed + 100)
  const c = new Cutter()
  const water = hh * (s.base - 0.03)
  // a hand-placed mountain for the waterfall, and one that carries the halls
  const own = (x: number, w: number, H: number, seed: number) => {
    const p: Peak = { x, w, y0: hh * s.base, H: hh * H, seed, bumps: [[0, 0.86, 1, 1.35, 1.1], [-0.42, 0.42, 0.62, 1.4, 1], [0.44, 0.4, 0.56, 1.5, 1]] }
    list.push(p)
    list.sort((a, b) => b.y0 + b.H * 0.4 - (a.y0 + a.H * 0.4))
    return p
  }
  const falls = new Map<Peak, Fall>()
  if (i === 2) {
    const p = own(PLACES.fall, 5.2, 1.12, 7.3)
    falls.set(p, { x: p.x + 0.35, y: p.y0 + p.H * 0.4, w: 0.62, h: p.H * 0.72 })
    const q = own(8, 4, 0.86, 17.3)
    falls.set(q, { x: q.x - 0.5, y: q.y0 + q.H * 0.36, w: 0.4, h: q.H * 0.6 })
  }
  const stand = i === 3 ? own(PLACES.hall, 4.3, 0.62, 21.1) : null
  const top = (x: number) => list.reduce((m, p) => Math.max(m, Math.abs(x - p.x) < p.w ? crest(p, x) : -1e9), -1e9)
  /** the highest ground within `reach` of x, so that a building never ends up standing on the water */
  const seat = (x: number, reach: number) => {
    let best = x
    for (let d = -reach; d <= reach; d += 0.1) if (top(x + d) - Math.abs(d) * 0.05 > top(best) - Math.abs(best - x) * 0.05) best = x + d
    return best
  }

  // trees along the crests and at the foot of the hills; the farther the sheet, the smaller and fewer
  if (i >= 1) {
    const size = [0, 0.95, 1.05, 0.98, 0.8, 0.86][i]
    for (const p of list) {
      const n = i === 1 || i === 5 ? 2 : i === 4 ? 3 : 5
      for (let k = 0; k < n; k++) {
        const x = p.x + (r() * 2 - 1) * p.w * 0.72
        const y = crest(p, x)
        if (y < p.y0 + p.H * 0.12 || y < top(x) - 0.02) continue
        c.at(x, y - 0.05 * size, size * (0.6 + r() * 0.5))
        ;(r() < 0.72 ? pine : broad)(c, r)
      }
    }
  }
  if (i === 4) {
    c.at(PLACES.bridge, water + 0.1, 1)
    bridge(c, 9)
    c.at(PLACES.bridge, water + 0.42, 0.95)
    hall(c, 1.1, 2)
    const x = seat(-1, 3.4)
    if (top(x) > hh * (s.base + 0.05)) {
      c.at(x, top(x) - 0.08, 0.6)
      hall(c, 1, 1)
    }
  }
  if (i === 3 && stand) {
    const put = (dx: number, s0: number, half: number, f: (c: Cutter) => void) => {
      const x = PLACES.hall + dx
      // sunk into the slope far enough for both ends of the terrace to touch it
      const low = Math.min(top(x - half), top(x + half))
      c.at(x, top(x) - 0.1 - (top(x) - low) * 0.6, s0)
      f(c)
    }
    put(0.1, 1.5, 1, (k) => hall(k, 1.5, 3))
    put(-1.9, 1.15, 0.6, (k) => hall(k, 1.1, 2))
    put(1.9, 1.05, 0.6, (k) => hall(k, 1.2, 1))
    put(3.1, 1.9, 0.27, pagoda)
  }
  if (i === 2)
    for (const at of [1.5, 21, 52]) {
      const x = seat(at, 2)
      c.at(x, Math.min(top(x - 0.26), top(x + 0.26)) - 0.12, 1.7)
      pagoda(c)
    }
  const peaks: Built['peaks'] = []
  let from = 0
  list.forEach((p, k) => {
    if (!falls.has(p) && k < list.length - 1) return
    peaks.push({ geo: peakGeometry(list.slice(from, k + 1), hh), fall: falls.get(p) })
    from = k + 1
  })
  return { peaks, props: c.geometry() }
}
