/*
 * Hydrogen wave functions, in Bohr radii. ψ(r,θ,φ) = R_nl(r) · P_l^|m|(cos θ) · {cos mφ | sin |m|φ} — the real orbitals of
 * chemistry books. The quantum axis is +y on screen.
 */

export type Orbital = { n: number; l: number; m: number }
export const LETTERS = ['s', 'p', 'd', 'f']
/** all shells up to n = 4, one entry per subshell */
export const SUBSHELLS: { n: number; l: number }[] = [1, 2, 3, 4].flatMap((n) => Array.from({ length: n }, (_, l) => ({ n, l })))
/** names of the real orbitals, by l, then m = 0, 1, −1, 2, −2 … */
export const M_NAMES: { m: number; name: string }[][] = [
  [{ m: 0, name: 's' }],
  [
    { m: 0, name: 'z' },
    { m: 1, name: 'x' },
    { m: -1, name: 'y' },
  ],
  [
    { m: 0, name: 'z²' },
    { m: 1, name: 'xz' },
    { m: -1, name: 'yz' },
    { m: 2, name: 'x²−y²' },
    { m: -2, name: 'xy' },
  ],
  [
    { m: 0, name: 'z³' },
    { m: 1, name: 'xz²' },
    { m: 2, name: 'z(x²−y²)' },
    { m: -2, name: 'xyz' },
    { m: 3, name: 'x(x²−3y²)' },
  ],
]

const fact = (n: number) => {
  let f = 1
  for (let i = 2; i <= n; i++) f *= i
  return f
}
/** generalised Laguerre polynomial L_k^a(x) */
function laguerre(k: number, a: number, x: number) {
  let p0 = 1
  if (k === 0) return p0
  let p1 = 1 + a - x
  for (let i = 1; i < k; i++) {
    const p2 = ((2 * i + 1 + a - x) * p1 - (i + a) * p0) / (i + 1)
    p0 = p1
    p1 = p2
  }
  return p1
}
export function radial({ n, l }: Orbital, r: number) {
  const rho = (2 * r) / n
  const norm = Math.sqrt((2 / n) ** 3 * (fact(n - l - 1) / (2 * n * fact(n + l))))
  return norm * Math.exp(-rho / 2) * rho ** l * laguerre(n - l - 1, 2 * l + 1, rho)
}
/** normalised associated Legendre part, |m| ≤ l ≤ 3 */
export function polar({ l, m }: Orbital, x: number) {
  const k = Math.abs(m)
  const s = Math.sqrt(Math.max(0, 1 - x * x))
  let pmm = 1
  for (let i = 1; i <= k; i++) pmm *= (2 * i - 1) * s
  let p = pmm
  if (l > k) {
    let a = pmm
    let b = x * (2 * k + 1) * pmm
    for (let ll = k + 2; ll <= l; ll++) {
      const c = ((2 * ll - 1) * x * b - (ll + k - 1) * a) / (ll - k)
      a = b
      b = c
    }
    p = b
  }
  return Math.sqrt((((2 * l + 1) / (4 * Math.PI)) * fact(l - k)) / fact(l + k)) * p
}
export const azimuth = (m: number, phi: number) => (m === 0 ? 1 : Math.SQRT2 * (m > 0 ? Math.cos(m * phi) : Math.sin(-m * phi)))
export const psi = (o: Orbital, r: number, x: number, phi: number) => radial(o, r) * polar(o, x) * azimuth(o.m, phi)

/** mean radius in Bohr radii */
export const meanRadius = ({ n, l }: Orbital) => (3 * n * n - l * (l + 1)) / 2
export const energy = (n: number) => -13.6057 / (n * n)

/** an orbital this one can trade a photon with: l differs by one, n differs */
export function partnerOf({ n, l, m }: Orbital): Orbital {
  const to: Record<string, [number, number]> = { '1,0': [2, 1], '2,0': [3, 1], '2,1': [1, 0], '3,0': [2, 1], '3,1': [2, 0], '3,2': [2, 1], '4,0': [3, 1], '4,1': [3, 0], '4,2': [3, 1], '4,3': [3, 2] }
  const [a, b] = to[`${n},${l}`]
  return { n: a, l: b, m: Math.sign(m) * Math.min(Math.abs(m), b) }
}

const TABLE = 1024
/** inverse of the cumulative distribution of `f` over [a, b] */
function sampler(f: (x: number) => number, a: number, b: number) {
  const cdf = new Float64Array(TABLE + 1)
  for (let i = 0; i < TABLE; i++) cdf[i + 1] = cdf[i] + f(a + ((i + 0.5) / TABLE) * (b - a))
  const total = cdf[TABLE]
  return (u: number) => {
    const t = u * total
    let lo = 0
    let hi = TABLE
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (cdf[mid] <= t) lo = mid
      else hi = mid
    }
    const w = cdf[hi] - cdf[lo]
    return a + ((lo + (w > 0 ? (t - cdf[lo]) / w : 0.5)) / TABLE) * (b - a)
  }
}

export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Draws `count` positions with probability |ψ|². With a partner the points follow (|ψa| + |ψb|)², which bounds the
 * density at every moment, and `amp` carries both amplitudes so a shader can weigh each point as the phase turns.
 * Returns positions already scaled so the cloud fills a sphere of about `fill`, and that scale (world units per a₀).
 */
export function sampleCloud(a: Orbital, b: Orbital | null, count: number, fill: number, out: { pos: Float32Array; amp: Float32Array }) {
  const rnd = mulberry(a.n * 131 + a.l * 17 + a.m * 7 + (b ? 999 : 1))
  const make = (o: Orbital) => {
    const max = 2.6 * o.n * o.n + 8 * o.n
    return {
      r: sampler((r) => (r * radial(o, r)) ** 2, 0, max),
      x: sampler((x) => polar(o, x) ** 2, -1, 1),
      p: sampler((p) => azimuth(o.m, p) ** 2, 0, Math.PI * 2),
    }
  }
  const A = make(a)
  const B = b && make(b)
  const radii = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    for (;;) {
      const S = B && rnd() < 0.5 ? B : A
      const r = S.r(rnd())
      const x = S.x(rnd())
      const phi = S.p(rnd())
      const va = psi(a, r, x, phi)
      let ca = va < 0 ? -1 : 1
      let cb = 0
      if (b) {
        const vb = psi(b, r, x, phi)
        const sum = Math.abs(va) + Math.abs(vb)
        if (rnd() > (sum * sum) / (2 * (va * va + vb * vb) + 1e-30)) continue
        ca = va / (sum || 1)
        cb = vb / (sum || 1)
      }
      const s = Math.sqrt(1 - x * x)
      out.pos[i * 3] = r * s * Math.cos(phi)
      out.pos[i * 3 + 1] = r * x
      out.pos[i * 3 + 2] = r * s * Math.sin(phi)
      out.amp[i * 2] = ca
      out.amp[i * 2 + 1] = cb
      radii[i] = r
      break
    }
  }
  const k = fill / radii.sort()[Math.floor(count * 0.93)]
  for (let i = 0; i < count * 3; i++) out.pos[i] *= k
  return k
}
