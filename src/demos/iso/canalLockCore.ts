/*
 * The working parts of a canal lock, without any drawing.
 *
 * The canal runs along x: upstream is −x and RISE higher. Boats come out of a tunnel at either end, moor in the wide
 * pool, go through the chamber and leave through the other tunnel. One rule holds everything together: a gate only
 * opens when the water on both sides of it is level, and never while the other gate is open.
 */

export const RISE = 1.7
export const GATE_X = 2.6
export const MOOR_X = 6.25
export const END_X = 9.15

export type Side = 'up' | 'down'
export type Part = 'gateUp' | 'gateDown' | 'fill' | 'drain'
export type Phase = 'arrive' | 'moored' | 'entering' | 'inside' | 'leaving' | 'away'

export type Boat = {
  id: number
  name: string
  /** +1 travels downstream (towards +x), −1 upstream */
  dir: 1 | -1
  x: number
  z: number
  yaw: number
  v: number
  phase: Phase
  wait: number
}

export type Lock = {
  /** water level in the chamber: 0 (lower pool) … RISE (upper pool) */
  level: number
  /** how far each gate is open / opening */
  gate: Record<Side, number>
  gateTo: Record<Side, 0 | 1>
  valve: { fill: number; drain: number }
  valveTo: { fill: 0 | 1; drain: 0 | 1 }
  flow: number
  boats: Boat[]
  /** the lock keeper walks to whichever balance beam is needed next */
  keeper: { x: number; z: number; yaw: number; walk: number; at: Side | null }
  auto: boolean
  passed: number
}

