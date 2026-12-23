import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/*
 * The sculptures of the 3D zoetrope. Every ring holds the same figure SLOTS times, each copy one frame further into a
 * loop; turned by one slot per flash, a fixed place on the ring shows the frames one after another.
 *
 * The bloom on top follows John Edmark's idea: bud k sits at k × 140° (close to the golden angle, but a whole number
 * of slots). One slot of rotation carries bud k onto the place of bud k + 13, so under the strobe buds seem to pour
 * outwards along the spiral arms.
 */

export const SLOTS = 18
export const STEP = (Math.PI * 2) / SLOTS

export const COLORS = { white: '#fff6e9', navy: '#1d2b53', yellow: '#ffc53d', teal: '#2fa7a0', pink: '#ff9d8a', wood: '#f3dfc4' }

type Part = { geo: THREE.BufferGeometry; color: string; mats: THREE.Matrix4[] }

const m4 = () => new THREE.Matrix4()
const T = (x: number, y: number, z: number) => m4().makeTranslation(x, y, z)
const RX = (a: number) => m4().makeRotationX(a)
const RY = (a: number) => m4().makeRotationY(a)
const RZ = (a: number) => m4().makeRotationZ(a)
const S = (x: number, y = x, z = x) => m4().makeScale(x, y, z)
const mul = (...a: THREE.Matrix4[]) => a.reduce((p, q) => p.multiply(q), m4())
const TAU = Math.PI * 2

/** place on a ring: local +x is the direction of travel, +z points outwards */
const seat = (i: number, r: number, y: number) => mul(RY(i * STEP), T(0, y, r))

/** a limb segment hanging down from its joint */
const limb = (len: number, r0: number, r1: number) => {
  const g = new THREE.CylinderGeometry(r0, r1, len, 10).translate(0, -len / 2, 0)
  const a = new THREE.SphereGeometry(r0, 10, 8)
  const b = new THREE.SphereGeometry(r1, 10, 8).translate(0, -len, 0)
  return mergeGeometries([g, a, b])!
}

/* ------------------------------------------------------------------ runners */

/** hip and knee angles over one stride, u in 0..1 (forward = +) */
function leg(u: number) {
  const a = u * TAU
  const hip = 0.12 + 0.82 * Math.sin(a)
  // the knee folds while the leg swings forward
  const knee = 0.25 + 1.15 * Math.pow(Math.max(0, Math.cos(a - 0.35)), 1.3)
  return { hip, knee }
}

function runners(r: number, y: number, k: number): Part[] {
  const thigh: THREE.Matrix4[] = []
  const shin: THREE.Matrix4[] = []
  const shoe: THREE.Matrix4[] = []
  const upper: THREE.Matrix4[] = []
  const fore: THREE.Matrix4[] = []
  const torso: THREE.Matrix4[] = []
  const head: THREE.Matrix4[] = []
  const cap: THREE.Matrix4[] = []
  for (let i = 0; i < SLOTS; i++) {
    const u = i / SLOTS
    const bob = 0.045 * Math.cos(u * TAU * 2 + 0.4)
    const base = mul(seat(i, r, y), S(k), T(0, 0.83 + bob, 0))
    const lean = mul(base, RZ(-0.2))
    torso.push(mul(lean, T(0, 0.26, 0), RY(Math.sin(u * TAU) * 0.22)))
    head.push(mul(lean, T(0.05, 0.71, 0)))
    cap.push(mul(lean, T(0.05, 0.75, 0), RZ(0.12)))
    for (const s of [0, 1]) {
      const L = leg((u + s * 0.5) % 1)
      const side = s ? 0.095 : -0.095
      const hip = mul(base, T(0, 0, side), RZ(L.hip))
      thigh.push(hip.clone())
      const kn = mul(hip, T(0, -0.38, 0), RZ(-L.knee))
      shin.push(kn.clone())
      shoe.push(mul(kn, T(0.055, -0.4, 0)))
      // arms swing against the legs, elbows bent
      const sw = -0.75 * Math.sin((u + s * 0.5) * TAU)
      const sh = mul(lean, T(0, 0.48, side * 1.95), RZ(sw))
      upper.push(sh.clone())
      fore.push(mul(sh, T(0, -0.26, 0), RZ(1.35 + 0.25 * sw)))
    }
  }
  const body = mergeGeometries([new THREE.CapsuleGeometry(0.145, 0.3, 6, 16).scale(1, 1, 1.12), new THREE.CylinderGeometry(0.055, 0.07, 0.14, 10).translate(0, 0.32, 0)])!
  return [
    { geo: limb(0.38, 0.095, 0.07), color: COLORS.navy, mats: thigh },
    { geo: limb(0.38, 0.066, 0.05), color: COLORS.white, mats: shin },
    { geo: new THREE.SphereGeometry(1, 14, 10).scale(0.125, 0.06, 0.065), color: COLORS.yellow, mats: shoe },
    { geo: limb(0.26, 0.055, 0.048), color: COLORS.yellow, mats: upper },
    { geo: limb(0.25, 0.046, 0.04), color: COLORS.white, mats: fore },
    { geo: body, color: COLORS.yellow, mats: torso },
    { geo: new THREE.SphereGeometry(0.135, 20, 16), color: COLORS.white, mats: head },
    { geo: mergeGeometries([new THREE.SphereGeometry(0.143, 20, 10, 0, TAU, 0, Math.PI / 2), new THREE.CylinderGeometry(0.1, 0.1, 0.022, 18).translate(0.11, 0.01, 0)])!, color: COLORS.navy, mats: cap },
  ]
}

