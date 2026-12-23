/*
 * Vibration of a thin plate driven at its centre, as a sum of its resonant modes.
 *
 *   square plate   φ_mn(x, y) = cos(mπx) cos(nπy) ± cos(nπx) cos(mπy),   f_mn ∝ m² + n²
 *   round plate    φ_nk(r, θ) = J_n(κ r) cos(nθ),                        f_nk ∝ κ²
 *
 * At a driving frequency f every mode answers with a Lorentzian weight, so between two resonances the figure is a
 * weak mixture of both neighbours — which is why the sand only snaps into a crisp drawing near a resonance.
 */

export type PlateKind = 'square' | 'round'
export type Mode = { f: number; label: string; a: number; b: number; sign: number }

/** field resolution (cells per side); plate coordinates run −1 … 1 */
export const GRID = 129

const SQUARE: [number, number, number][] = [
  [0, 2, -1],
  [2, 2, 1],
  [0, 4, -1],
  [2, 4, 1],
  [2, 4, -1],
  [0, 6, 1],
  [4, 6, -1],
  [2, 6, 1],
  [2, 8, -1],
  [4, 8, 1],
  [6, 8, -1],
  [4, 10, -1],
]

// [angular order n, radial wave number κ] — κ are zeros of J_n', i.e. antinodes on the free rim
const ROUND: [number, number][] = [
  [0, 7.0156],
  [3, 8.0152],
  [6, 7.5013],
  [4, 9.2824],
  [0, 10.1735],
  [5, 10.5199],
  [8, 9.6474],
  [6, 11.7349],
  [3, 11.3459],
  [0, 13.3237],
  [8, 14.1155],
  [12, 13.8788],
]

export const MODES: Record<PlateKind, Mode[]> = {
  square: SQUARE.map(([m, n, sign]) => ({ f: 34 * (m * m + n * n), label: `${m}·${n}`, a: m, b: n, sign })).sort((p, q) => p.f - q.f),
  round: ROUND.map(([n, k]) => ({ f: 17.5 * k * k, label: `${n}⌀`, a: n, b: k, sign: 1 })).sort((p, q) => p.f - q.f),
}
// two square modes share m² + n² when only the sign differs: a real plate splits them a little
MODES.square.forEach((m, i, all) => {
  if (i && Math.abs(m.f - all[i - 1].f) < 60) m.f = all[i - 1].f + 170
})

export const F_MIN = 90
export const F_MAX = 4300

/** Bessel J_n(x) by its integral form — plenty accurate for a lookup table */
function besselJ(n: number, x: number) {
  const N = 48
  let s = 0
  for (let i = 0; i < N; i++) {
    const t = ((i + 0.5) / N) * Math.PI
    s += Math.cos(n * t - x * Math.sin(t))
  }
  return s / N
}

/** every mode shape sampled on the grid, normalised to a peak of 1 */
function buildShapes(kind: PlateKind) {
  return MODES[kind].map((mode) => {
    const out = new Float32Array(GRID * GRID)
    const { a, b, sign } = mode
    if (kind === 'square') {
      const ca = new Float32Array(GRID)
      const cb = new Float32Array(GRID)
      for (let i = 0; i < GRID; i++) {
        const x = i / (GRID - 1) - 0.5
        ca[i] = Math.cos(a * Math.PI * x)
        cb[i] = Math.cos(b * Math.PI * x)
      }
      for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) out[j * GRID + i] = ca[i] * cb[j] + sign * cb[i] * ca[j]
    } else {
      const R = 160
      const radial = new Float32Array(R + 2)
      for (let i = 0; i < R + 2; i++) radial[i] = besselJ(a, (b * i) / R)
      for (let j = 0; j < GRID; j++)
        for (let i = 0; i < GRID; i++) {
          const x = (i / (GRID - 1)) * 2 - 1
          const y = (j / (GRID - 1)) * 2 - 1
          const r = Math.min(1, Math.hypot(x, y)) * R
          const k = Math.floor(r)
          const v = radial[k] + (radial[k + 1] - radial[k]) * (r - k)
          out[j * GRID + i] = v * Math.cos(a * Math.atan2(y, x))
        }
    }
    let peak = 1e-6
    for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]))
    for (let i = 0; i < out.length; i++) out[i] /= peak
    return out
  })
}

const cache: Partial<Record<PlateKind, Float32Array[]>> = {}

/** writes the plate's vibration amplitude at frequency f into `out`; returns the resonance strength 0 … 1 */
export function sampleField(kind: PlateKind, f: number, out: Float32Array) {
  const shapes = (cache[kind] ??= buildShapes(kind))
  const modes = MODES[kind]
  out.fill(0)
  let best = 0
  for (let k = 0; k < modes.length; k++) {
    const width = 26 + modes[k].f * 0.012
    const d = (f - modes[k].f) / width
    const w = 1 / (1 + d * d)
    if (w < 0.004) continue
    best = Math.max(best, w)
    const s = shapes[k]
    for (let i = 0; i < out.length; i++) out[i] += s[i] * w
  }
  return best
}

export function nearestMode(kind: PlateKind, f: number) {
  const modes = MODES[kind]
  let k = 0
  for (let i = 1; i < modes.length; i++) if (Math.abs(modes[i].f - f) < Math.abs(modes[k].f - f)) k = i
  return k
}
