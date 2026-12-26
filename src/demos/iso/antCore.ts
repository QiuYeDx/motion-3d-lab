/*
 * An ant nest seen through its cut face. The face is the plane x (right) / y (up); the meadow on top is x / z.
 * Tunnels are a graph of polylines. Every ant follows a list of points and, on arriving, decides what to do next:
 *   scouts wander the grass → the first to touch food walks home leaving a scent → ants at the door follow the
 *   strongest scent, and refresh it only if they come back with something, so a finished trail fades by itself.
 */

export const W = 7.2 // half width of the block
export const D = 3.1 // half depth
export const DEEP = -9.4
export type V = { x: number; y: number }
type Node = V & { r?: number; h?: number; room?: Room }
export type Room = 'queen' | 'nursery' | 'store' | 'garden' | 'waste'
export const ROOM_NAME: Record<Room, [string, string]> = {
  queen: ['王室', '蚁后一辈子不出门，只管产卵'],
  nursery: ['育婴室', '卵和幼虫分堆放好，隔一阵换个地方'],
  store: ['粮仓', '外面搬回来的吃的都堆在这儿'],
  garden: ['菌圃', '有些蚂蚁自己种蘑菇吃'],
  waste: ['垃圾间', '脏东西集中放，离粮仓远远的'],
}
/** r, h: half width and half height of a chamber */
export const NODES: Record<string, Node> = {
  door: { x: 0.6, y: 0 },
  a: { x: 0.35, y: -1.25 },
  b: { x: -0.15, y: -2.6 },
  c: { x: 0.5, y: -4.1 },
  d: { x: -0.1, y: -5.7 },
  store: { x: -3.7, y: -2.35, r: 1.35, h: 0.72, room: 'store' },
  nursery: { x: 3.6, y: -3.2, r: 1.4, h: 0.74, room: 'nursery' },
  garden: { x: -3.9, y: -5.4, r: 1.4, h: 0.82, room: 'garden' },
  queen: { x: 2.5, y: -6.9, r: 1.6, h: 0.86, room: 'queen' },
  waste: { x: -2.6, y: -8.1, r: 0.95, h: 0.5, room: 'waste' },
}
/** tunnels, with the bends between their ends */
export const EDGES: [string, string, V[]][] = [
  ['door', 'a', [{ x: 0.85, y: -0.6 }]],
  ['a', 'b', [{ x: 0.0, y: -1.9 }]],
  ['b', 'c', [{ x: 0.35, y: -3.3 }]],
  ['c', 'd', [{ x: 0.35, y: -4.95 }]],
  ['a', 'store', [{ x: -0.8, y: -1.45 }, { x: -1.9, y: -2.15 }]],
  ['b', 'nursery', [{ x: 0.9, y: -2.65 }, { x: 2.0, y: -3.25 }]],
  ['c', 'garden', [{ x: -0.9, y: -4.3 }, { x: -2.1, y: -5.2 }]],
  ['d', 'queen', [{ x: 0.5, y: -6.35 }, { x: 1.1, y: -6.75 }]],
  ['d', 'waste', [{ x: -0.6, y: -6.7 }, { x: -1.6, y: -7.7 }]],
  ['nursery', 'queen', [{ x: 4.55, y: -4.5 }, { x: 4.2, y: -5.9 }]],
]
const curve = (pts: V[]) => {
  // Catmull–Rom through all points
  const out: V[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    for (let k = 0; k < 8; k++) {
      const t = k / 8
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) })
    }
  }
  out.push(pts[pts.length - 1])
  return out
}
export const PATHS = EDGES.map(([a, b, via]) => ({ a, b, pts: curve([NODES[a], ...via, NODES[b]]) }))