export function createLock(): Lock {
  const boat = (id: number, name: string, dir: 1 | -1, x: number, phase: Phase, wait = 0): Boat => ({ id, name, dir, x, z: 0, yaw: 0, v: 0, phase, wait })
  return {
    level: 0,
    gate: { up: 0, down: 1 },
    gateTo: { up: 0, down: 1 },
    valve: { fill: 0, drain: 0 },
    valveTo: { fill: 0, drain: 0 },
    flow: 0,
    boats: [boat(0, '红篷船', -1, MOOR_X, 'moored'), boat(1, '货驳', 1, -END_X, 'arrive', 1.5), boat(2, '小黄鸭', -1, END_X, 'arrive', 7)],
    keeper: { x: GATE_X, z: -3.4, yaw: 0, walk: 0, at: 'down' },
    auto: true,
    passed: 0,
  }
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const levelOf = (s: Side) => (s === 'up' ? RISE : 0)
const farSide = (b: Boat): Side => (b.dir > 0 ? 'down' : 'up')
const nearSide = (b: Boat): Side => (b.dir > 0 ? 'up' : 'down')
const other = (s: Side): Side => (s === 'up' ? 'down' : 'up')
const gatePart = (s: Side): Part => (s === 'up' ? 'gateUp' : 'gateDown')

/** a boat keeps to the back of the wide pools while it waits, to the front when it leaves */
function lane(b: Boat, x: number) {
  const origin = x * b.dir < 0
  const k = smooth(4.2, 5.8, Math.abs(x))
  return origin ? -1.55 * k : 0.28 * k
}

/** where the water is under a boat at x */
export function waterAt(l: Lock, x: number) {
  return x < -GATE_X ? RISE : x > GATE_X ? 0 : l.level
}

/** is a boat on its way through this gate? From the moment it casts off until its stern is clear */
function gateBlocked(l: Lock, s: Side) {
  return l.boats.some((b) => (b.phase === 'entering' && nearSide(b) === s) || (b.phase === 'leaving' && farSide(b) === s && Math.abs(b.x) < GATE_X + 2.1))
}

/** the next thing a lock keeper would do, or null while there is nothing to do but wait */
export function advise(l: Lock): Part | null {
  const moving = (['up', 'down'] as Side[]).some((s) => l.gate[s] !== l.gateTo[s])
  if (moving || l.boats.some((b) => b.phase === 'entering')) return null
  if (l.boats.some((b) => b.phase === 'leaving' && Math.abs(b.x) < GATE_X + 2.2)) return null
  const inside = l.boats.find((b) => b.phase === 'inside')
  let want: Side | null = null
  if (inside) want = farSide(inside)
  else {
    const waiting = l.boats.filter((b) => b.phase === 'moored')
    const here: Side | null = l.level > RISE - 0.02 ? 'up' : l.level < 0.02 ? 'down' : null
    // somebody waiting on this level goes first: no water is wasted on an empty chamber
    const next = waiting.find((b) => nearSide(b) === here) ?? waiting[0]
    if (next) want = nearSide(next)
  }
  if (!want) return null
  if (l.gateTo[other(want)] === 1) return gatePart(other(want))
  const mine = want === 'up' ? 'fill' : 'drain'
  const theirs = want === 'up' ? 'drain' : 'fill'
  if (l.valveTo[theirs] === 1) return theirs
  if (Math.abs(l.level - levelOf(want)) > 0.004) return l.valveTo[mine] ? null : mine
  if (l.valveTo[mine]) return mine
  return l.gateTo[want] ? null : gatePart(want)
}

/** operates one part; returns the reason when the interlock refuses */
export function operate(l: Lock, p: Part): string | null {
  if (p === 'fill' || p === 'drain') {
    if (l.valveTo[p] === 0) {
      const leak: Side = p === 'fill' ? 'down' : 'up'
      if (l.gate[leak] > 0 || l.gateTo[leak] === 1) return p === 'fill' ? '下闸门还开着，注水会直接流走' : '上闸门还开着，泄水会放空上游'
      l.valveTo[p === 'fill' ? 'drain' : 'fill'] = 0
      l.valveTo[p] = 1
    } else l.valveTo[p] = 0
    return null
  }
  const s: Side = p === 'gateUp' ? 'up' : 'down'
  if (l.gateTo[s] === 1) {
    if (gateBlocked(l, s)) return '有船正在通过，不能关门'
    l.gateTo[s] = 0
    return null
  }
  if (l.gate[other(s)] > 0 || l.gateTo[other(s)] === 1) return '另一道闸门没关，两道门不能同时开'
  if (Math.abs(l.level - levelOf(s)) > 0.02) return '两侧水位没齐平，门被水压顶住了'
  l.valveTo.fill = l.valveTo.drain = 0
  l.gateTo[s] = 1
  return null
}

const GATE_TIME = 1.9

export function stepLock(l: Lock, dt: number) {
  /* the keeper: heads for the beam that is about to be pushed, then walks round with it */
  const plan = advise(l)
  const k = l.keeper
  const turning = (['up', 'down'] as Side[]).find((s) => l.gate[s] !== l.gateTo[s])
  const goal: Side | null = turning ?? (plan === 'gateUp' || plan === 'fill' ? 'up' : plan === 'gateDown' || plan === 'drain' ? 'down' : k.at)
  if (goal) {
    const [bx, bz] = beamTip(l, goal)
    const dx = bx - k.x
    const dz = bz - k.z
    const d = Math.hypot(dx, dz)
    const sp = Math.min(d, 3.1 * dt)
    if (d > 0.02) {
      k.x += (dx / d) * sp
      k.z += (dz / d) * sp
      k.walk += sp * 7
      const want = Math.atan2(dx, dz)
      let dy = want - k.yaw
      dy -= Math.PI * 2 * Math.round(dy / (Math.PI * 2))
      k.yaw += dy * Math.min(1, dt * 10)
    }
    k.at = d < 0.35 ? goal : null
  }
  if (l.auto && plan) {
    const needs: Side = plan === 'gateUp' || plan === 'fill' ? 'up' : 'down'
    if (k.at === needs) operate(l, plan)
  }

  for (const s of ['up', 'down'] as Side[]) {
    const d = l.gateTo[s] - l.gate[s]
    l.gate[s] += Math.sign(d) * Math.min(Math.abs(d), dt / GATE_TIME)
  }
  for (const v of ['fill', 'drain'] as const) {
    const d = l.valveTo[v] - l.valve[v]
    l.valve[v] += Math.sign(d) * Math.min(Math.abs(d), dt / 0.6)
  }
  // Torricelli: the flow goes with the square root of the head, so filling starts with a rush and ends gently
  const up = l.valve.fill * Math.sqrt(Math.max(0, RISE - l.level))
  const down = l.valve.drain * Math.sqrt(Math.max(0, l.level))
  l.flow = up - down
  l.level += l.flow * 0.56 * dt
  if (l.valveTo.fill && RISE - l.level < 0.006) l.level = RISE
  if (l.valveTo.drain && l.level < 0.006) l.level = 0
  l.level = Math.min(RISE, Math.max(0, l.level))

  for (const b of l.boats) stepBoat(l, b, dt)
}

/** end of a gate's balance beam, where the keeper pushes */
export function beamTip(l: Lock, s: Side): [number, number] {
  const a = (-Math.PI / 2) * ease(l.gate[s])
  const gx = s === 'up' ? -GATE_X : GATE_X
  const len = 1.75
  // the beam points away from the leaf; the keeper stands on its pushing side
  const side = l.gateTo[s] ? -0.32 : 0.32
  return [gx - Math.sin(a) * len + Math.cos(a) * side, -1.15 - Math.cos(a) * len - Math.sin(a) * side]
}
export const ease = (t: number) => t * t * (3 - 2 * t)

function stepBoat(l: Lock, b: Boat, dt: number) {
  const near = nearSide(b)
  const mates = l.boats.filter((q) => q !== b)
  let target = b.x
  if (b.phase === 'away') {
    b.wait -= dt
    if (b.wait <= 0) {
      // turned round somewhere behind the tunnel
      b.dir = b.dir > 0 ? -1 : 1
      b.x = b.dir > 0 ? -END_X : END_X
      b.phase = 'arrive'
      b.v = 0
      b.wait = 0
    }
  }
  if (b.phase === 'arrive') {
    b.wait -= dt
    const taken = mates.some((q) => q.dir === b.dir && (q.phase === 'moored' || (q.phase === 'entering' && Math.abs(q.x) > 4) || (q.phase === 'arrive' && q.wait <= 0 && Math.abs(q.x) < Math.abs(b.x))))
    if (b.wait <= 0 && !taken) target = -b.dir * MOOR_X
    if (Math.abs(b.x + b.dir * MOOR_X) < 0.01) b.phase = 'moored'
  }
  if (b.phase === 'moored') {
    const free = !mates.some((q) => q.phase === 'entering' || q.phase === 'inside' || (q.phase === 'leaving' && Math.abs(q.x) < MOOR_X - 0.2 && q.dir !== b.dir) || (q.phase === 'leaving' && q.dir === b.dir && Math.abs(q.x) < GATE_X + 1.5))
    if (l.gate[near] === 1 && l.gateTo[near] === 1 && free) b.phase = 'entering'
  }
  if (b.phase === 'entering') {
    target = 0
    if (Math.abs(b.x) < 0.01) b.phase = 'inside'
  }
  if (b.phase === 'inside') {
    const f = farSide(b)
    if (l.gate[f] === 1 && l.gateTo[f] === 1) {
      b.phase = 'leaving'
      l.passed++
    }
  }
  if (b.phase === 'leaving') {
    target = b.dir * END_X
    if (Math.abs(b.x - target) < 0.02) {
      b.phase = 'away'
      b.wait = 3 + ((b.id * 37 + l.passed * 11) % 5)
    }
  }
  const d = target - b.x
  const dist = Math.abs(d)
  const want = Math.min(b.phase === 'leaving' ? 1.9 : 1.6, Math.sqrt(2 * 0.75 * dist))
  b.v += Math.sign(want - b.v) * Math.min(Math.abs(want - b.v), (want > b.v ? 0.9 : 3) * dt)
  const step = Math.min(dist, Math.max(b.v, dist > 0.001 ? 0.05 : 0) * dt)
  b.x += Math.sign(d) * step
  b.z = lane(b, b.x)
  const e = 0.35
  b.yaw = -Math.atan2(lane(b, b.x + e) - lane(b, b.x - e), 2 * e)
}

/** what is going on, in words */
export function describe(l: Lock): { step: number; text: string } {
  const name = (p: Phase) => l.boats.find((b) => b.phase === p)?.name
  if (l.gate.up !== l.gateTo.up) return l.gateTo.up ? { step: 3, text: '水位齐平，打开上闸门' } : { step: 1, text: '关上闸门' }
  if (l.gate.down !== l.gateTo.down) return l.gateTo.down ? { step: 3, text: '水位齐平，打开下闸门' } : { step: 1, text: '关下闸门' }
  const entering = name('entering')
  if (entering) return { step: 0, text: `${entering}驶进闸室` }
  const leaving = l.boats.find((b) => b.phase === 'leaving' && Math.abs(b.x) < MOOR_X)
  if (leaving) return { step: 4, text: `${leaving.name}驶向${leaving.dir > 0 ? '下游' : '上游'}` }
  if (l.valve.fill > 0.02 && l.level < RISE) return { step: 2, text: '注水，水位上升' }
  if (l.valve.drain > 0.02 && l.level > 0) return { step: 2, text: '泄水，水位下降' }
  const inside = name('inside')
  if (inside) return { step: 1, text: `${inside}停在闸室里` }
  const moored = name('moored')
  return { step: 0, text: moored ? `${moored}在等闸` : '等下一条船' }
}
