/*
 * The ski hill without rendering. Coordinates: d runs down the fall line towards the viewer, l across it (right on
 * screen); x = (d + l)/√2, z = (d − l)/√2. A skier is a point with a heading that swings from side to side, is pulled
 * back to the fall line, and is pushed away by trees, neighbours and the edge.
 */

export const HALF = 7.2
const Q = Math.SQRT1_2
export const toXZ = (d: number, l: number): [number, number] => [(d + l) * Q, (d - l) * Q]
export const toDL = (x: number, z: number): [number, number] => [(x + z) * Q, (x - z) * Q]

export function height(x: number, z: number) {
  const [d, l] = toDL(x, z)
  const s = Math.max(0, (3.4 - d) / 13.2)
  const run = 6.2 * Math.pow(s, 1.18)
  const roll = (0.34 * Math.sin(l * 0.95 + 0.6) + 0.2 * Math.sin(l * 2.1 - d * 0.35)) * Math.min(1, s * 3.2)
  const crest = -0.055 * l * l * Math.min(1, s * 2)
  return 0.5 + run + roll + crest * 0.55 + 0.12 * Math.sin(d * 1.25) * Math.min(1, s * 4)
}
export const LIFT = { l: 3.35, bottom: 4.9, top: -5.9 }
const TOP_Y = 1.75
export const CHAIRS = 14
/** cable: up on one side, down on the other; u 0 … 1 round the loop */
export function chairAt(u: number, out: { x: number; y: number; z: number; up: boolean }) {
  const k = ((u % 1) + 1) % 1
  const up = k < 0.5
  const t = up ? k * 2 : 2 - k * 2
  const d = LIFT.bottom + (LIFT.top - LIFT.bottom) * t
  const [x, z] = toXZ(d, LIFT.l + (up ? -0.32 : 0.32))
  const [x0, z0] = toXZ(LIFT.bottom, LIFT.l)
  const [x1, z1] = toXZ(LIFT.top, LIFT.l)
  const y0 = height(x0, z0) + TOP_Y
  const y1 = height(x1, z1) + TOP_Y
  out.x = x
  out.z = z
  out.y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI * 3) ** 2 * 0.12
  out.up = up
}

const rand = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}
export type Tree = { x: number; z: number; s: number }
export function plant(): Tree[] {
  const out: Tree[] = []
  for (let i = 0; i < 700 && out.length < 58; i++) {
    const x = (rand(i, 1) - 0.5) * 2 * (HALF - 0.45)
    const z = (rand(i, 2) - 0.5) * 2 * (HALF - 0.45)
    const [d, l] = toDL(x, z)
    if (d > 2.6 || d < -8.6) continue
    if (Math.abs(l - LIFT.l) < 0.95) continue
    // three open pistes between belts of trees
    const lane = Math.min(Math.abs(l + 4.2 + 0.4 * Math.sin(d * 0.5)), Math.abs(l + 1.5 - 0.5 * Math.sin(d * 0.45 + 1)), Math.abs(l - 1.2 - 0.3 * Math.sin(d * 0.6)))
    if (lane < 0.95) continue
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 0.62)) continue
    out.push({ x, z, s: 0.75 + rand(i, 3) * 0.5 })
  }
  return out
}

export type Mode = 'ski' | 'glide' | 'queue' | 'lift' | 'off'
export type Skier = { mode: Mode; x: number; z: number; y: number; dir: number; v: number; lean: number; ph: number; rate: number; amp: number; lane: number; seat: number; chair: number; pop: number; wait: number; extra: boolean; max: number }
export type Hill = { skiers: Skier[]; trees: Tree[]; lift: number; runs: number; now: number }
export const PEOPLE = 26

export function createHill(): Hill {
  const h: Hill = { skiers: [], trees: plant(), lift: 0, runs: 0, now: 0 }
  for (let i = 0; i < PEOPLE; i++) {
    const s: Skier = { mode: 'off', x: 0, z: 0, y: 0, dir: 0, v: 0, lean: 0, ph: rand(i, 11) * 6, rate: 1.5 + rand(i, 12) * 0.9, amp: 0.7 + rand(i, 13) * 0.45, lane: 0, seat: 0, chair: -1, pop: 0, wait: 0, extra: i >= 20, max: 0.85 + rand(i, 14) * 0.65 }
    h.skiers.push(s)
    if (i < 20) drop(s, -7.8 + rand(i, 15) * 9, [-4.2, -1.5, 1.2][i % 3] + (rand(i, 16) - 0.5) * 0.9)
  }
  return h
}
function drop(s: Skier, d: number, l: number) {
  const [x, z] = toXZ(d, l)
  s.mode = 'ski'
  s.x = x
  s.z = z
  s.dir = 0
  s.v = 0.6
  s.pop = 0
  s.lane = l
  s.y = height(x, z)
}
/** let someone start from this spot; false when it is off the slope */
export function send(h: Hill, x: number, z: number) {
  const [d, l] = toDL(x, z)
  if (d > 2.4 || Math.abs(x) > HALF - 0.3 || Math.abs(z) > HALF - 0.3) return false
  const s = h.skiers.find((k) => k.mode === 'off') ?? h.skiers.filter((k) => k.mode === 'queue').pop() ?? h.skiers.reduce((a, b) => (a.mode === 'lift' ? b : toDL(a.x, a.z)[0] > toDL(b.x, b.z)[0] ? a : b))
  drop(s, d, l)
  return true
}

