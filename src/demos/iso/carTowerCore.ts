/*
 * The parking tower as a small state machine, free of three.js. One stacker crane serves 5 × 5 slots, an entrance pad and
 * an exit pad. Every move is a list of steps with a duration; cars are only ever attached to one thing at a time (a
 * road, a pad, the crane or a slot), so two cars can never share a place.
 */

export const COLS = 5
export const ROWS = 5
export const PITCH = 1.72
export const RISE = 1.3
export const BASE = 0.16
export const Z = { rack: -1.32, lane: 0.95, pad: 3.3, road: 5.75 }
export const colX = (c: number) => (c - (COLS - 1) / 2) * PITCH
export const rowY = (r: number) => BASE + r * RISE
export const IN_X = colX(0)
export const OUT_X = colX(COLS - 1)

export type Where = 'away' | 'arriving' | 'inPad' | 'crane' | 'slot' | 'outPad' | 'leaving'
export type Car = { id: number; kind: number; paint: number; at: Where; slot: number; s: number; x: number; y: number; z: number; yaw: number; wanted: boolean; since: number }
type Step = { t: number; d: number; run: (k: number) => void; end?: () => void }
export type Tower = {
  cars: Car[]
  slots: (number | null)[]
  crane: { x: number; y: number; fork: number; yaw: number; load: Car | null }
  steps: Step[]
  requests: Car[]
  auto: boolean
  arrive: number
  leave: number
  now: number
  text: string
  lastWait: number
  walker: number // 0..1 presence of the person waiting at the exit
}

export const FLEET = 24
const ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10)
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

export function createTower(): Tower {
  const t: Tower = { cars: [], slots: Array(COLS * ROWS).fill(null), crane: { x: 0, y: rowY(0), fork: 0, yaw: Math.PI, load: null }, steps: [], requests: [], auto: true, arrive: 0.6, leave: 5, now: 0, text: '待命', lastWait: 0, walker: 0 }
  // sixteen already parked, scattered but repeatable
  const order = Array.from({ length: COLS * ROWS }, (_, i) => i).sort((a, b) => ((a * 7919 + 13) % 101) - ((b * 7919 + 13) % 101))
  for (let i = 0; i < FLEET; i++) {
    const car: Car = { id: i, kind: i % 8 === 3 ? 3 : (i * 5 + (i >> 2)) % 3, paint: (i * 3 + (i >> 3)) % 6, at: 'away', slot: -1, s: 0, x: -EDGE, y: 0, z: Z.road, yaw: Math.PI / 2, wanted: false, since: 0 }
    if (i < 16) {
      car.at = 'slot'
      car.slot = order[i]
      t.slots[order[i]] = i
      seat(car)
    }
    t.cars.push(car)
  }
  return t
}
function seat(c: Car) {
  c.x = colX(c.slot % COLS)
  c.y = rowY(Math.floor(c.slot / COLS))
  c.z = Z.rack
  c.yaw = 0
}
export const parked = (t: Tower) => t.slots.filter((s) => s !== null).length

/** ask for a parked car; false if it is already on its way or not in the rack */
export function request(t: Tower, car: Car) {
  if (car.at !== 'slot' || car.wanted) return false
  car.wanted = true
  car.since = t.now
  t.requests.push(car)
  return true
}
/** send the next car to the entrance; false when the drive is taken or the tower is (nearly) full */
export function arrive(t: Tower) {
  if (t.cars.some((c) => c.at === 'arriving' || c.at === 'inPad') || parked(t) >= COLS * ROWS - 1) return false
  const away = t.cars.filter((c) => c.at === 'away')
  if (!away.length) return false
  const c = away[Math.floor(t.now * 7.3) % away.length]
  c.at = 'arriving'
  c.s = 0
  drive(c, false)
  return true
}

const ARC = Math.PI // quarter circle of radius 2
/** cars come and go at the edge of the plot */
export const EDGE = 8.6
const L1 = EDGE + IN_X - 2
const L2 = Z.road - 2 - Z.pad
/** road → pad; s in world units */
function drive(c: Car, out: boolean) {
  const total = out ? L2 + ARC + EDGE - OUT_X - 2 : L1 + ARC + L2
  const s = out ? c.s : total - c.s // measured from the pad
  const dir = out ? 1 : -1
  const px = out ? OUT_X : IN_X
  c.y = 0.06
  if (s < L2) {
    c.x = px
    c.z = Z.pad + s
    c.yaw = out ? 0 : Math.PI
  } else if (s < L2 + ARC) {
    const a = (s - L2) / 2
    c.x = px + dir * (2 - 2 * Math.cos(a))
    c.z = Z.pad + L2 + 2 * Math.sin(a)
    c.yaw = out ? a : Math.PI - a
  } else {
    c.x = px + dir * (2 + s - L2 - ARC)
    c.z = Z.road
    c.yaw = Math.PI / 2
  }
  return total
}

const step = (t: Tower, d: number, run: (k: number) => void, end?: () => void) => t.steps.push({ t: 0, d, run, end })

