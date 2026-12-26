/*
 * String art solver. A picture is turned into "how much thread should cover this spot" (optical depth, so crossing
 * threads add up exactly the way the page draws them). From the nail the thread is on, every other nail is tried and the
 * line that covers the most missing darkness wins; what it covers is taken off the picture, and it goes on from there.
 */

export const RES = 340
export const NAILS = 240
export type Thread = 'black' | 'white' | 'cmyk'
export type Pic = Uint8ClampedArray // RGBA, RES × RES

/** thread colours; the fourth is the key */
export const INKS: Record<Thread, [number, number, number][]> = {
  black: [[0.06, 0.06, 0.08]],
  white: [[1, 0.98, 0.94]],
  cmyk: [
    [0.02, 0.6, 0.86],
    [0.92, 0.07, 0.45],
    [1.0, 0.84, 0.04],
    [0.06, 0.06, 0.08],
  ],
}
/** thread width as a share of the ring's diameter */
export const WIDTH: Record<Thread, number> = { black: 1 / 3300, white: 1 / 3100, cmyk: 1 / 3000 }
export const LIMIT: Record<Thread, number> = { black: 3200, white: 3200, cmyk: 5200 }

export const nailAt = (i: number): [number, number] => {
  const a = Math.PI / 2 - (i / NAILS) * Math.PI * 2
  return [Math.cos(a), Math.sin(a)]
}

const inv3 = (m: number[][]) => {
  const [[a, b, c], [d, e, f], [g, h, i]] = m
  const D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
  return [
    [(e * i - f * h) / D, (c * h - b * i) / D, (b * f - c * e) / D],
    [(f * g - d * i) / D, (a * i - c * g) / D, (c * d - a * f) / D],
    [(d * h - e * g) / D, (b * g - a * h) / D, (a * e - b * d) / D],
  ]
}

function separate(pic: Pic, thread: Thread): Float32Array[] {
  const n = RES * RES
  const out = INKS[thread].map(() => new Float32Array(n))
  // stretch the picture so its darkest and lightest parts use the whole range
  const hist = new Uint32Array(256)
  const inside = (i: number) => Math.hypot((i % RES) - RES / 2, Math.floor(i / RES) - RES / 2) < RES * 0.485
  let total = 0
  for (let i = 0; i < n; i++)
    if (inside(i)) {
      hist[Math.round(pic[i * 4] * 0.299 + pic[i * 4 + 1] * 0.587 + pic[i * 4 + 2] * 0.114)]++
      total++
    }
  const q = (f: number) => {
    let s = 0
    for (let v = 0; v < 256; v++) if ((s += hist[v]) >= total * f) return v
    return 255
  }
  const lo = q(0.015)
  const hi = Math.max(lo + 40, q(0.985))
  const lift = (v: number) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)))
  const M = thread === 'cmyk' ? inv3([0, 1, 2].map((c) => INKS.cmyk.slice(0, 3).map((k) => 1 - k[c]))) : null
  for (let i = 0; i < n; i++) {
    const r = lift(pic[i * 4])
    const g = lift(pic[i * 4 + 1])
    const b = lift(pic[i * 4 + 2])
    if (!M) {
      const l = r * 0.299 + g * 0.587 + b * 0.114
      const k = thread === 'white' ? 1 - l : l
      out[0][i] = -Math.log(0.1 + 0.9 * Math.pow(k, thread === 'white' ? 0.62 : 0.92))
    } else {
      const t = [r, g, b].map((v) => -Math.log(0.1 + 0.9 * v))
      const a = M.map((row) => Math.max(0, row[0] * t[0] + row[1] * t[1] + row[2] * t[2]))
      const k = Math.min(...a) * 0.7
      for (let c = 0; c < 3; c++) out[c][i] = a[c] - k
      out[3][i] = k
    }
  }
  return out
}

export type Solver = { count: number; done: boolean; from: Uint8Array; to: Uint8Array; ink: Uint8Array; metres: Float32Array; run: (ms: number, until?: number) => void }