/* ------------------------------------------------------------------ whales over waves */

function whaleGeo() {
  // body of revolution along +x, belly added as a second colour
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= 26; i++) {
    const t = i / 26
    pts.push(new THREE.Vector2(0.235 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8) + 0.012, -0.62 + t * 1.2))
  }
  const body = new THREE.LatheGeometry(pts, 26).rotateZ(-Math.PI / 2)
  const flat = (g: THREE.BufferGeometry) => g
  const fluke = (s: number) => flat(new THREE.SphereGeometry(1, 14, 10).scale(0.15, 0.022, 0.085).rotateY(s * 0.75).translate(-0.7, 0.02, s * 0.1))
  const fin = (s: number) => flat(new THREE.SphereGeometry(1, 14, 10).scale(0.15, 0.024, 0.062).rotateY(s * 0.9).rotateX(s * 0.5).translate(0.12, -0.1, s * 0.24))
  const dorsal = new THREE.SphereGeometry(1, 12, 8).scale(0.09, 0.07, 0.02).rotateZ(-0.5).translate(-0.18, 0.21, 0)
  return { back: mergeGeometries([body, fluke(1), fluke(-1), fin(1), fin(-1), dorsal])!, belly: new THREE.SphereGeometry(1, 24, 14).scale(0.44, 0.155, 0.185).translate(0.13, -0.075, 0), eye: mergeGeometries([1, -1].map((s) => new THREE.SphereGeometry(0.021, 10, 8).translate(0.37, 0.015, s * 0.166)))! }
}

const JUMP = 0.62 // share of the loop spent above water

function whales(r: number, y: number, k: number): Part[] {
  const G = whaleGeo()
  const at: THREE.Matrix4[] = []
  const drops: THREE.Matrix4[] = []
  const rings: THREE.Matrix4[] = []
  for (let i = 0; i < SLOTS; i++) {
    const u = ((i * 2) % SLOTS) / SLOTS // two leaps round the ring
    const v = u / JUMP
    if (v <= 1) {
      const h = 4 * v * (1 - v)
      const pitch = Math.atan2(1 - 2 * v, 0.52)
      at.push(mul(seat(i, r, y), S(k), T((v - 0.5) * 0.35, -0.28 + h * 1.12, 0), RZ(pitch)))
    } else at.push(mul(seat(i, r, y - 2), S(0.0001)))
    // splash: a crown where it dives back in, dying away
    const w = ((u - JUMP * 0.86 + 1) % 1) / 0.5
    for (let d = 0; d < 9; d++) {
      const a = (d / 9) * TAU
      const t = Math.min(1, w)
      const hh = 1.5 * t * (1 - t)
      const s = w < 1 ? 0.055 * (1 - t * 0.55) : 0.0001
      const spread = 0.1 + t * 0.34
      drops.push(mul(seat(i, r, y), T((0.26 + Math.cos(a) * spread) * k, (0.03 + hh * (0.55 + 0.25 * (d % 3))) * k, Math.sin(a) * spread * 0.8 * k), S(s, s * 1.35, s)))
    }
    rings.push(mul(seat(i, r, y + 0.02), T(0.26 * k, 0, 0), w < 1 ? S(0.4 + w * 1.1, 1, 0.4 + w * 0.8) : S(0.0001)))
  }
  return [
    { geo: G.back, color: COLORS.navy, mats: at },
    { geo: G.belly, color: COLORS.white, mats: at },
    { geo: G.eye, color: COLORS.white, mats: at },
    { geo: new THREE.SphereGeometry(1, 8, 6), color: COLORS.white, mats: drops },
    { geo: new THREE.TorusGeometry(0.26, 0.018, 8, 36).rotateX(Math.PI / 2), color: COLORS.white, mats: rings },
  ]
}