const c = { x: 0, y: 0, z: 0, up: true }
export function stepHill(h: Hill, dt: number) {
  h.now += dt
  const was = h.lift
  h.lift += dt * 0.036
  const line = h.skiers.filter((s) => s.mode === 'queue').sort((a, b) => a.wait - b.wait)
  for (let k = 0; k < CHAIRS; k++) {
    const a = (((was + k / CHAIRS) % 1) + 1) % 1
    const b = (((h.lift + k / CHAIRS) % 1) + 1) % 1
    // a chair swings round the bottom wheel: the next two in line sit down
    if (b < a) for (const [i, s] of line.splice(0, 2).entries()) Object.assign(s, { mode: 'lift', chair: k, seat: i })
  }
  h.skiers.forEach((s, i) => {
    s.pop = Math.min(1, s.pop + dt * 2.5)
    if (s.mode === 'lift') {
      chairAt(h.lift + s.chair / CHAIRS, c)
      s.x = c.x
      s.y = c.y
      s.z = c.z
      const [d] = toDL(c.x, c.z)
      if (d < LIFT.top + 0.35 || !c.up) {
        if (s.extra) {
          s.mode = 'off'
          return
        }
        // pick a piste, a different one from last time as a rule
        const lanes = [-4.2, -1.5, 1.2]
        s.lane = lanes[Math.floor(rand(i + Math.floor(h.now * 3), 21) * 3)] + (rand(i, h.now | 0) - 0.5) * 0.8
        s.mode = 'ski'
        const [x, z] = toXZ(LIFT.top, LIFT.l - 0.55)
        s.x = x
        s.z = z
        s.dir = -1.2
        s.v = 0.8
      }
      return
    }
    if (s.mode === 'queue') {
      const n = line.indexOf(s)
      const [x, z] = toXZ(LIFT.bottom + 0.25 + Math.floor(n / 2) * 0.42, LIFT.l - 0.55 - (n % 2) * 0.3 - Math.floor(n / 2) * 0.22)
      s.x += (x - s.x) * (1 - Math.exp(-dt * 2.6))
      s.z += (z - s.z) * (1 - Math.exp(-dt * 2.6))
      s.dir += (Math.PI * 0.9 - s.dir) * (1 - Math.exp(-dt * 3))
      s.y = height(s.x, s.z)
      s.lean *= Math.exp(-dt * 6)
      s.v = 0
      return
    }
    if (s.mode === 'off') return
    let [d, l] = toDL(s.x, s.z)
    // dir: 0 = straight down the fall line, + = towards the right of the screen
    let want: number
    let vmax = s.max
    if (s.mode === 'ski') {
      s.ph += dt * s.rate
      want = Math.sin(s.ph) * s.amp + Math.max(-0.75, Math.min(0.75, (s.lane + 0.35 * Math.sin(d * 0.5) - l) * 0.42))
      if (d < -4.4) want += Math.max(-1.1, Math.min(1.1, (s.lane - l) * 0.35))
      if (d > 3.1) {
        s.mode = 'glide'
        h.runs++
      }
    } else {
      const tl = LIFT.l - 0.7 - l
      const td = LIFT.bottom + 0.8 - d
      want = Math.atan2(tl, td)
      vmax = Math.min(1.3, 0.4 + Math.hypot(tl, td) * 0.8)
      if (Math.hypot(tl, td) < 0.55) {
        s.mode = 'queue'
        s.wait = h.now
        return
      }
    }
    let push = 0
    const sd = Math.cos(s.dir)
    const sl = Math.sin(s.dir)
    const look = (x: number, z: number, r: number, gain: number) => {
      const [od, ol] = toDL(x, z)
      const ad = od - d
      const al = ol - l
      const ahead = ad * sd + al * sl
      const side = al * sd - ad * sl
      const reach = 1.5
      if (ahead < -0.1 || ahead > reach || Math.abs(side) > r) return
      push += (side > 0 ? -1 : 1) * gain * (1 - ahead / reach) * (1 - (Math.abs(side) / r) * 0.6)
    }
    for (const t of h.trees) if (Math.abs(t.x - s.x) < 1.6 && Math.abs(t.z - s.z) < 1.6) look(t.x, t.z, 0.52, 2.6)
    for (const o of h.skiers) if (o !== s && (o.mode === 'ski' || o.mode === 'glide') && Math.abs(o.x - s.x) < 1.2 && Math.abs(o.z - s.z) < 1.2) look(o.x, o.z, 0.34, 1.2)
    const edge = HALF - 0.5
    if (Math.abs(s.x) > edge || Math.abs(s.z) > edge) push += l > 0 ? -1.4 : 1.4
    want = Math.max(-1.5, Math.min(1.5, want + push))
    const turn = (want - s.dir) * (1 - Math.exp(-dt * (push ? 7 : 3.6)))
    s.dir += turn
    s.lean += (Math.max(-0.6, Math.min(0.6, (turn / Math.max(dt, 1e-3)) * 0.3 * Math.min(1, s.v))) - s.lean) * (1 - Math.exp(-dt * 7))
    // skidding across the hill brakes
    s.v += ((vmax * (0.45 + 0.55 * Math.cos(Math.min(1.4, Math.abs(s.dir)))) - s.v) * (1 - Math.exp(-dt * 1.6)))
    d += Math.cos(s.dir) * s.v * dt
    l += Math.sin(s.dir) * s.v * dt
    // never through a trunk
    let [x, z] = toXZ(d, l)
    for (const t of h.trees) {
      const g = Math.hypot(x - t.x, z - t.z)
      if (g < 0.24 && g > 1e-4) {
        x = t.x + ((x - t.x) / g) * 0.24
        z = t.z + ((z - t.z) / g) * 0.24
      }
    }
    s.x = Math.max(-HALF + 0.15, Math.min(HALF - 0.15, x))
    s.z = Math.max(-HALF + 0.15, Math.min(HALF - 0.15, z))
    s.y = height(s.x, s.z)
  })
}
