/*
 * The moving parts a CPU should own: where the funnel stands at each height, and what it has picked up. The foot goes
 * where it is told; every level above chases the one below with a lag, so the column leans and kinks as it walks.
 */

export const LEVELS = 16
export const TOP = 6.4
export type Force = 1 | 3 | 5
export type Thing = { kind: 'cow' | 'barn' | 'tree' | 'truck' | 'bale'; hx: number; hz: number; x: number; y: number; z: number; mode: 'ground' | 'orbit' | 'fall' | 'back'; a: number; r: number; h: number; t: number; vx: number; vy: number; vz: number; rx: number; ry: number; rz: number; spin: number; weight: number; size: number }
export type Storm = { x: Float32Array; z: Float32Array; tx: number; tz: number; hand: boolean; t: number; power: number; force: Force; things: Thing[]; flash: number; next: number; fx: number; fz: number }

const FARM: [Thing['kind'], number, number, number, number][] = [
  // kind, x, z, weight, size
  ['cow', -1.6, 0.6, 1, 1],
  ['cow', -0.5, 1.6, 1, 0.92],
  ['cow', 0.9, 0.9, 1, 1.05],
  ['cow', 1.9, 1.9, 1, 0.9],
  ['cow', 2.9, -0.6, 1, 1],
  ['bale', 0.2, -0.8, 0.8, 1],
  ['bale', -2.5, -0.4, 0.8, 0.9],
  ['bale', 3.6, 1.0, 0.8, 1.1],
  ['tree', -3.4, 1.5, 2, 1],
  ['tree', 4.3, -1.6, 2, 1.15],
  ['tree', 1.7, -2.6, 2, 0.9],
  ['truck', -1.2, -1.9, 3, 1],
  ['barn', 3.2, -3.0, 5, 1],
]
export function createStorm(shift = 0): Storm {
  return {
    x: new Float32Array(LEVELS),
    z: new Float32Array(LEVELS),
    tx: 0,
    tz: 0,
    hand: false,
    t: 0,
    power: 0.7,
    force: 3,
    flash: 0,
    next: 2,
    fx: 0,
    fz: -4,
    things: FARM.map(([kind, x0, z, weight, size], i) => ({ kind, hx: x0 + shift, hz: z, x: x0 + shift, y: 0, z, mode: 'ground', a: 0, r: 1, h: 0, t: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: i * 1.7, rz: 0, spin: 1 + (i % 3) * 0.6, weight, size })),
  }
}
/** funnel radius at height share h */
export const girth = (h: number, p: number) => (0.17 + 0.62 * Math.pow(h, 1.3) + 1.7 * Math.pow(h, 5)) * (0.42 + 0.95 * p)

