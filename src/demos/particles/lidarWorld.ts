/*
 * The street the LiDAR drives down, and the scanner itself.
 *
 * Axes: x across the street (the car's right is −x), y up, z forwards, metres. The street is made of boxes, vertical
 * cylinders and spheres, generated in 24 m chunks from a hash of the chunk number, so it never ends and never repeats
 * visibly. Every frame the scanner turns by a small wedge; only primitives inside that wedge are tested, which makes
 * thousands of analytic ray casts per frame cheap enough for one thread. Nothing here is ever drawn as geometry.
 */

export const enum Cls {
  ground = 0,
  building = 1,
  plant = 2,
  vehicle = 3,
  person = 4,
  pole = 5,
}

const enum Kind {
  box,
  cyl,
  ball,
}

type Prim = {
  k: Kind
  cls: Cls
  // box: min/max · cyl: x, z, r, y0, y1 · ball: x, y, z, r
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
  owner: Actor | null
}

export type Actor = {
  type: 'car' | 'person'
  x: number
  z: number
  /** velocity, m/s */
  vx: number
  vz: number
  w: number
  h: number
  l: number
  /** recent hits, decaying — how sure the tracker is */
  conf: number
  phase: number
  prims: Prim[]
  jaywalker: boolean
}

const CHUNK = 24
export const SENSOR_Y = 1.95
const MAX_RANGE = 72
const KERB = 5.7
export const EGO_X = -1.75

const rnd = (n: number) => {
  const x = Math.sin(n * 91.345 + 47.853) * 47453.5453
  return x - Math.floor(x)
}

const prim = (k: Kind, cls: Cls, a: number, b: number, c: number, d: number, e: number, f: number, owner: Actor | null = null): Prim => ({ k, cls, a, b, c, d, e, f, owner })
const box = (cls: Cls, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, o: Actor | null = null) => prim(Kind.box, cls, x0, y0, z0, x1, y1, z1, o)
const cyl = (cls: Cls, x: number, z: number, r: number, y0: number, y1: number, o: Actor | null = null) => prim(Kind.cyl, cls, x, z, r, y0, y1, 0, o)
const ball = (cls: Cls, x: number, y: number, z: number, r: number, o: Actor | null = null) => prim(Kind.ball, cls, x, y, z, r, 0, 0, o)

function parkedCar(out: Prim[], x: number, z: number, tall: boolean) {
  const h = tall ? 1.95 : 1.02
  out.push(box(Cls.vehicle, x - 0.92, 0.28, z - 2.2, x + 0.92, h, z + 2.2))
  if (!tall) out.push(box(Cls.vehicle, x - 0.78, h, z - 1.35, x + 0.78, 1.5, z + 0.95))
  for (const dz of [-1.35, 1.35]) for (const dx of [-0.8, 0.8]) out.push(ball(Cls.vehicle, x + dx, 0.32, z + dz, 0.31))
}