/** shortest way between two rooms, as points */
const ROUTE = new Map<string, V[]>()
function route(from: string, to: string): V[] {
  const key = `${from}>${to}`
  const hit = ROUTE.get(key)
  if (hit) return hit
  const len = (p: V[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - p[i].x, q.y - p[i].y), 0)
  const dist: Record<string, number> = { [from]: 0 }
  const prev: Record<string, V[]> = { [from]: [] }
  const open = new Set(Object.keys(NODES))
  while (open.size) {
    let n = ''
    for (const k of open) if (k in dist && (!n || dist[k] < dist[n])) n = k
    if (!n || n === to) break
    open.delete(n)
    for (const p of PATHS) {
      if (p.a !== n && p.b !== n) continue
      const m = p.a === n ? p.b : p.a
      const pts = p.a === n ? p.pts : [...p.pts].reverse()
      const d = dist[n] + len(pts)
      if (!(m in dist) || d < dist[m]) {
        dist[m] = d
        prev[m] = [...prev[n], ...pts]
      }
    }
  }
  ROUTE.set(key, prev[to] ?? [])
  return prev[to] ?? []
}

const ROOMS = Object.values(NODES).filter((n) => n.r)
/** tunnel pieces, each path with a box round it so far-off ones can be skipped */
const TUBES = PATHS.map(({ pts }) => {
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), n: pts.length - 1, v: Float64Array.from(pts.flatMap((p) => [p.x, p.y])) }
})
/** signed distance to the hollow parts, negative inside; only good to about 0.8, further away it just says "far" */
export function hollow(x: number, y: number) {
  const dy = y - Math.max(0, Math.min(0.8, y))
  let d = Math.sqrt((x - NODES.door.x) ** 2 + dy * dy) - 0.27
  for (const n of ROOMS) {
    const px = (x - n.x) / n.r!
    const py = ((y - n.y) / n.h!) * (y < n.y ? 1.12 : 1) // chambers have a flat floor
    const q = (Math.sqrt(px * px + py * py) - 1) * n.h!
    if (q < d) d = q
  }
  let best = (Math.min(d, 0.8) + 0.27) ** 2
  for (const t of TUBES) {
    const bx = Math.max(t.x0 - x, 0, x - t.x1)
    const by = Math.max(t.y0 - y, 0, y - t.y1)
    if (bx * bx + by * by > best) continue
    const v = t.v
    for (let i = 0; i < t.n; i++) {
      const ax = v[i * 2]
      const ay = v[i * 2 + 1]
      const ux = v[i * 2 + 2] - ax
      const uy = v[i * 2 + 3] - ay
      const k = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)))
      const ex = x - ax - ux * k
      const ey = y - ay - uy * k
      const q = ex * ex + ey * ey
      if (q < best) best = q
    }
  }
  return Math.min(d, Math.sqrt(best) - 0.27)
}

/* ------------------------------------------------------------------ the colony */

export type Food = { id: number; x: number; z: number; left: number; full: number; kind: number; scent: number; found: boolean; drop: number }
type Job = 'scout' | 'fetch' | 'nurse' | 'gardener' | 'cleaner' | 'court'
export type Ant = {
  job: Job
  /** 0 on the grass (a = x, b = z), 1 underground (a = x, b = y) */
  under: number
  a: number
  b: number
  dir: number
  walk: number
  speed: number
  path: V[]
  i: number
  wait: number
  carry: '' | 'food' | 'egg' | 'leaf' | 'bit'
  tint: number
  room: string
  goal: Food | null
  off: number
  size: number
  hurry: number
}
export type Colony = { ants: Ant[]; foods: Food[]; store: number; eggs: number; rain: number; shut: number; now: number; next: number; brought: number; found: number; idle: number }

/** the door opens at the front edge, where the block is cut */
export const DOOR = { x: NODES.door.x, z: D - 0.35 }
const rnd = Math.random
/** things standing on the grass that ants walk round: x, z, radius */
export const ROCKS: [number, number, number][] = [[-4.9, -1.5, 0.75], [4.7, -1.75, 0.55], [-2.2, 1.9, 0.3], [5.9, 1.2, 0.35], [-6.1, 1.5, 0.4], [2.7, -2.3, 0.35]]
const free = (x: number, z: number, pad = 0.25) => Math.abs(x) < W - 0.5 && Math.abs(z) < D - 0.45 && ROCKS.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + pad)

