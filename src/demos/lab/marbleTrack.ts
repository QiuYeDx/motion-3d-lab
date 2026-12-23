import * as THREE from 'three'

/*
 * The track of the marble run, and what a ball does on it.
 *
 * Track: four stretches of smooth curve — main (lift, ramp, spiral), loop, chimes, and the return they share. Each is
 * resampled to even steps. The rails are banked by physics, not by hand: at every sample "up" is the direction the
 * track has to push the ball, gravity plus the centripetal pull at the speed a ball really has there. That tips the
 * rails into bends and carries them upside down through the loop.
 *
 * Balls: one dimension along the curve — slope, rolling drag, and never passing the ball in front.
 */

export const BALL = 0.115
const STEP = 0.02
const G = 5.2
const DRAG = 0.17
const VMIN = 0.42
export const LIFT_X = -2.95
export const LIFT_TOP = 4.55
const LIFT_LOW = 0.36
const LIFT_V = 0.85

export type LegId = 'main' | 'loop' | 'bells' | 'tail'
export type Leg = {
  id: LegId
  n: number
  len: number
  p: Float32Array
  t: Float32Array
  u: Float32Array
  /** design speed at each sample */
  v: Float32Array
  /** length of the powered lift at the start (main only) */
  lift: number
}

const LOOP = { x: -0.85, y: 0.72, r: 0.5 }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

function build(id: LegId, pts: THREE.Vector3[], v0: number, lift = 0): Leg {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
  curve.arcLengthDivisions = 1600
  const len = curve.getLength()
  const n = Math.round(len / STEP) + 1
  const p = new Float32Array(n * 3)
  const t = new Float32Array(n * 3)
  const u = new Float32Array(n * 3)
  const v = new Float32Array(n)
  const P = curve.getSpacedPoints(n - 1)
  const T = P.map((_, i) => P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize())
  let speed = v0
  for (let i = 0; i < n; i++) {
    const s = i * STEP
    if (s < lift) speed = LIFT_V
    else {
      const a = -G * T[i].y - DRAG * speed
      speed = Math.max(VMIN, Math.sqrt(Math.max(VMIN * VMIN, speed * speed + 2 * a * STEP)))
    }
    v[i] = speed
  }
  // push direction, then smoothed along the track so the rails twist gently
  const N = P.map((_, i) => {
    const w = 6
    const k = T[Math.min(n - 1, i + w)].clone().sub(T[Math.max(0, i - w)]).divideScalar(w * 2 * STEP)
    k.multiplyScalar(v[i] * v[i])
    // only the loop may turn the rails over; on a crest a ball would lift off, not hang underneath
    const inLoop = id === 'loop' && Math.abs(Math.hypot(P[i].x - LOOP.x, P[i].y - LOOP.y - LOOP.r) - LOOP.r) < 0.05
    if (!inLoop) k.y = Math.max(k.y, -0.35 * G)
    const f = k.add(V(0, G, 0))
    return f.addScaledVector(T[i], -f.dot(T[i])).normalize()
  })
  const R = 12
  for (let i = 0; i < n; i++) {
    const a = V(0, 0, 0)
    for (let k = -R; k <= R; k++) a.add(N[Math.min(n - 1, Math.max(0, i + k))])
    a.addScaledVector(T[i], -a.dot(T[i])).normalize()
    P[i].toArray(p, i * 3)
    T[i].toArray(t, i * 3)
    a.toArray(u, i * 3)
  }
  return { id, n, len: (n - 1) * STEP, p, t, u, v, lift }
}