function buildChunk(n: number): Prim[] {
  const out: Prim[] = []
  const z0 = n * CHUNK
  for (const side of [-1, 1]) {
    const s = n * 7.31 + side * 3.17
    const wall = 8.9
    // two façades per chunk with different setbacks and heights; sometimes a gap with a low garden wall
    let z = z0
    for (let i = 0; i < 2; i++) {
      const len = i === 0 ? 9 + rnd(s + 1) * 6 : z0 + CHUNK - z
      const gap = rnd(s + i * 5 + 2) < 0.2
      const back = wall + rnd(s + i * 9 + 3) * 1.4
      const h = gap ? 1.1 : 4.6 + rnd(s + i * 4 + 4) * 9
      const x0 = side * back
      const x1 = side * (back + (gap ? 0.3 : 9))
      out.push(box(Cls.building, Math.min(x0, x1), 0, z + 0.25, Math.max(x0, x1), h, z + len - 0.25))
      if (!gap) {
        // a door canopy, window bays and a cornice give the walls something to catch the beams
        out.push(box(Cls.building, Math.min(x0, x0 - side * 1.1), 2.75, z + 1.6, Math.max(x0, x0 - side * 1.1), 2.95, z + 4.6))
        for (let y = 4; y < h - 1.4; y += 2.9)
          for (let q = z + 1.4; q < z + len - 2.2; q += 3.1) out.push(box(Cls.building, Math.min(x0, x0 - side * 0.42), y, q, Math.max(x0, x0 - side * 0.42), y + 1.5, q + 1.5))
      }
      z += len
    }
    // street trees and lamp posts along the kerb
    const kx = side * 6.6
    for (let i = 0; i < 2; i++) {
      const tz = z0 + 4 + i * 12 + rnd(s + 20 + i) * 3
      if (rnd(s + 30 + i) < 0.72) {
        const h = 2.2 + rnd(s + 40 + i) * 0.7
        const r = 1.15 + rnd(s + 50 + i) * 0.5
        out.push(cyl(Cls.plant, kx, tz, 0.14, 0, h))
        out.push(ball(Cls.plant, kx, h + r * 0.75, tz, r))
        out.push(ball(Cls.plant, kx + 0.6, h + r * 0.35, tz + 0.7, r * 0.72))
        out.push(ball(Cls.plant, kx - 0.4, h + r * 0.5, tz - 0.8, r * 0.66))
      }
    }
    out.push(cyl(Cls.pole, side * 6.05, z0 + 10.5, 0.07, 0, 6.2))
    out.push(box(Cls.pole, Math.min(side * 6.05, side * 4.3), 6.1, z0 + 10.42, Math.max(side * 6.05, side * 4.3), 6.2, z0 + 10.58))
    if (rnd(s + 60) < 0.4) {
      // a bus shelter
      const bx = side * 7.6
      out.push(box(Cls.pole, bx - 0.8, 2.35, z0 + 13.5, bx + 0.8, 2.45, z0 + 17))
      out.push(box(Cls.pole, bx + side * 0.72 - 0.04, 0.3, z0 + 13.5, bx + side * 0.72 + 0.04, 2.35, z0 + 17))
    }
    for (let i = 0; i < 3; i++) if (rnd(s + 70 + i) < 0.55) parkedCar(out, side * 4.65, z0 + 4 + i * 7.6, rnd(s + 80 + i) < 0.22)
  }
  return out
}

function makeActor(type: Actor['type'], x: number, z: number, vx: number, vz: number): Actor {
  const car = type === 'car'
  const a: Actor = { type, x, z, vx, vz, w: car ? 1.9 : 0.7, h: car ? 1.55 : 1.8, l: car ? 4.5 : 0.7, conf: 0, phase: rnd(x * 3 + z) * 6, prims: [], jaywalker: false }
  a.prims = car
    ? [box(Cls.vehicle, 0, 0, 0, 0, 0, 0, a), box(Cls.vehicle, 0, 0, 0, 0, 0, 0, a), ...[0, 1, 2, 3].map(() => ball(Cls.vehicle, 0, 0, 0, 0.32, a))]
    : [cyl(Cls.person, 0, 0, 0.23, 0.8, 1.45, a), ball(Cls.person, 0, 1.63, 0, 0.14, a), cyl(Cls.person, 0, 0, 0.09, 0, 0.85, a), cyl(Cls.person, 0, 0, 0.09, 0, 0.85, a)]
  return a
}