const inRoom = (k: string): V => {
  const n = NODES[k]
  if (!n.r) return { x: n.x, y: n.y }
  const a = rnd() * Math.PI * 2
  const q = Math.sqrt(rnd()) * 0.72
  return { x: n.x + Math.cos(a) * n.r * q, y: n.y + Math.sin(a) * n.h! * q }
}
function make(job: Job, room: string): Ant {
  const p = inRoom(room)
  return { job, under: 1, a: p.x, b: p.y, dir: rnd() * 6.28, walk: rnd() * 9, speed: 0.75 + rnd() * 0.35, path: [], i: 0, wait: rnd() * 3, carry: '', tint: rnd(), room, goal: null, off: (rnd() - 0.5) * 0.22, size: 0.85 + rnd() * 0.3, hurry: 0 }
}
export function createColony(n = 84): Colony {
  const c: Colony = { ants: [], foods: [], store: 9, eggs: 26, rain: 0, shut: 0, now: 0, next: 1, brought: 0, found: 0, idle: 0 }
  for (let i = 0; i < n; i++) {
    const k = i / n
    c.ants.push(k < 0.2 ? make('scout', 'store') : k < 0.62 ? make('fetch', 'store') : k < 0.78 ? make('nurse', 'nursery') : k < 0.89 ? make('gardener', 'garden') : k < 0.95 ? make('cleaner', 'waste') : make('court', 'queen'))
  }
  dropFood(c, -3.0, 0.4)
  return c
}
export function dropFood(c: Colony, x: number, z: number) {
  if (!free(x, z, 0.15) || Math.hypot(x - DOOR.x, z - DOOR.z) < 1.1) return false
  if (c.foods.length > 5) return false
  c.foods.push({ id: c.next, x, z, left: 26, full: 26, kind: c.next++ % 4, scent: 0, found: false, drop: 0 })
  return true
}
/** height of the grass: flat, with the spoil heap round the door and a dimple where the hole goes down */
export function ground(x: number, z: number) {
  const d = Math.hypot(x - DOOR.x, (z - DOOR.z) * 0.9)
  const heap = 0.62 * Math.exp(-((d / 0.78) ** 2)) + 0.12 * Math.exp(-((d / 1.7) ** 2))
  const t = Math.min(1, Math.max(0, (d - 0.12) / 0.34))
  return 0.05 * Math.sin(x * 1.1 + 1) * Math.sin(z * 1.3) + heap * t * t * (3 - 2 * t)
}
/** a walk over the grass that keeps clear of stones */
function stroll(x0: number, z0: number, x1: number, z1: number, wob: number): V[] {
  const out: V[] = []
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5))
  const px = -(z1 - z0)
  const pz = x1 - x0
  const l = Math.hypot(px, pz) || 1
  const ph = rnd() * 6
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const w = Math.sin(t * Math.PI) * wob * Math.sin(t * 5 + ph)
    let x = x0 + (x1 - x0) * t + (px / l) * w
    let z = z0 + (z1 - z0) * t + (pz / l) * w
    for (const [a, b, r] of ROCKS) {
      const d = Math.hypot(x - a, z - b)
      const m = r + 0.24
      if (d < m) {
        x = a + ((x - a) / (d || 1)) * m
        z = b + ((z - b) / (d || 1)) * m
      }
    }
    out.push({ x, y: z })
  }
  return out
}
const send = (a: Ant, to: string) => {
  a.path = [...route(a.room, to), inRoom(to)]
  a.i = 0
  a.room = to
}
function wander(a: Ant) {
  for (let t = 0; t < 12; t++) {
    const g = a.dir + (rnd() - 0.5) * 2.4
    const l = 0.8 + rnd() * 1.8
    const x = a.a + Math.cos(g) * l
    const z = a.b + Math.sin(g) * l
    if (free(x, z)) {
      a.path = stroll(a.a, a.b, x, z, 0.1)
      a.i = 0
      return
    }
  }
  a.path = stroll(a.a, a.b, DOOR.x + (rnd() - 0.5) * 4, (rnd() - 0.5) * 2.5, 0.2)
  a.i = 0
}
const goHome = (a: Ant) => {
  a.path = stroll(a.a, a.b, DOOR.x, DOOR.z, a.goal && a.carry ? 0.06 : 0.25)
  a.i = 0
}