function mainPoints() {
  const out = [V(LIFT_X, LIFT_LOW, 0), V(LIFT_X, 1.4, 0), V(LIFT_X, 2.6, 0), V(LIFT_X, 3.8, 0), V(LIFT_X, 4.32, 0), V(LIFT_X + 0.12, LIFT_TOP, -0.03), V(-2.45, 4.6, -0.14), V(-1.6, 4.5, -0.55), V(-0.6, 4.38, -0.92), V(0.5, 4.27, -1)]
  const turns = 2.5
  const N = 34
  for (let i = 0; i <= N; i++) {
    const k = i / N
    const a = -Math.PI / 2 + k * turns * Math.PI * 2
    out.push(V(1.6 + Math.cos(a), 4.2 - k * 1.28, Math.sin(a)))
  }
  out.push(V(1.3, 2.89, 1.0))
  return out
}
function loopPoints() {
  const out = [V(1.3, 2.89, 1.0), V(1.08, 2.83, 0.99), V(0.78, 2.6, 0.92), V(0.48, 2.17, 0.82), V(0.2, 1.68, 0.72), V(-0.08, 1.22, 0.63), V(-0.38, 0.87, 0.56), V(-0.68, LOOP.y + 0.012, 0.54)]
  const N = 22
  for (let i = 1; i < N; i++) {
    const a = -Math.PI / 2 - (i / N) * Math.PI * 2
    out.push(V(LOOP.x + Math.cos(a) * LOOP.r, LOOP.y + LOOP.r + Math.sin(a) * LOOP.r, 0.54 + (i / N) * 0.34))
  }
  out.push(V(-1.0, LOOP.y + 0.01, 0.88), V(-1.45, 0.7, 0.92), V(-2.1, 0.64, 1.0), V(-2.7, 0.57, 0.95), V(-3.05, 0.51, 0.7))
  return out
}
const bellPoints = () => [
  V(1.3, 2.89, 1.0),
  V(0.95, 2.84, 1.06),
  V(0.4, 2.74, 1.42),
  V(-0.3, 2.64, 1.78),
  V(-1.2, 2.54, 1.92),
  V(-2.0, 2.44, 2.0),
  V(-2.42, 2.36, 2.3),
  V(-2.1, 2.28, 2.64),
  V(-1.4, 2.18, 2.72),
  V(0, 1.96, 2.74),
  V(1.4, 1.74, 2.72),
  V(2.1, 1.62, 2.6),
  V(2.42, 1.52, 2.22),
  V(2.05, 1.42, 1.86),
  V(1.2, 1.28, 1.78),
  V(0, 1.06, 1.78),
  V(-1.2, 0.84, 1.74),
  V(-2.2, 0.66, 1.6),
  V(-2.85, 0.57, 1.18),
  V(-3.05, 0.51, 0.7),
]
const tailPoints = () => [V(-3.05, 0.51, 0.7), V(-3.09, 0.46, 0.4), V(-3.02, 0.4, 0.14), V(LIFT_X, LIFT_LOW, 0)]

export const BELLS = 8

export type Track = { legs: Record<LegId, Leg>; bellAt: number[] }

export function createTrack(): Track {
  const mainP = mainPoints()
  const main = build('main', mainP, LIFT_V, 0)
  // where the lift lets go: the first sample past the top
  let k = 0
  while (main.p[k * 3 + 1] < LIFT_TOP - 0.03) k++
  const legs = {} as Track['legs']
  legs.main = build('main', mainP, LIFT_V, k * STEP)
  const vEnd = legs.main.v[legs.main.n - 1]
  legs.loop = build('loop', loopPoints(), vEnd)
  legs.bells = build('bells', bellPoints(), vEnd)
  legs.tail = build('tail', tailPoints(), 1)
  // the bells hang along the long front run
  const b = legs.bells
  const bellAt = Array.from({ length: BELLS }, (_, i) => {
    const x = -1.5 + (i * 2.9) / (BELLS - 1)
    let best = 0
    let d = 9
    for (let j = 0; j < b.n; j++) {
      if (b.p[j * 3 + 2] < 2.6) continue
      const e = Math.abs(b.p[j * 3] - x)
      if (e < d) {
        d = e
        best = j
      }
    }
    return best * STEP
  })
  return { legs, bellAt }
}

/** interpolated position / tangent / up at distance s */
export function sample(l: Leg, s: number, p: THREE.Vector3, t?: THREE.Vector3, u?: THREE.Vector3) {
  const x = Math.min(l.n - 1.0001, Math.max(0, s / STEP))
  const i = Math.floor(x)
  const f = x - i
  const get = (a: Float32Array, o: THREE.Vector3) => o.set(a[i * 3] + (a[i * 3 + 3] - a[i * 3]) * f, a[i * 3 + 1] + (a[i * 3 + 4] - a[i * 3 + 1]) * f, a[i * 3 + 2] + (a[i * 3 + 5] - a[i * 3 + 2]) * f)
  get(l.p, p)
  if (t) get(l.t, t).normalize()
  if (u) get(l.u, u).normalize()
}

/* ------------------------------------------------------------------ balls */

export type Ball = { leg: LegId; s: number; v: number; color: number; /** distance rolled, for turning the ball */ roll: number }
export type Gate = 'loop' | 'bells' | 'both'

const NEXT: Record<LegId, LegId | null> = { main: null, loop: 'tail', bells: 'tail', tail: 'main' }

