/*
 * A closed drawing is a periodic complex signal; its DFT says which turning circles (frequency, radius, starting
 * angle) add up to it. Circles are handed out largest first, so a few already give the gist.
 */

export type Pt = [number, number]
export type Circle = { f: number; r: number; a: number }
export const SAMPLES = 512
export const MAX = 120

/** evenly spaced points along a closed polyline */
export function resample(p: Pt[], n: number): Pt[] {
  const q = [...p, p[0]]
  const len = [0]
  for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]))
  const total = len[len.length - 1] || 1
  const out: Pt[] = []
  let k = 1
  for (let i = 0; i < n; i++) {
    const s = (i / n) * total
    while (len[k] < s) k++
    const t = (s - len[k - 1]) / (len[k] - len[k - 1] || 1)
    out.push([q[k - 1][0] + (q[k][0] - q[k - 1][0]) * t, q[k - 1][1] + (q[k][1] - q[k - 1][1]) * t])
  }
  return out
}

export function transform(p: Pt[]): { centre: Pt; circles: Circle[] } {
  const n = p.length
  const circles: Circle[] = []
  let centre: Pt = [0, 0]
  const top = MAX / 2 + 4
  for (let f = -top; f <= top; f++) {
    let re = 0
    let im = 0
    for (let i = 0; i < n; i++) {
      const w = (-2 * Math.PI * f * i) / n
      re += p[i][0] * Math.cos(w) - p[i][1] * Math.sin(w)
      im += p[i][0] * Math.sin(w) + p[i][1] * Math.cos(w)
    }
    re /= n
    im /= n
    if (f === 0) centre = [re, im]
    else circles.push({ f, r: Math.hypot(re, im), a: Math.atan2(im, re) })
  }
  circles.sort((a, b) => b.r - a.r)
  return { centre, circles: circles.slice(0, MAX) }
}

/** where the pen is at time u (0 … 1) with the first n circles; fractional n lets the last one grow in */
export function penAt(c: Circle[], centre: Pt, n: number, u: number, out: Pt) {
  let x = centre[0]
  let y = centre[1]
  const m = Math.min(c.length, Math.ceil(n))
  for (let i = 0; i < m; i++) {
    const k = Math.min(1, n - i)
    const w = 2 * Math.PI * c[i].f * u + c[i].a
    x += Math.cos(w) * c[i].r * k
    y += Math.sin(w) * c[i].r * k
  }
  out[0] = x
  out[1] = y
}

/** closed Catmull-Rom through a few points; a point given twice in a row stays a corner */
function spline(p: Pt[], per = 14): Pt[] {
  const out: Pt[] = []
  const n = p.length
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]]
    if (b[0] === c[0] && b[1] === c[1]) continue
    for (let k = 0; k < per; k++) {
      const t = k / per
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)
      out.push([f(0), f(1)])
    }
  }
  return out
}
const twice = (x: number, y: number): Pt[] => [
  [x, y],
  [x, y],
]

export const SHAPES: { id: string; label: string; pts: Pt[] }[] = [
  {
    id: 'cat',
    label: '猫',
    // sitting, seen from behind: ears, back, tail curling round to the right
    pts: spline([...twice(-0.62, 1.62), [-0.42, 1.38], [-0.18, 1.33], [0.06, 1.38], ...twice(0.27, 1.62), [0.34, 1.2], [0.36, 0.88], [0.2, 0.58], [0.42, 0.22], [0.68, -0.28], [0.8, -0.82], [1.12, -0.92], [1.36, -0.62], [1.26, -0.3], [1.42, -0.2], [1.62, -0.52], [1.5, -1.02], [1.08, -1.3], [0.55, -1.32], [-0.2, -1.34], [-0.86, -1.3], [-1.08, -1.02], [-1.02, -0.4], [-0.78, 0.2], [-0.52, 0.58], [-0.7, 0.9], [-0.7, 1.24]]),
  },
  { id: 'heart', label: '心', pts: Array.from({ length: 240 }, (_, i): Pt => { const t = (i / 240) * Math.PI * 2; return [(16 * Math.sin(t) ** 3) / 11.5, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 11.5 + 0.2] }) },
  {
    id: 'whale',
    label: '鲸',
    pts: spline([[-1.75, -0.1], [-1.62, 0.42], [-1.1, 0.78], [-0.4, 0.84], [0.25, 0.6], [0.8, 0.22], [1.18, 0.22], [1.38, 0.55], ...twice(1.3, 1.02), [1.62, 0.82], ...twice(2.02, 0.98), [1.92, 0.55], [1.58, 0.18], [1.28, -0.28], [0.7, -0.68], [0.0, -0.84], [-0.24, -0.86], ...twice(0.02, -1.26), [-0.42, -1.16], [-0.66, -0.86], [-1.2, -0.74], [-1.62, -0.5]]),
  },
  { id: 'star', label: '星', pts: Array.from({ length: 10 }, (_, i): Pt => { const a = Math.PI / 2 + (i / 10) * Math.PI * 2; const r = i % 2 ? 0.66 : 1.62; return [Math.cos(a) * r, Math.sin(a) * r] }) },
]