/** what an ant does once it has arrived somewhere */
function decide(c: Colony, a: Ant) {
  const wet = c.rain > 0
  if (!a.under) {
    if (Math.hypot(a.a - DOOR.x, a.b - DOOR.z) < 0.12 && (a.carry || wet || a.job === 'fetch')) {
      if (c.shut > 0.5) return void (a.wait = 0.2)
      // down through the door
      a.under = 1
      a.a = DOOR.x
      a.b = 0
      a.room = 'door'
      send(a, a.carry === 'leaf' ? 'garden' : 'store')
      return
    }
    if (wet) return goHome(a)
    if (a.job === 'scout') {
      if (rnd() < 0.05) {
        // now and then a scrap of leaf for the garden
        a.carry = 'leaf'
        return goHome(a)
      }
      return wander(a)
    }
    // a carrier that reached the spot it was sent to
    const f = a.goal
    if (f && c.foods.includes(f) && f.left > 0 && Math.hypot(a.a - f.x, a.b - f.z) < 0.6) {
      f.left--
      a.carry = 'food'
      a.tint = f.kind
      a.wait = 0.35
      return goHome(a)
    }
    if (rnd() < 0.5) return wander(a)
    a.goal = null
    return goHome(a)
  }
  // underground
  if (a.carry === 'food' && a.room === 'store') {
    a.carry = ''
    c.store = Math.min(60, c.store + 1)
    c.brought++
    a.wait = 0.4 + rnd()
    return
  }
  if (a.carry === 'leaf' && a.room === 'garden') {
    a.carry = ''
    a.wait = 1
    return
  }
  if (a.job === 'scout' || a.job === 'fetch') {
    if (a.room === 'door') {
      if (wet || c.shut > 0.02) return send(a, rnd() < 0.5 ? 'a' : 'b')
      a.under = 0
      a.a = DOOR.x
      a.b = DOOR.z
      if (a.job === 'scout') {
        a.dir = -Math.PI * rnd()
        return wander(a)
      }
      const f = strongest(c)
      a.goal = f
      if (!f) return wander(a)
      a.path = stroll(DOOR.x, DOOR.z, f.x + (rnd() - 0.5) * 0.5, f.z + (rnd() - 0.5) * 0.5, 0.07)
      a.i = 0
      return
    }
    if (wet) return void (a.wait = 0.5 + rnd() * 2, rnd() < 0.3 && send(a, ['a', 'b', 'store', 'c'][Math.floor(rnd() * 4)]))
    if (a.job === 'scout') return send(a, 'door')
    // carriers wait for a scent at the door; a strong one brings more of them out
    const f = strongest(c)
    if (f && rnd() < 0.25 + f.scent * 0.75) {
      a.hurry = 1
      return send(a, 'door')
    }
    a.hurry = 0
    if (rnd() < 0.25) return send(a, ['store', 'a', 'b', 'garden', 'nursery', 'c'][Math.floor(rnd() * 6)])
    a.path = [NODES[a.room].r ? inRoom(a.room) : { x: a.a, y: a.b }]
    a.i = 0
    a.wait = 0.5 + rnd() * 2
    return
  }
  if (a.job === 'nurse') {
    // eggs go from the queen to the nursery
    if (a.room === 'queen' && !a.carry) {
      a.carry = 'egg'
      a.wait = 0.6
      return send(a, 'nursery')
    }
    if (a.room === 'nursery' && a.carry) {
      a.carry = ''
      a.wait = 1 + rnd() * 2
      return
    }
    if (rnd() < 0.4) return send(a, 'queen')
  } else if (a.job === 'cleaner') {
    if (a.room === 'waste') {
      a.carry = ''
      return send(a, ['store', 'garden', 'nursery'][Math.floor(rnd() * 3)])
    }
    a.carry = 'bit'
    a.wait = 0.8
    return send(a, 'waste')
  } else if (a.job === 'court' && a.room === 'queen' && rnd() < 0.12) return send(a, 'store')
  else if (a.job === 'court' && a.room !== 'queen') return send(a, 'queen')
  a.path = [inRoom(a.room)]
  a.i = 0
  a.wait = 0.4 + rnd() * 1.8
}
const strongest = (c: Colony) => {
  // chosen in proportion to the scent, so two sources share the crowd
  let sum = 0
  for (const f of c.foods) sum += f.left > 0 ? f.scent : 0
  if (sum < 0.05) return null
  let r = rnd() * sum
  for (const f of c.foods) if (f.left > 0 && (r -= f.scent) <= 0) return f
  return null
}