function poseActor(a: Actor) {
  const p = a.prims
  const set = (q: Prim, v: number[]) => {
    q.a = v[0]
    q.b = v[1]
    q.c = v[2]
    q.d = v[3]
    q.e = v[4] ?? 0
    q.f = v[5] ?? 0
  }
  if (a.type === 'car') {
    const s = a.vz >= 0 ? 1 : -1
    set(p[0], [a.x - 0.92, 0.28, a.z - 2.2, a.x + 0.92, 1.0, a.z + 2.2])
    const c0 = a.z - s * 1.45
    const c1 = a.z + s * 0.8
    set(p[1], [a.x - 0.78, 1.0, Math.min(c0, c1), a.x + 0.78, 1.5, Math.max(c0, c1)])
    for (let i = 0; i < 4; i++) set(p[2 + i], [a.x + (i & 1 ? 0.8 : -0.8), 0.32, a.z + (i & 2 ? 1.35 : -1.35), 0.32])
  } else {
    const v = Math.hypot(a.vx, a.vz) || 1
    const st = Math.sin(a.phase) * 0.3
    const dx = a.vx / v
    const dz = a.vz / v
    set(p[0], [a.x, a.z, 0.23, 0.8, 1.45])
    set(p[1], [a.x, 1.63, a.z, 0.14])
    set(p[2], [a.x + dx * st - dz * 0.1, a.z + dz * st + dx * 0.1, 0.09, 0, 0.85])
    set(p[3], [a.x - dx * st + dz * 0.1, a.z - dz * st - dx * 0.1, 0.09, 0, 0.85])
  }
}

/** ring buffer of returns, written straight into the GPU attributes */
export type Cloud = {
  cap: number
  pos: Float32Array
  /** birth time · class + intensity · range */
  data: Float32Array
  head: number
}

export type World = {
  z: number
  v: number
  time: number
  angle: number
  /** points returned during the last second (smoothed) */
  rate: number
  braking: boolean
  actors: Actor[]
  chunks: Map<number, Prim[]>
  /** ends of the beams fired most recently, for drawing them */
  beams: Float32Array
  beamCount: number
}

export function createWorld(): World {
  const w: World = { z: 0, v: 7, time: 0, angle: 0, rate: 0, braking: false, actors: [], chunks: new Map(), beams: new Float32Array(48 * 3), beamCount: 0 }
  w.actors.push(makeActor('car', EGO_X, 21, 0, 7))
  for (const z of [14, 38, 62]) w.actors.push(makeActor('car', 1.75, z, 0, -7.5 - rnd(z) * 1.5))
  const walkers: [number, number, number][] = [
    [-7.3, 9, 1.2],
    [-7.9, 22, -1.1],
    [7.2, 16, 1.3],
    [7.9, 30, -1.2],
    [-7.5, 44, 1.0],
  ]
  for (const [x, z, v] of walkers) w.actors.push(makeActor('person', x, z, 0, v))
  return w
}

/** someone steps off the kerb in front of the car */
export function jaywalk(w: World) {
  if (w.actors.some((a) => a.jaywalker)) return false
  const a = makeActor('person', -5.4, w.z + 15 + w.v * 0.4, 1.55, 0)
  a.jaywalker = true
  w.actors.push(a)
  return true
}

export function stepWorld(w: World, dt: number) {
  w.time += dt
  const wrap = 34
  const lead = w.actors[0]
  let limit = 7.6
  // keep a gap to the car in front
  const gap = lead.z - w.z - 4.5
  limit = Math.min(limit + Math.max(0, gap - 14) * 0.35, 11, Math.max(0, (gap - 6) * 0.9 + 4))
  w.braking = false
  for (const a of w.actors) {
    if (!a.jaywalker) continue
    const ahead = a.z - w.z - 2.4
    // anybody in, or about to enter, our lane
    if (ahead > -1 && ahead < 26 && a.x > -5.2 && a.x < EGO_X + 2.3) {
      limit = Math.min(limit, Math.sqrt(2 * 3.4 * Math.max(0, ahead - 3.6)))
      w.braking = true
    }
  }
  const acc = limit > w.v ? 2.2 : 7
  w.v += Math.sign(limit - w.v) * Math.min(Math.abs(limit - w.v), acc * dt)
  w.z += w.v * dt

  for (let i = w.actors.length - 1; i >= 0; i--) {
    const a = w.actors[i]
    a.x += a.vx * dt
    a.z += a.vz * dt
    a.phase += dt * 6.2 * Math.hypot(a.vx, a.vz) * 0.9
    a.conf *= Math.exp(-dt * 1.1)
    if (a.jaywalker) {
      if (a.x > 6.6 || a.z < w.z - 24) {
        w.actors.splice(i, 1)
        continue
      }
      // oncoming cars also wait
    } else if (i > 0) {
      const back = a.type === 'car' ? 26 : 24
      if (a.z < w.z - back) a.z += a.type === 'car' ? 96 + rnd(w.time) * 14 : 66 + rnd(w.time) * 8
      if (a.z > w.z + 84) a.z -= wrap * 2
    }
    if (a.type === 'car' && a.vz < 0) {
      const j = w.actors.find((q) => q.jaywalker && q.x > -2 && q.x < 4.2 && a.z - q.z > 0 && a.z - q.z < 14)
      const want = j ? -Math.sqrt(Math.max(0, 2 * 4 * (a.z - j.z - 4))) : -8
      a.vz += (Math.max(want, -8) - a.vz) * Math.min(1, dt * 5)
    }
    if (a === lead) a.vz = 7.2
    poseActor(a)
  }

  const c0 = Math.floor((w.z - 30) / CHUNK)
  const c1 = Math.floor((w.z + 76) / CHUNK)
  for (const k of w.chunks.keys()) if (k < c0 || k > c1) w.chunks.delete(k)
  for (let c = c0; c <= c1; c++) if (!w.chunks.has(c)) w.chunks.set(c, buildChunk(c))
}