/** the sea the whales jump from: a ring whose swell also advances one frame per slot */
export function seaGeometry(r0: number, r1: number, y: number) {
  const N = 324
  const M = 9
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU
    for (let j = 0; j <= M; j++) {
      const v = j / M
      const r = r0 + (r1 - r0) * v
      // SLOTS + 2 crests: every flash moves the swell on by a ninth of a wave
      const h = 0.04 * Math.sin(a * (SLOTS + 2) + v * 5) + 0.02 * Math.sin(a * (2 * SLOTS + 2) + 2 - v * 3)
      const edge = Math.min(1, Math.min(v, 1 - v) * 8)
      pos.push(Math.sin(a) * r, y + 0.03 + (h + 0.03) * edge, Math.cos(a) * r)
      if (i < N && j < M) {
        const p = i * (M + 1) + j
        idx.push(p, p + 1, p + M + 1, p + 1, p + M + 2, p + M + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/* ------------------------------------------------------------------ bouncing balls */

function balls(r: number, y: number, k: number): Part[] {
  const ball: THREE.Matrix4[] = []
  const pad: THREE.Matrix4[] = []
  for (let i = 0; i < SLOTS; i++) {
    const u = ((i * 3) % SLOTS) / SLOTS // six frames a bounce, three bounces round
    const h = 4 * u * (1 - u)
    const sq = u === 0 ? 0.62 : 1 + 0.16 * Math.abs(1 - 2 * u)
    const w = 1 / Math.sqrt(sq)
    ball.push(mul(seat(i, r, y), S(k), T(0, 0.17 * sq + h * 0.62, 0), S(w, sq, w)))
    pad.push(mul(seat(i, r, y), T(0, 0.012, 0), S(k * (0.75 + 0.5 * (1 - h)), 1, k * (0.75 + 0.5 * (1 - h)))))
  }
  return [
    { geo: new THREE.SphereGeometry(0.17, 26, 20), color: COLORS.pink, mats: ball },
    { geo: new THREE.CylinderGeometry(0.17, 0.17, 0.024, 28), color: COLORS.white, mats: pad },
  ]
}

/* ------------------------------------------------------------------ the bloom */

function bloom(y: number): Part[] {
  const N = 150
  const petals: [THREE.Matrix4[], THREE.Matrix4[]] = [[], []]
  for (let k = 6; k < N; k++) {
    const u = k / N
    const a = k * STEP * 7
    // buds ride a dome from the crown down to its foot and open as they go
    const phi = 0.1 + Math.pow(u, 0.62) * 1.42
    const R = 0.74
    const s = 0.05 + 0.155 * Math.pow(u, 0.8) * (1 - 0.45 * Math.pow(Math.max(0, u - 0.8) / 0.2, 2))
    const open = 0.15 + 0.75 * Math.pow(u, 1.4)
    const p = mul(RY(a), T(0, y, 0), RX(phi), T(0, R, 0), RX(-open), S(s, s * (1.9 - u * 0.5), s * 0.5), T(0, 0.75, 0))
    petals[k % 13 < 5 ? 1 : 0].push(p)
  }
  const petal = new THREE.SphereGeometry(1, 12, 9)
  // pointed tip, cupped
  const pos = petal.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const v = pos.getY(i)
    const t = Math.max(0, v)
    pos.setX(i, pos.getX(i) * (1 - 0.55 * t * t))
    pos.setZ(i, pos.getZ(i) * (1 - 0.3 * t) + 0.35 * t * t)
  }
  petal.computeVertexNormals()
  return [
    { geo: petal, color: COLORS.white, mats: petals[0] },
    { geo: petal, color: COLORS.yellow, mats: petals[1] },
  ]
}

export const TIERS = { whales: { r: 3.02, y: 0.34 }, runners: { r: 1.98, y: 0.98 }, balls: { r: 1.18, y: 1.86 }, bloom: 2.12 }

/** every figure as instanced meshes, sharing one material */
export function buildFigures(material: THREE.Material) {
  const group = new THREE.Group()
  const parts = [...whales(TIERS.whales.r, TIERS.whales.y, 1.0), ...runners(TIERS.runners.r, TIERS.runners.y, 0.8), ...balls(TIERS.balls.r, TIERS.balls.y, 0.92), ...bloom(TIERS.bloom)]
  const c = new THREE.Color()
  for (const p of parts) {
    const mesh = new THREE.InstancedMesh(p.geo, material, p.mats.length)
    c.set(p.color)
    p.mats.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c)
    })
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return group
}
