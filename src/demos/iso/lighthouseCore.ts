import * as THREE from 'three'

/*
 * Boats and beam, without rendering. A boat only trusts the water it has just seen: being lit fills `sure`, darkness
 * drains it, and speed follows. Routes are fixed curves that thread between the rocks to the three berths.
 */

export const LAMP = new THREE.Vector3(-3.3, 5.35, -3.5)
export const HALF = 8.4
export const SPREAD = 0.25
/** inside this distance the harbour's own lamps show the way */
export const HARBOUR = 5.4

export const ROCKS: [number, number, number][] = [[3.2, -2.6, 0.72], [5.9, 0.6, 0.9], [2.9, 2.0, 0.62], [0.2, 4.6, 0.8], [5.0, 4.6, 0.7], [-3.6, 5.8, 0.75], [6.4, -4.6, 0.6], [2.4, 6.6, 0.5], [-6.6, 3.6, 0.6]]
const v = (x: number, z: number) => new THREE.Vector3(x, 0, z)
/** last point of each route is a berth */
const ROUTES = [
  [v(8.3, -1.6), v(5.6, -1.6), v(4.2, -0.4), v(2.4, -0.2), v(0.9, -1.4), v(-0.1, -2.6)],
  [v(8.2, 2.8), v(5.6, 2.7), v(4.0, 3.4), v(2.0, 3.5), v(0.9, 2.0), v(0.2, 0.2), v(-0.75, -0.9)],
  [v(-1.4, 8.3), v(-1.6, 6.2), v(-2.0, 4.2), v(-1.0, 2.6), v(-1.5, 1.2), v(-2.2, 0.35)],
]
export const BERTHS = ROUTES.map((r) => r[r.length - 1])

export type Boat = { kind: number; route: number; s: number; len: number; curve: THREE.CatmullRomCurve3; v: number; sure: number; lit: number; wait: number; x: number; z: number; yaw: number; show: number }
export type Watch = { boats: Boat[]; yaw: number; reach: number; aim: { on: boolean; x: number; z: number }; home: number; rate: number; dir: THREE.Vector3 }

export function createWatch(): Watch {
  const boats = ROUTES.map((r, i): Boat => {
    const curve = new THREE.CatmullRomCurve3(r, false, 'centripetal')
    const len = curve.getLength()
    return { kind: i, route: i, s: [0.3, 0.12, 0.42][i] * len, len, curve, v: 0, sure: 0, lit: 0, wait: 0, x: 0, z: 0, yaw: 0, show: 1 }
  })
  const w: Watch = { boats, yaw: 0.6, reach: 8.6, aim: { on: false, x: 0, z: 0 }, home: 0, rate: 0.62, dir: new THREE.Vector3(1, 0, 0) }
  stepWatch(w, 0.001)
  return w
}
const a = new THREE.Vector3()
const b = new THREE.Vector3()

export function stepWatch(w: Watch, dt: number) {
  if (w.aim.on) {
    const dx = w.aim.x - LAMP.x
    const dz = w.aim.z - LAMP.z
    const to = Math.atan2(dx, dz)
    const d = Math.atan2(Math.sin(to - w.yaw), Math.cos(to - w.yaw))
    w.yaw += d * (1 - Math.exp(-dt * 7))
    w.reach += (Math.min(13, Math.max(2.4, Math.hypot(dx, dz))) - w.reach) * (1 - Math.exp(-dt * 7))
  } else {
    w.yaw += w.rate * dt
    w.reach += (8.6 - w.reach) * (1 - Math.exp(-dt * 2))
  }
  w.dir.set(Math.sin(w.yaw) * w.reach, -LAMP.y, Math.cos(w.yaw) * w.reach).normalize()

  for (const o of w.boats) {
    a.set(o.x - LAMP.x, 0.3 - LAMP.y, o.z - LAMP.z).normalize()
    const off = Math.acos(Math.min(1, a.dot(w.dir)))
    o.lit = off < SPREAD * 1.12 ? 1 : 0
    const near = Math.hypot(o.x - LAMP.x, o.z - LAMP.z) < HARBOUR
    o.sure = o.lit || near ? Math.min(1, o.sure + dt * 3.2) : Math.max(0, o.sure - dt / 5)
    if (o.wait > 0) {
      o.wait -= dt
      o.v = 0
      if (o.wait < 0.7) o.show = Math.max(0, o.wait / 0.7)
      if (o.wait <= 0) {
        o.s = 0
        o.sure = 0
        o.wait = 0
      }
    } else {
      o.show = Math.min(1, o.show + dt * 1.4)
      const left = o.len - o.s
      const want = 1.25 * Math.min(1, o.sure * 1.6) * Math.min(1, 0.18 + left * 0.8)
      o.v += (want - o.v) * (1 - Math.exp(-dt * 1.7))
      o.s = Math.min(o.len, o.s + o.v * dt)
      if (left < 0.03) {
        o.wait = 4
        w.home++
      }
    }
    const u = Math.min(0.9999, o.s / o.len)
    o.curve.getPointAt(u, a)
    o.curve.getTangentAt(u, b)
    o.x = a.x
    o.z = a.z
    o.yaw = Math.atan2(b.x, b.z)
  }
}