export function createSolver(pic: Pic, thread: Thread): Solver {
  const left = separate(pic, thread)
  const cap = LIMIT[thread]
  const deposit = WIDTH[thread] * RES
  const px = Array.from({ length: NAILS }, (_, i) => {
    const [x, y] = nailAt(i)
    return [RES / 2 + x * (RES / 2 - 1.5), RES / 2 - y * (RES / 2 - 1.5)]
  })
  const at = left.map((_, c) => (c * NAILS) >> 2)
  const recent = left.map(() => [] as number[])
  const over = left.map(() => false)
  // how much each thread still has to cover, to decide whose turn it is
  const need = left.map((l) => l.reduce((s, v) => s + v, 0))
  const s: Solver = { count: 0, done: false, from: new Uint8Array(cap), to: new Uint8Array(cap), ink: new Uint8Array(cap), metres: new Float32Array(cap + 1), run }

  let strict = 0.62
  const walk = (a: number, b: number, L: Float32Array, take: number) => {
    const [x0, y0] = px[a]
    const [x1, y1] = px[b]
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0
    const dx = (x1 - x0) / n
    const dy = (y1 - y0) / n
    let x = x0 + 0.5
    let y = y0 + 0.5
    if (take) {
      const len = Math.hypot(x1 - x0, y1 - y0)
      const d = take * (len / n)
      for (let k = 0; k < n; k++, x += dx, y += dy) L[(y | 0) * RES + (x | 0)] -= d
      return len * take
    }
    let sum = 0
    // an overshoot costs less than a gap, or fine highlights would never let a line through
    for (let k = 0; k < n; k++, x += dx, y += dy) {
      const v = L[(y | 0) * RES + (x | 0)]
      sum += v > 0 ? v : v * strict
    }
    return sum / n
  }
  function step() {
    let c = -1
    for (let k = 0; k < left.length; k++) if (!over[k] && (c < 0 || need[k] > need[c])) c = k
    if (c < 0 || s.count >= cap) return void (s.done = true)
    const L = left[c]
    const a = at[c]
    // a stray black line shows more than a stray colour
    strict = thread === 'cmyk' ? (c === 3 ? 1.5 : 1) : 0.62
    let best = -1
    let val = 0.035
    for (let j = 14; j <= NAILS - 14; j++) {
      const b = (a + j) % NAILS
      if (recent[c].includes(b)) continue
      const v = walk(a, b, L, 0)
      if (v > val) {
        val = v
        best = b
      }
    }
    if (best < 0) {
      // nothing left worth covering from here: walk on round the ring a few times, then give up on this thread
      recent[c].push(a)
      if (recent[c].length > 26) over[c] = true
      at[c] = (a + 37) % NAILS
      return
    }
    need[c] -= walk(a, best, L, deposit)
    if (recent[c].length > 18) recent[c].splice(0, recent[c].length - 18)
    recent[c].push(a)
    at[c] = best
    s.from[s.count] = a
    s.to[s.count] = best
    s.ink[s.count] = c
    const [ax, ay] = nailAt(a)
    const [bx, by] = nailAt(best)
    s.metres[s.count + 1] = s.metres[s.count] + Math.hypot(ax - bx, ay - by) * 0.3 // a board 60 cm across
    s.count++
  }
  function run(ms: number, until = Infinity) {
    const t = performance.now()
    while (!s.done && s.count < until && performance.now() - t < ms) for (let k = 0; k < 4 && !s.done; k++) step()
  }
  return s
}

/* ------------------------------------------------------------------ pictures */