function go(t: Tower, x: number, y: number, from: { x: number; y: number }, turn = false) {
  const d = Math.max(0.35 + Math.abs(x - from.x) / 3.2, 0.35 + Math.abs(y - from.y) / 2.2, turn ? 1.5 : 0)
  const K = t.crane
  let yaw = 0
  step(t, d, (k) => {
    if (k === 0) yaw = K.yaw
    const e = ease(k)
    K.x = lerp(from.x, x, e)
    K.y = lerp(from.y, y, e)
    if (turn) K.yaw = lerp(yaw, yaw + Math.PI, ease(Math.min(1, k * 1.1)))
  })
}
const PAUSE = 0.15
/** reach towards the rack (−1) or the pads (+1) and come back with or without the car */
function fork(t: Tower, side: 1 | -1, car: Car, take: boolean, done: () => void) {
  const K = t.crane
  const far = side < 0 ? Z.rack - Z.lane : Z.pad - Z.lane
  step(t, 0.75, (k) => {
    K.fork = far * ease(k)
  }, () => {
    if (take) {
      car.at = 'crane'
      K.load = car
      K.yaw = side < 0 ? 0 : Math.PI
    } else K.load = null
    done()
  })
  step(t, 0.7, (k) => {
    K.fork = far * (1 - ease(k))
  })
  step(t, PAUSE, () => {})
}

function plan(t: Tower) {
  const K = t.crane
  const outFree = !t.cars.some((c) => c.at === 'outPad' || (c.at === 'leaving' && c.s < 5))
  const want = t.requests[0]
  const waiting = t.cars.find((c) => c.at === 'inPad')
  if (want && outFree) {
    t.requests.shift()
    const x = colX(want.slot % COLS)
    const y = rowY(Math.floor(want.slot / COLS))
    const slot = want.slot
    t.text = `去 ${slotName(slot)} 取车`
    go(t, x, y, { x: K.x, y: K.y })
    fork(t, -1, want, true, () => {
      t.slots[slot] = null
      want.slot = -1
      t.text = '送往出口'
    })
    go(t, OUT_X, rowY(0), { x, y })
    fork(t, 1, want, false, () => {
      want.at = 'outPad'
      want.x = OUT_X
      want.z = Z.pad
      want.yaw = 0
      want.s = -1.1
      want.wanted = false
      t.lastWait = t.now - want.since
    })
    return
  }
  if (waiting) {
    // nearest free slot to the entrance, measured in crane time
    let best = -1
    let cost = 1e9
    t.slots.forEach((s, i) => {
      if (s !== null) return
      const c = Math.max(Math.abs(colX(i % COLS) - IN_X) / 3.2, (Math.floor(i / COLS) * RISE) / 2.2)
      if (c < cost) {
        cost = c
        best = i
      }
    })
    if (best < 0) return
    t.slots[best] = waiting.id
    const x = colX(best % COLS)
    const y = rowY(Math.floor(best / COLS))
    t.text = '到门口接车'
    go(t, IN_X, rowY(0), { x: K.x, y: K.y })
    fork(t, 1, waiting, true, () => {
      t.text = `掉个头，存到 ${slotName(best)}`
    })
    go(t, x, y, { x: IN_X, y: rowY(0) }, true)
    fork(t, -1, waiting, false, () => {
      waiting.at = 'slot'
      waiting.slot = best
      seat(waiting)
    })
    return
  }
  t.text = want ? '等出口腾空' : '待命'
}
export const slotName = (i: number) => `${Math.floor(i / COLS) + 1} 层 ${i % COLS + 1} 号`

export function stepTower(t: Tower, dt: number) {
  t.now += dt
  if (!t.steps.length) plan(t)
  const s = t.steps[0]
  if (s) {
    if (s.t === 0) s.run(0)
    s.t += dt
    s.run(Math.min(1, s.t / s.d))
    if (s.t >= s.d) {
      s.end?.()
      t.steps.shift()
    }
  }
  const K = t.crane
  if (K.load) {
    K.load.x = K.x
    K.load.y = K.y
    K.load.z = Z.lane + K.fork
    K.load.yaw = K.yaw
  }
  for (const c of t.cars) {
    if (c.at === 'arriving') {
      const total = drive(c, false)
      const left = total - c.s
      c.s += Math.min(left, dt * Math.min(4.6, 0.5 + left * 1.5))
      drive(c, false)
      if (total - c.s < 0.01) c.at = 'inPad'
    } else if (c.at === 'outPad') {
      c.s += dt
      if (c.s >= 0) {
        c.at = 'leaving'
        c.s = 0
      }
    } else if (c.at === 'leaving') {
      c.s += dt * Math.min(5, 0.6 + c.s * 1.4)
      if (c.s >= drive(c, true)) c.at = 'away'
    }
  }
  if (t.auto) {
    t.arrive -= dt
    if (t.arrive < 0) {
      t.arrive = arrive(t) ? 7 + ((t.now * 3.7) % 4) : 1
    }
    t.leave -= dt
    if (t.leave < 0) {
      const inRack = t.cars.filter((c) => c.at === 'slot' && !c.wanted)
      if (!t.requests.length && inRack.length > 12) request(t, inRack[Math.floor(t.now * 11.3) % inRack.length])
      t.leave = 8 + ((t.now * 2.3) % 4)
    }
  }
  const someone = t.cars.some((c) => c.wanted || c.at === 'outPad')
  t.walker += ((someone ? 1 : 0) - t.walker) * Math.min(1, dt * 5)
}