/* ------------------------------------------------------------------ the scanner */

const TAU = Math.PI * 2
const wedge: Prim[] = []

/** angular test: can this primitive be touched by rays between a0 and a0 + da? */
function inWedge(p: Prim, ox: number, oz: number, mid: number, half: number) {
  let cx: number, cz: number, r: number
  if (p.k === Kind.box) {
    cx = (p.a + p.d) / 2
    cz = (p.c + p.f) / 2
    r = Math.hypot(p.d - p.a, p.f - p.c) / 2
  } else if (p.k === Kind.cyl) {
    cx = p.a
    cz = p.b
    r = p.c
  } else {
    cx = p.a
    cz = p.c
    r = p.d
  }
  const dx = cx - ox
  const dz = cz - oz
  const d = Math.hypot(dx, dz)
  if (d <= r + 0.1) return true
  if (d - r > MAX_RANGE) return false
  let da = Math.atan2(dx, dz) - mid
  da -= TAU * Math.round(da / TAU)
  return Math.abs(da) <= half + Math.asin(Math.min(1, r / d))
}

/** fires every beam over the wedge turned during dt; returns the number of points written */
export function scan(w: World, cloud: Cloud, dt: number, beams: number, stepsPerTurn: number, hz: number) {
  const ox = EGO_X
  const oy = SENSOR_Y
  const oz = w.z
  const a0 = w.angle
  const steps = Math.max(1, Math.round(hz * dt * stepsPerTurn))
  const da = TAU / stepsPerTurn
  w.angle = (a0 + steps * da) % TAU

  wedge.length = 0
  const half = (steps * da) / 2
  for (const list of w.chunks.values()) for (const p of list) if (inWedge(p, ox, oz, a0 + half, half)) wedge.push(p)
  for (const a of w.actors) for (const p of a.prims) if (inWedge(p, ox, oz, a0 + half, half)) wedge.push(p)

  let written = 0
  w.beamCount = 0
  const beamEvery = Math.max(1, Math.floor(beams / 24))
  for (let s = 0; s < steps; s++) {
    const az = a0 + (s + 1) * da
    const sa = Math.sin(az)
    const ca = Math.cos(az)
    for (let b = 0; b < beams; b++) {
      // like a real unit, beams bunch up around the horizon
      const u = (b + 0.5) / beams
      const el = u < 0.78 ? -0.42 * (1 - u / 0.78) ** 1.55 : ((u - 0.78) / 0.22) * 0.3
      const ce = Math.cos(el)
      const dx = sa * ce
      const dy = Math.sin(el)
      const dz = ca * ce
      let t = MAX_RANGE
      let hit: Prim | null = null
      let ground = 0
      if (dy < 0) {
        const tr = -oy / dy
        const gx = ox + dx * tr
        if (Math.abs(gx) < KERB) {
          if (tr < t) {
            t = tr
            ground = 1
          }
        } else {
          // the pavement is 14 cm higher: either its top or the face of the kerb
          const tp = (0.14 - oy) / dy
          const px = ox + dx * tp
          const tk = Math.abs(px) >= KERB ? tp : ((dx > 0 ? KERB : -KERB) - ox) / dx
          if (tk < t) {
            t = tk
            ground = 2
          }
        }
      }
      for (let i = 0; i < wedge.length; i++) {
        const p = wedge[i]
        let h = -1
        if (p.k === Kind.box) {
          const ix = 1 / dx
          const iy = 1 / dy
          const iz = 1 / dz
          const x0 = (p.a - ox) * ix
          const x1 = (p.d - ox) * ix
          const y0 = (p.b - oy) * iy
          const y1 = (p.e - oy) * iy
          const z0 = (p.c - oz) * iz
          const z1 = (p.f - oz) * iz
          const n = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1))
          const f = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1))
          if (n <= f && n > 0) h = n
        } else if (p.k === Kind.cyl) {
          const cx = ox - p.a
          const cz = oz - p.b
          const A = dx * dx + dz * dz
          const B = cx * dx + cz * dz
          const D = B * B - A * (cx * cx + cz * cz - p.c * p.c)
          if (D > 0) {
            const q = (-B - Math.sqrt(D)) / A
            const y = oy + dy * q
            if (y >= p.d && y <= p.e) h = q
          }
        } else {
          const cx = ox - p.a
          const cy = oy - p.b
          const cz = oz - p.c
          const B = cx * dx + cy * dy + cz * dz
          const D = B * B - (cx * cx + cy * cy + cz * cz - p.d * p.d)
          if (D > 0) h = -B - Math.sqrt(D)
        }
        if (h > 0 && h < t) {
          t = h
          hit = p
        }
      }
      const fired = s === steps - 1 && b % beamEvery === 0 && w.beamCount < 48
      if (fired) {
        const k = w.beamCount++ * 3
        w.beams[k] = ox + dx * t
        w.beams[k + 1] = oy + dy * t
        w.beams[k + 2] = oz + dz * t
      }
      if (!hit && !ground) continue
      const cls = hit ? hit.cls : Cls.ground
      // weak echoes get lost: far away, on foliage, at grazing angles on tarmac
      const drop = cls === Cls.plant ? 0.28 : cls === Cls.ground ? Math.min(0.6, t / 70) : t / 160
      if (Math.random() < drop) continue
      const r = t + (Math.random() + Math.random() - 1) * (cls === Cls.plant ? 0.35 : 0.025)
      const x = ox + dx * r
      const y = oy + dy * r
      const z = oz + dz * r
      let glow = cls === Cls.ground ? 0.16 : 0.5
      if (cls === Cls.ground) {
        // paint reflects far better than tarmac
        const zm = z - Math.floor(z / 6) * 6
        const zc = z - Math.floor(z / 72) * 72
        const xr = Math.abs(x)
        if (ground === 1) {
          if (xr < 0.1 && zm < 3) glow = 0.95
          else if (Math.abs(xr - 3.45) < 0.08) glow = 0.8
          else if (zc > 30 && zc < 33 && xr < 5.2 && (x + 100) % 1 < 0.52) glow = 0.95
        } else glow = 0.3
      }
      if (hit?.owner) hit.owner.conf += 0.05
      const k = cloud.head * 3
      cloud.pos[k] = x
      cloud.pos[k + 1] = y
      cloud.pos[k + 2] = z
      cloud.data[k] = w.time
      cloud.data[k + 1] = cls + glow * 0.99
      cloud.data[k + 2] = r
      cloud.head = (cloud.head + 1) % cloud.cap
      written++
    }
  }
  w.rate += (written / dt - w.rate) * Math.min(1, dt * 2)
  return written
}