type G = CanvasRenderingContext2D
const canvas = () => {
  const c = document.createElement('canvas')
  c.width = c.height = RES
  return c
}
const rad = (g: G, x: number, y: number, r: number, stops: [number, string][]) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r)
  for (const [k, c] of stops) f.addColorStop(k, c)
  return f
}
const lin = (g: G, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => {
  const f = g.createLinearGradient(x0, y0, x1, y1)
  for (const [k, c] of stops) f.addColorStop(k, c)
  return f
}
const oval = (g: G, x: number, y: number, a: number, b: number, fill: string | CanvasGradient, rot = 0) => {
  g.fillStyle = fill
  g.beginPath()
  g.ellipse(x, y, a, b, rot, 0, Math.PI * 2)
  g.fill()
}

function cat(g: G) {
  g.fillStyle = '#f4efe6'
  g.fillRect(0, 0, 100, 100)
  // shoulders
  g.fillStyle = lin(g, 0, 78, 0, 100, [[0, '#4a4038'], [1, '#2a2420']])
  g.beginPath()
  g.moveTo(16, 100)
  g.bezierCurveTo(18, 84, 30, 78, 50, 78)
  g.bezierCurveTo(70, 78, 82, 84, 84, 100)
  g.fill()
  for (const s of [-1, 1]) {
    g.save()
    g.translate(50, 0)
    g.scale(s, 1)
    g.fillStyle = '#3a322c'
    g.beginPath()
    g.moveTo(9, 28)
    g.quadraticCurveTo(22, 14, 31, 7)
    g.quadraticCurveTo(37, 24, 33, 46)
    g.fill()
    g.fillStyle = lin(g, 28, 12, 22, 40, [[0, '#d99c86'], [1, '#8a5c4c']])
    g.beginPath()
    g.moveTo(17, 28)
    g.quadraticCurveTo(24, 19, 29, 14)
    g.quadraticCurveTo(32, 26, 29, 38)
    g.fill()
    g.restore()
  }
  g.fillStyle = rad(g, 50, 48, 38, [[0, '#a08a76'], [0.55, '#77675a'], [1, '#3b332d']])
  g.beginPath()
  g.moveTo(50, 22)
  g.bezierCurveTo(74, 21, 87, 38, 85, 55)
  g.bezierCurveTo(83, 74, 68, 86, 50, 86)
  g.bezierCurveTo(32, 86, 17, 74, 15, 55)
  g.bezierCurveTo(13, 38, 26, 21, 50, 22)
  g.fill()
  // stripes
  g.strokeStyle = '#241d19'
  g.lineCap = 'round'
  for (const [x0, y0, x1, y1, w] of [[50, 23, 50, 38, 3], [43.5, 23.5, 45.5, 36, 2.6], [56.5, 23.5, 54.5, 36, 2.6], [37, 25, 41, 33, 2.2], [63, 25, 59, 33, 2.2], [16, 54, 27, 57, 2.4], [84, 54, 73, 57, 2.4], [18, 63, 28, 64, 2.4], [82, 63, 72, 64, 2.4], [23, 72, 31, 70, 2.2], [77, 72, 69, 70, 2.2]]) {
    g.lineWidth = w
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
  }
  oval(g, 50, 60, 6, 16, rad(g, 50, 58, 15, [[0, '#d8c8b4'], [1, 'rgba(190,170,150,0)']]))
  oval(g, 42.5, 69.5, 10.5, 8.5, '#f6efe4')
  oval(g, 57.5, 69.5, 10.5, 8.5, '#f6efe4')
  oval(g, 50, 78, 7, 5, '#efe6d8')
  for (const s of [-1, 1]) {
    const x = 50 + s * 16
    oval(g, x, 50, 11.4, 10, '#1a1412', s * 0.12)
    oval(g, x, 50, 9.8, 8.6, rad(g, x, 52, 10, [[0, '#ffe98a'], [0.6, '#d8c43e'], [1, '#7d8a2a']]), s * 0.12)
    oval(g, x, 50, 3.9, 7.9, '#0a0808')
    oval(g, x - 2.6, 46.2, 2.3, 2.5, '#ffffff')
  }
  g.fillStyle = '#c0685c'
  g.beginPath()
  g.moveTo(45.4, 62)
  g.quadraticCurveTo(50, 60.2, 54.6, 62)
  g.quadraticCurveTo(53, 66.5, 50, 67.4)
  g.quadraticCurveTo(47, 66.5, 45.4, 62)
  g.fill()
  g.strokeStyle = '#1d1613'
  g.lineWidth = 1.4
  g.beginPath()
  g.moveTo(50, 67)
  g.lineTo(50, 71)
  g.moveTo(41, 72.6)
  g.quadraticCurveTo(46, 76.4, 50, 71)
  g.quadraticCurveTo(54, 76.4, 59, 72.6)
  g.stroke()
  g.lineWidth = 0.7
  g.strokeStyle = '#17110f'
  for (const s of [-1, 1])
    for (const [y0, y1] of [[67, 61], [69.6, 69], [72, 77]]) {
      g.beginPath()
      g.moveTo(50 + s * 11, y0)
      g.quadraticCurveTo(50 + s * 28, y0 - 2, 50 + s * 45, y1)
      g.stroke()
    }
}

function eye(g: G) {
  g.fillStyle = lin(g, 0, 0, 0, 100, [[0, '#d9b49c'], [0.35, '#e9c7ae'], [0.62, '#f2d6c0'], [1, '#e2b89e']])
  g.fillRect(0, 0, 100, 100)
  // socket shade
  oval(g, 50, 40, 48, 22, rad(g, 50, 40, 44, [[0, 'rgba(120,70,56,.75)'], [0.6, 'rgba(150,96,76,.42)'], [1, 'rgba(190,140,118,0)']]))
  oval(g, 9, 58, 16, 22, rad(g, 8, 58, 20, [[0, 'rgba(120,72,58,.6)'], [1, 'rgba(120,72,58,0)']]))
  // the white
  const lids = () => {
    g.beginPath()
    g.moveTo(10, 60)
    g.bezierCurveTo(24, 38, 48, 31, 66, 38)
    g.bezierCurveTo(80, 43, 88, 51, 93, 57)
    g.bezierCurveTo(80, 70, 62, 76, 46, 74)
    g.bezierCurveTo(30, 72, 18, 67, 10, 60)
  }
  g.save()
  lids()
  g.clip()
  g.fillStyle = rad(g, 50, 58, 44, [[0, '#ffffff'], [0.7, '#e8e4e2'], [1, '#a89a96']])
  g.fillRect(0, 0, 100, 100)
  oval(g, 51, 55, 20.5, 20.5, '#12232e')
  oval(g, 51, 55, 19, 19, rad(g, 51, 55, 19, [[0, '#d99a3e'], [0.42, '#c98a3a'], [0.62, '#3f8f96'], [0.88, '#2b6a80'], [1, '#123040']]))
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2
    g.strokeStyle = i % 2 ? 'rgba(235,240,220,.35)' : 'rgba(10,26,34,.4)'
    g.lineWidth = 0.5
    g.beginPath()
    g.moveTo(51 + Math.cos(a) * 8.6, 55 + Math.sin(a) * 8.6)
    g.lineTo(51 + Math.cos(a) * (15 + (i % 3) * 1.4), 55 + Math.sin(a) * (15 + (i % 3) * 1.4))
    g.stroke()
  }
  oval(g, 51, 55, 8.8, 8.8, '#050505')
  // shade of the upper lid, then the window it reflects
  g.strokeStyle = 'rgba(20,12,14,.55)'
  g.lineWidth = 9
  g.beginPath()
  g.moveTo(8, 59)
  g.bezierCurveTo(24, 35, 48, 28, 66, 35)
  g.bezierCurveTo(80, 40, 90, 50, 95, 57)
  g.stroke()
  oval(g, 44.5, 47.5, 4.6, 5.4, '#ffffff', 0.4)
  oval(g, 57.5, 62.5, 2.2, 2.4, 'rgba(255,255,255,.75)')
  g.restore()
  g.lineCap = 'round'
  g.strokeStyle = '#100a0a'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(9, 60.5)
  g.bezierCurveTo(24, 37, 48, 30, 66, 37)
  g.bezierCurveTo(80, 42, 88, 50, 95, 58)
  g.stroke()
  g.strokeStyle = 'rgba(70,34,30,.8)'
  g.lineWidth = 1.1
  g.beginPath()
  g.moveTo(93, 57.4)
  g.bezierCurveTo(80, 71, 62, 77, 46, 75)
  g.bezierCurveTo(30, 73, 18, 68, 10, 60.5)
  g.stroke()
  // crease, lashes, brow
  g.strokeStyle = 'rgba(80,40,34,.85)'
  g.lineWidth = 1.5
  g.beginPath()
  g.moveTo(14, 47)
  g.bezierCurveTo(30, 27, 56, 22, 74, 31)
  g.bezierCurveTo(84, 36, 90, 42, 95, 49)
  g.stroke()
  g.strokeStyle = '#0c0707'
  for (let i = 0; i < 19; i++) {
    const t = i / 18
    const x = 18 + t * 72
    const y = 60 - Math.sin(Math.min(1, t * 1.02 + 0.13) * Math.PI) * 25 + (t > 0.7 ? (t - 0.7) * 22 : 0) + (t < 0.2 ? (0.2 - t) * 10 : 0) - 0.5
    const lean = (t - 0.42) * 17
    g.lineWidth = 1.15
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + lean * 0.4, y - 7, x + lean, y - 12 - Math.sin(t * 3) * 3)
    g.stroke()
  }
  g.lineWidth = 1
  for (let i = 0; i < 12; i++) {
    const x = 34 + i * 4.4
    const y = 74.4 - Math.abs(i - 3) ** 1.6 * 0.42
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + (i - 4) * 0.7, y + 5)
    g.stroke()
  }
  g.strokeStyle = 'rgba(42,24,18,.92)'
  g.lineWidth = 1.5
  for (let i = 0; i < 46; i++) {
    const t = i / 45
    const x = 8 + t * 82
    const y = 22 - Math.sin(t * 2.5 + 0.25) * 11 + t * t * 9
    const h = 7.4 * (1 - t * 0.62)
    g.beginPath()
    g.moveTo(x, y + h * 0.5)
    g.lineTo(x + 3 + t * 5, y - h * 0.5 + t * 3)
    g.stroke()
  }
}