export function stepStorm(s: Storm, dt: number, side: number) {
  s.t += dt
  const want = s.force === 1 ? 0.32 : s.force === 3 ? 0.72 : 1.15
  s.power += (want - s.power) * (1 - Math.exp(-dt * 0.9))
  if (!s.hand) {
    s.tx = side + Math.sin(s.t * 0.23) * 2.3 + Math.sin(s.t * 0.61) * 0.7
    s.tz = Math.sin(s.t * 0.31 + 1) * 1.7 - 0.2
  }
  const dx = s.tx - s.x[0]
  const dz = s.tz - s.z[0]
  const d = Math.hypot(dx, dz)
  const v = Math.min(d * 1.6, 2.3) * dt
  if (d > 1e-4) {
    s.x[0] += (dx / d) * v
    s.z[0] += (dz / d) * v
  }
  for (let i = 1; i < LEVELS; i++) {
    const h = i / (LEVELS - 1)
    const wx = Math.sin(s.t * 1.5 - h * 5.2) * 0.075 + Math.sin(s.t * 0.7 + h * 3) * 0.05
    const wz = Math.cos(s.t * 1.2 - h * 4.4) * 0.075
    const k = 1 - Math.exp(-dt * 10)
    s.x[i] += (s.x[i - 1] + wx - s.x[i]) * k
    s.z[i] += (s.z[i - 1] + wz - s.z[i]) * k
  }
  // lightning in the cloud base
  s.flash *= Math.exp(-dt * 5.5)
  s.next -= dt
  if (s.next < 0) {
    s.next = s.flash > 0.2 || Math.sin(s.t * 91) > 0.2 ? 2.2 + (Math.sin(s.t * 13) + 1) * 2.2 : 0.13
    s.flash = 1
    s.fx = s.x[LEVELS - 1] + Math.sin(s.t * 37) * 4.5
    s.fz = -2.5 + Math.sin(s.t * 53) * 3.5
  }
  const at = (h: number, a: Float32Array) => {
    const f = Math.min(LEVELS - 1.001, Math.max(0, h) * (LEVELS - 1))
    const i = Math.floor(f)
    return a[i] + (a[i + 1] - a[i]) * (f - i)
  }
  for (const o of s.things) {
    o.t += dt
    if (o.mode === 'ground') {
      const g = Math.hypot(o.x - s.x[0], o.z - s.z[0])
      const pull = s.power * 1.5 - o.weight * 0.17
      // it rattles before it lets go
      const near = Math.max(0, 1 - g / (0.75 + s.power * 0.55))
      o.rz = Math.sin(s.t * 31 + o.hx * 9) * near * 0.12
      if (near > 0.12 && pull > 0.12) {
        o.mode = 'orbit'
        o.t = 0
        o.a = Math.atan2(o.z - s.z[0], o.x - s.x[0])
        o.r = Math.max(0.35, g)
        o.h = 0.02
      }
    } else if (o.mode === 'orbit') {
      const top = 0.72 - o.weight * 0.075 + 0.1 * Math.sin(o.hx * 3)
      o.h += (top - o.h) * (1 - Math.exp(-dt * 0.42)) + Math.sin(s.t * 1.3 + o.hz) * dt * 0.03
      const r = girth(o.h, s.power) * 1.12 + 0.34 + 0.07 * o.weight
      o.r += (r - o.r) * (1 - Math.exp(-dt * 2.2))
      const w = (3.1 + s.power * 1.6) / (0.55 + o.r)
      o.a += w * dt
      const px = o.x
      const py = o.y
      const pz = o.z
      o.x = at(o.h, s.x) + Math.cos(o.a) * o.r
      o.z = at(o.h, s.z) + Math.sin(o.a) * o.r
      o.y = o.h * TOP
      o.vx = (o.x - px) / dt
      o.vy = (o.y - py) / dt
      o.vz = (o.z - pz) / dt
      o.rx += dt * 1.7 * o.spin
      o.ry += dt * 2.3 * o.spin
      o.rz += dt * 1.1 * o.spin
      if (o.t > 9 + o.hx + o.weight || s.power * 1.5 < o.weight * 0.17) {
        o.mode = 'fall'
        const l = Math.hypot(o.vx, o.vz) || 1
        const k = Math.min(1, 3.2 / l)
        o.vx *= k
        o.vz *= k
        o.vy = 1.2
      }
    } else if (o.mode === 'fall') {
      o.vy -= dt * 5.2
      o.x += o.vx * dt
      o.y += o.vy * dt
      o.z += o.vz * dt
      o.rx += dt * 2 * o.spin
      o.rz += dt * 1.5 * o.spin
      if (o.y <= 0) {
        o.y = 0
        if (Math.abs(o.vy) > 1.2) {
          o.vy = Math.abs(o.vy) * 0.28
          o.vx *= 0.4
          o.vz *= 0.4
        } else {
          o.mode = 'back'
          o.t = 0
        }
      }
    } else {
      // gets up, dusts itself off, wanders home
      const k = 1 - Math.exp(-dt * 5)
      const up = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2
      o.rx = up(o.rx) * (1 - k)
      o.rz = up(o.rz) * (1 - k)
      if (o.t > 1.2) {
        const gx = o.hx - o.x
        const gz = o.hz - o.z
        const g = Math.hypot(gx, gz)
        const step = Math.min(g, dt * 1.1)
        if (g > 0.02) {
          o.x += (gx / g) * step
          o.z += (gz / g) * step
          o.ry += up(Math.atan2(gx, gz) - Math.PI / 2 - o.ry) * k
          o.y = Math.abs(Math.sin(o.t * 9)) * 0.05
        } else {
          o.mode = 'ground'
          o.y = 0
        }
      }
    }
  }
}