export function stepBalls(tr: Track, balls: Ball[], gate: { mode: Gate; to: 'loop' | 'bells' }, dt: number, onBell: (i: number, v: number) => void, onSplit: (leg: 'loop' | 'bells') => void) {
  const D = BALL * 2.04
  for (const b of balls) {
    const l = tr.legs[b.leg]
    if (b.leg === 'main' && b.s < l.lift) {
      b.v += (LIFT_V - b.v) * Math.min(1, dt * 8)
    } else {
      const i = Math.min(l.n - 1, Math.max(0, Math.round(b.s / STEP)))
      b.v += (-G * l.t[i * 3 + 1] - DRAG * b.v) * dt
      if (b.v < VMIN) b.v = VMIN
    }
    // the ball ahead, on this leg or just past its end
    let gap = 1e9
    let ahead: Ball | null = null
    for (const q of balls) {
      if (q === b) continue
      let g = 1e9
      if (q.leg === b.leg && q.s > b.s) g = q.s - b.s
      else if (q.leg === NEXT[b.leg] && b.leg !== 'main') g = l.len - b.s + q.s
      else if (b.leg === 'main' && q.leg === gate.to) g = l.len - b.s + q.s
      // two legs run together into the return: whoever is nearer goes first
      else if ((b.leg === 'loop' && q.leg === 'bells') || (b.leg === 'bells' && q.leg === 'loop')) {
        const rb = l.len - b.s
        const rq = tr.legs[q.leg].len - q.s
        if (rb < 0.8 && rq < 0.8 && (rq < rb || (rq === rb && q.leg === 'loop'))) g = rb - rq
      }
      if (g < gap) {
        gap = g
        ahead = q
      }
    }
    // balls take their places in the lift with some room between them
    const need = b.leg === 'tail' || (b.leg === 'main' && b.s < l.lift) ? 0.52 : D
    let ds = b.v * dt
    if (ahead && gap - ds < need) {
      if (gap < D + 0.02 && b.v > ahead.v) {
        // a click: the ball behind hands its speed on
        const dv = b.v - ahead.v
        if (ahead.leg !== 'main' || ahead.s > tr.legs.main.lift) ahead.v += dv * 0.7
        b.v -= dv * 0.85
      } else if (need > D) b.v = Math.min(b.v, Math.max(0, (gap - need) * 3))
      ds = Math.max(0, Math.min(ds, gap - need))
    }
    const s0 = b.s
    b.s += ds
    b.roll += ds
    if (b.leg === 'bells') tr.bellAt.forEach((a, i) => s0 < a && b.s >= a && onBell(i, b.v))
    if (b.s >= l.len) {
      const over = b.s - l.len
      if (b.leg === 'main') {
        const to = gate.to
        b.leg = to
        onSplit(to)
        if (gate.mode === 'both') gate.to = to === 'loop' ? 'bells' : 'loop'
      } else b.leg = NEXT[b.leg]!
      b.s = over
    }
  }
}

/* ------------------------------------------------------------------ rail geometry */

/** a round bar swept beside the track: `side` along the binormal, `down` against the up vector */
export function railGeometry(l: Leg, from: number, to: number, side: number, down: number, r: number, every = 2) {
  const i0 = Math.round(from / STEP)
  const i1 = Math.min(l.n - 1, Math.round(to / STEP))
  const SEG = 8
  const pos: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  const p = V(0, 0, 0)
  const t = V(0, 0, 0)
  const u = V(0, 0, 0)
  const b = V(0, 0, 0)
  const c = V(0, 0, 0)
  let k = 0
  for (let i = i0; ; i = Math.min(i1, i + every), k++) {
    p.fromArray(l.p, i * 3)
    t.fromArray(l.t, i * 3)
    u.fromArray(l.u, i * 3)
    b.crossVectors(t, u)
    p.addScaledVector(b, side).addScaledVector(u, -down)
    for (let j = 0; j < SEG; j++) {
      const a = (j / SEG) * Math.PI * 2
      c.copy(b).multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a))
      nor.push(c.x, c.y, c.z)
      pos.push(p.x + c.x * r, p.y + c.y * r, p.z + c.z * r)
      if (i < i1) {
        const a0 = k * SEG + j
        const a1 = k * SEG + ((j + 1) % SEG)
        idx.push(a0, a1, a0 + SEG, a1, a1 + SEG, a0 + SEG)
      }
    }
    if (i >= i1) break
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}