function parrot(g: G) {
  g.fillStyle = lin(g, 0, 0, 100, 100, [[0, '#fdf6df'], [1, '#d6eedd']])
  g.fillRect(0, 0, 100, 100)
  // closer to the head: a line cannot draw an eye two nails wide
  g.translate(36, 32)
  g.scale(1.14, 1.14)
  g.translate(-32, -31)
  // leaves behind
  for (const [x, y, r, l] of [[84, 22, 2.3, 30], [90, 46, 2.8, 28], [80, 8, 1.9, 26], [88, 74, 3.3, 26]] as const) {
    g.save()
    g.translate(x, y)
    g.rotate(r)
    g.fillStyle = lin(g, 0, 0, l, 0, [[0, '#1f8a56'], [1, '#7cc46a']])
    g.beginPath()
    g.moveTo(-l * 0.4, 0)
    g.quadraticCurveTo(l * 0.2, -8, l * 0.7, 0)
    g.quadraticCurveTo(l * 0.2, 8, -l * 0.4, 0)
    g.fill()
    g.restore()
  }
  // body and head
  g.fillStyle = lin(g, 30, 20, 74, 90, [[0, '#ff4a32'], [0.5, '#e8231c'], [1, '#a80f1c']])
  g.beginPath()
  g.moveTo(25, 34)
  g.bezierCurveTo(28, 14, 48, 7, 61, 15)
  g.bezierCurveTo(76, 24, 78, 46, 82, 66)
  g.bezierCurveTo(85, 82, 86, 92, 86, 102)
  g.lineTo(26, 102)
  g.bezierCurveTo(30, 86, 38, 72, 36, 58)
  g.bezierCurveTo(30, 52, 24, 46, 25, 34)
  g.fill()
  // wing: yellow, then blue
  g.fillStyle = '#ffc814'
  g.beginPath()
  g.moveTo(60, 58)
  g.bezierCurveTo(74, 52, 84, 60, 87, 74)
  g.bezierCurveTo(76, 76, 62, 74, 54, 80)
  g.bezierCurveTo(52, 70, 54, 62, 60, 58)
  g.fill()
  g.fillStyle = lin(g, 50, 74, 90, 100, [[0, '#1f9be0'], [1, '#1440a8']])
  g.beginPath()
  g.moveTo(53, 79)
  g.bezierCurveTo(62, 72, 78, 76, 88, 73)
  g.lineTo(92, 102)
  g.lineTo(46, 102)
  g.quadraticCurveTo(48, 88, 53, 79)
  g.fill()
  g.strokeStyle = 'rgba(8,24,80,.55)'
  g.lineWidth = 1
  for (let i = 0; i < 6; i++) {
    g.beginPath()
    g.moveTo(56 + i * 6, 79 - i * 0.6)
    g.quadraticCurveTo(54 + i * 6.6, 90, 52 + i * 7.4, 102)
    g.stroke()
  }
  // bare face
  oval(g, 41, 33, 14.5, 13.5, '#fffaf0', -0.2)
  g.strokeStyle = '#b3261c'
  g.lineWidth = 0.8
  for (let i = 0; i < 4; i++) {
    g.beginPath()
    g.arc(33, 30, 9 + i * 3.4, 0.35, 1.35)
    g.stroke()
  }
  oval(g, 43, 28.5, 6.6, 6.4, '#1a1208')
  oval(g, 43, 28.5, 5.1, 5, '#ffd84a')
  oval(g, 43, 28.5, 3.4, 3.4, '#070504')
  oval(g, 41.8, 27.2, 1.2, 1.2, '#ffffff')
  // beak
  g.fillStyle = lin(g, 10, 24, 32, 44, [[0, '#f0cf8e'], [0.7, '#d9a860'], [1, '#6b4a2c']])
  g.beginPath()
  g.moveTo(31, 21)
  g.bezierCurveTo(15, 20, 7, 32, 11, 54)
  g.bezierCurveTo(14, 46, 20, 43, 30, 42)
  g.bezierCurveTo(33, 35, 33, 28, 31, 21)
  g.fill()
  g.fillStyle = '#17130f'
  g.beginPath()
  g.moveTo(11, 55)
  g.bezierCurveTo(8, 42, 9, 34, 14, 28)
  g.bezierCurveTo(13, 38, 15, 44, 16, 47)
  g.quadraticCurveTo(12.5, 50, 11, 55)
  g.fill()
  g.beginPath()
  g.moveTo(18, 46)
  g.bezierCurveTo(22, 43.4, 27, 43, 31, 43)
  g.bezierCurveTo(33, 49, 30, 55, 25, 57)
  g.bezierCurveTo(20, 55, 18, 51, 18, 46)
  g.fill()
}

export const PICS = [
  { id: 'cat', label: '猫', draw: cat, thread: 'black' as Thread },
  { id: 'eye', label: '眼睛', draw: eye, thread: 'white' as Thread },
  { id: 'parrot', label: '金刚鹦鹉', draw: parrot, thread: 'cmyk' as Thread },
]
export function paint(draw: (g: G) => void): { pic: Pic; url: string } {
  const c = canvas()
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.scale(RES / 100, RES / 100)
  draw(g)
  return { pic: g.getImageData(0, 0, RES, RES).data, url: c.toDataURL('image/jpeg', 0.85) }
}
export async function fromFile(f: File): Promise<{ pic: Pic; url: string }> {
  const b = await createImageBitmap(f)
  const c = canvas()
  const g = c.getContext('2d', { willReadFrequently: true })!
  const k = RES / Math.min(b.width, b.height)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, RES, RES)
  // faces sit above the middle of a portrait photo
  g.drawImage(b, (RES - b.width * k) / 2, (RES - b.height * k) * (b.height > b.width ? 0.3 : 0.5), b.width * k, b.height * k)
  b.close()
  return { pic: g.getImageData(0, 0, RES, RES).data, url: c.toDataURL('image/jpeg', 0.85) }
}