export function stepColony(c: Colony, dt: number) {
  c.now += dt
  c.rain = Math.max(0, c.rain - dt)
  const inside = c.ants.every((a) => a.under)
  // the last one in pulls a pebble over the hole
  const shut = c.rain > 0 && inside ? 1 : 0
  c.shut += Math.sign(shut - c.shut) * Math.min(Math.abs(shut - c.shut), dt * 1.6)
  for (const f of c.foods) {
    f.scent = Math.max(0, f.scent - dt * (c.rain > 0 ? 0.3 : 0.045))
    f.drop = Math.min(1, f.drop + dt * 2.2)
  }
  for (let i = c.foods.length - 1; i >= 0; i--) if (c.foods[i].left <= 0 && c.foods[i].scent <= 0) c.foods.splice(i, 1)
  // nobody has dropped anything for a while: something falls off a picnic
  c.idle = c.foods.length || c.rain > 0 ? 0 : c.idle + dt
  if (c.idle > 9 && dropFood(c, (rnd() * 2 - 1) * (W - 1), (rnd() * 1.7 - 1) * (D - 0.8))) c.idle = 0
  c.store = Math.max(4, c.store - dt * 0.05)
  for (const a of c.ants) {
    if (a.wait > 0) {
      a.wait -= dt
      continue
    }
    const p = a.path[a.i]
    if (!p) {
      decide(c, a)
      continue
    }
    const wetRun = c.rain > 0 && !a.under ? 1.9 : 1
    const v = a.speed * (a.carry ? 0.82 : 1) * (1 + 0.35 * a.hurry) * wetRun
    const tx = p.x - a.a
    const ty = p.y - a.b
    const l = Math.hypot(tx, ty)
    if (l < v * dt + 0.02) {
      a.a = p.x
      a.b = p.y
      a.i++
    } else {
      a.a += (tx / l) * v * dt
      a.b += (ty / l) * v * dt
      const to = Math.atan2(ty, tx)
      a.dir += Math.atan2(Math.sin(to - a.dir), Math.cos(to - a.dir)) * Math.min(1, dt * 9)
    }
    a.walk += v * dt
    if (!a.under && c.rain > 0 && a.job === 'scout' && a.path.length && Math.hypot(a.path[a.path.length - 1].x - DOOR.x, a.path[a.path.length - 1].y - DOOR.z) > 0.1) goHome(a)
    // a scout that bumps into food
    if (!a.under && !a.carry && c.rain <= 0)
      for (const f of c.foods)
        if (f.left > 0 && f.drop >= 1 && Math.hypot(a.a - f.x, a.b - f.z) < (a.job === 'scout' ? 0.85 : 0.34)) {
          if (!f.found) {
            f.found = true
            c.found = f.id
          }
          f.left--
          a.goal = f
          a.carry = 'food'
          a.tint = f.kind
          a.wait = 0.4
          goHome(a)
          break
        }
    // walking home with something keeps the trail fresh
    if (!a.under && a.carry === 'food' && a.goal) a.goal.scent = Math.min(1, a.goal.scent + dt * 0.16)
  }
}
/** checks used by the simulation test: is every underground ant inside a tunnel or room? */
export const astray = (c: Colony) => c.ants.filter((a) => (a.under ? hollow(a.a, a.b) > 0.06 : Math.abs(a.a) > W || Math.abs(a.b) > D)).length
