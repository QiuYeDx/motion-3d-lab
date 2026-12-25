import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** the toy town behind (and a little in front of) the glass: z = 0 is the wall, −D the back of the cabinet */
export const W = 7.4
export const H = 5.2
export const D = 5
export const FLOOR = -H / 2
export const TRACK = { z: -0.95, rx: 2.95, rz: 2.75 } // the near part of the loop runs outside the window

export const rnd = (seed: number) => {
  let a = seed * 9301 + 49297
  return () => ((a = (a * 9301 + 49297) % 233280) / 233280)
}

type T = { p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] | number }
/** collects plainly coloured primitives into one vertex-coloured geometry */
export class Kit {
  parts: THREE.BufferGeometry[] = []
  base = new THREE.Matrix4()
  at(x: number, y: number, z: number, ry = 0, s = 1) {
    this.base.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))
    return this
  }
  add(g: THREE.BufferGeometry, color: string, t: T = {}) {
    let q = g.index ? g.toNonIndexed() : g.clone()
    const s = t.s ?? 1
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(t.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(t.r ?? [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)))
    q.applyMatrix4(this.base)
    const c = new THREE.Color(color)
    const n = q.attributes.position.count
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
    q.setAttribute('color', new THREE.BufferAttribute(a, 3))
    q.deleteAttribute('uv')
    this.parts.push(q)
    return this
  }
  box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, r?: [number, number, number]) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, { p: [x, y, z], r })
  }
  cyl(r0: number, r1: number, h: number, color: string, x = 0, y = 0, z = 0, r?: [number, number, number], n = 20) {
    return this.add(new THREE.CylinderGeometry(r0, r1, h, n), color, { p: [x, y, z], r })
  }
  ball(r: number, color: string, x = 0, y = 0, z = 0, s: [number, number, number] = [1, 1, 1]) {
    return this.add(new THREE.SphereGeometry(r, 20, 14), color, { p: [x, y, z], s })
  }
  done() {
    return mergeGeometries(this.parts)
  }
}

const prism = (w: number, h: number, d: number) => {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)])
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2)
}

export function trackPoint(a: number, out: THREE.Vector3) {
  return out.set(Math.cos(a) * TRACK.rx, 0, TRACK.z + Math.sin(a) * TRACK.rz)
}

function house(k: Kit, lit: Kit, x: number, z: number, ry: number, s: number, wall: string, roof: string, floors = 1) {
  k.at(x, FLOOR, z, ry, s)
  lit.at(x, FLOOR, z, ry, s)
  const h = 0.62 * floors + 0.1
  k.box(0.9, h, 0.74, wall, 0, h / 2, 0)
  k.add(prism(1.12, 0.5, 0.92), roof, { p: [0, h, 0] })
  // snow on both slopes
  for (const d of [-1, 1]) k.box(0.66, 0.07, 0.96, '#f4f7ff', d * 0.27, h + 0.29, 0, [0, 0, -d * 0.73])
  k.box(0.14, 0.36, 0.14, '#8d4a3c', 0.27, h + 0.42, -0.16)
  k.box(0.18, 0.05, 0.18, '#f4f7ff', 0.27, h + 0.62, -0.16)
  k.box(0.2, 0.36, 0.03, '#5a3326', 0, 0.18, 0.375)
  for (let f = 0; f < floors; f++)
    for (const d of f ? [-0.27, 0, 0.27] : [-0.28, 0.28]) {
      lit.box(0.17, 0.22, 0.02, '#ffcf73', d, 0.38 + f * 0.62, 0.374)
      k.box(0.22, 0.035, 0.05, '#fff4e2', d, 0.255 + f * 0.62, 0.385)
      k.box(0.015, 0.22, 0.03, '#fff4e2', d, 0.38 + f * 0.62, 0.38)
    }
  for (const d of [-1, 1]) lit.box(0.02, 0.22, 0.17, '#ffcf73', d * 0.452, 0.38, 0)
  lit.cyl(0.085, 0.085, 0.02, '#ffe0a0', 0, h + 0.2, 0.462, [Math.PI / 2, 0, 0])
}
function pine(k: Kit, x: number, y: number, z: number, s: number, tone: string) {
  k.at(x, y, z, x * 7, s)
  k.cyl(0.06, 0.07, 0.24, '#6b4430', 0, 0.12, 0)
  for (let i = 0; i < 3; i++) {
    const r = 0.42 - i * 0.1
    k.cyl(0.02, r, 0.42, tone, 0, 0.4 + i * 0.27, 0, [0, i, 0], 9)
    k.cyl(0.015, r * 0.56, 0.2, '#eef3ff', 0, 0.525 + i * 0.27, 0, [0, i, 0], 9)
  }
}

export function buildTown() {
  const k = new Kit()
  const lit = new Kit()
  // the ground: snow inside, and a half-round shelf carrying the track out through the window
  k.at(0, 0, 0)
  k.box(W, 0.2, D, '#e8eefc', 0, FLOOR - 0.1, -D / 2)
  const shelf = new THREE.Shape()
  const rx = TRACK.rx + 0.5
  const rz = TRACK.z + TRACK.rz + 0.5
  shelf.moveTo(-rx, 0)
  for (let i = 1; i <= 48; i++) {
    const a = Math.PI - (i / 48) * Math.PI
    shelf.lineTo(Math.cos(a) * rx, Math.sin(a) * rz)
  }
  const ex = new THREE.ExtrudeGeometry(shelf, { depth: 0.16, bevelEnabled: false }).rotateX(Math.PI / 2)
  k.add(ex, '#e8eefc', { p: [0, FLOOR, 0.0] })
  k.add(ex, '#7a3d2b', { p: [0, FLOOR - 0.16, 0], s: [1.012, 1, 1.02] })
  k.add(ex, '#5d2c20', { p: [0, FLOOR - 0.3, 0], s: [0.93, 0.8, 0.88] })
  // two brackets under it
  for (const d of [-1, 1]) k.at(0, 0, 0).box(0.14, 0.7, 0.14, '#5d2c20', d * 2.2, FLOOR - 0.7, 0.1).box(0.13, 0.14, 1.3, '#5d2c20', d * 2.2, FLOOR - 0.7, 0.55, [-0.62, 0, 0])

  // rails and sleepers
  const p = new THREE.Vector3()
  const N = 74
  for (const off of [-0.13, 0.13]) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a) * (TRACK.rx + off), FLOOR + 0.075, TRACK.z + Math.sin(a) * (TRACK.rz + off)))
    }
    k.at(0, 0, 0).add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 220, 0.022, 6, true), '#c9b28a')
  }
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    trackPoint(a, p)
    k.at(p.x, FLOOR + 0.03, p.z, Math.atan2(TRACK.rx * Math.sin(a), TRACK.rz * Math.cos(a)) + Math.PI / 2)
    k.box(0.075, 0.04, 0.42, '#7b5138')
  }
  // the hill with the tunnel
  k.at(0, 0, 0)
  const hill = new THREE.SphereGeometry(1, 34, 18, 0, Math.PI * 2, 0, Math.PI / 2)
  const hp = hill.attributes.position
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i)
    const y = hp.getY(i)
    const z = hp.getZ(i)
    const b = 1 + 0.12 * Math.sin(x * 5 + z * 3) * Math.cos(z * 6) + 0.06 * Math.sin(x * 13 + y * 9)
    hp.setXYZ(i, x * b, Math.pow(Math.max(0, y), 0.8) * b, z * b)
  }
  hill.computeVertexNormals()
  k.add(hill, '#dfe8fb', { p: [-0.5, FLOOR, TRACK.z - TRACK.rz + 0.02], s: [1.75, 2.15, 1.1] })
  k.add(hill, '#cfdcf6', { p: [1.0, FLOOR, TRACK.z - TRACK.rz - 0.3], s: [1.5, 1.3, 0.9] })
  for (const a0 of [-Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62]) {
    trackPoint(a0, p)
    const ry = Math.atan2(TRACK.rx * Math.sin(a0), TRACK.rz * Math.cos(a0)) + Math.PI / 2
    k.at(p.x, FLOOR, p.z, ry)
    k.add(new THREE.TorusGeometry(0.42, 0.09, 8, 24, Math.PI), '#a4583f', { p: [0, 0.22, 0], r: [0, Math.PI / 2, 0] })
    for (const d of [-1, 1]) k.box(0.18, 0.24, 0.18, '#a4583f', 0, 0.12, d * 0.42)
    k.add(new THREE.CircleGeometry(0.4, 24, 0, Math.PI), '#1a1530', { p: [a0 < -Math.PI / 2 ? 0.02 : -0.02, 0.22, 0], r: [0, a0 < -Math.PI / 2 ? -Math.PI / 2 : Math.PI / 2, 0] })
    k.box(0.04, 0.24, 0.8, '#1a1530', 0, 0.12, 0)
  }

  house(k, lit, -2.5, -3.7, 0.35, 1.18, '#f0b7a0', '#b5442f', 2)
  house(k, lit, -1.45, -1.55, 0.25, 1.02, '#fbe3b8', '#2f6d75')
  house(k, lit, 0.05, -2.0, -0.05, 1.1, '#a8d0cc', '#c8553d', 2)
  house(k, lit, 1.35, -1.35, -0.3, 0.92, '#f6cfd3', '#7a4b86')
  house(k, lit, 2.75, -3.9, -0.4, 1.1, '#f3dfb4', '#35577f', 2)
  // church tower
  k.at(1.45, FLOOR, -2.75, -0.2)
  lit.at(1.45, FLOOR, -2.75, -0.2)
  k.box(0.62, 1.9, 0.62, '#fbeed6', 0, 0.95, 0).cyl(0.02, 0.56, 1.05, '#3d5f8c', 0, 2.42, 0, [0, Math.PI / 4, 0], 4).ball(0.07, '#ffcf73', 0, 3.0, 0)
  lit.cyl(0.19, 0.19, 0.02, '#ffe6b0', 0, 1.5, 0.315, [Math.PI / 2, 0, 0]).box(0.16, 0.34, 0.02, '#ffcf73', 0, 0.85, 0.312)
  k.box(0.02, 0.14, 0.02, '#3a2a2a', 0, 1.55, 0.33).box(0.1, 0.02, 0.02, '#3a2a2a', 0.045, 1.5, 0.33)

  const r = rnd(4)
  const spots: [number, number, number][] = [[-3.35, -4.4, 1.25], [-3.4, -2.1, 0.95], [-0.95, -4.5, 1.4], [0.5, -4.6, 1.2], [3.35, -2.3, 1.15], [3.4, -4.6, 1.35], [2.0, -4.6, 1.5], [-2.25, -2.1, 0.7], [0.75, -0.75, 0.62], [-0.65, -0.7, 0.74], [2.15, -1.95, 0.72], [-3.42, -0.55, 1.05], [3.42, -0.5, 0.95], [-0.95, 0.72, 0.5], [1.5, 0.5, 0.56]]
  for (const [x, z, s] of spots) pine(k, x, FLOOR, z, s, ['#2f7a63', '#3b8c6b', '#276a5c'][Math.floor(r() * 3)])
  pine(k, -0.7, FLOOR + 2.02, -3.65, 0.5, '#2f7a63')
  // snowman, lamp posts, presents
  k.at(0.05, FLOOR, 0.62, 0.15, 0.95)
  k.ball(0.27, '#ffffff', 0, 0.23, 0).ball(0.19, '#ffffff', 0, 0.58, 0).ball(0.135, '#ffffff', 0, 0.85, 0)
  k.cyl(0.008, 0.03, 0.16, '#f08a3c', 0, 0.85, 0.19, [Math.PI / 2, 0, 0], 8).ball(0.018, '#1d1b26', -0.05, 0.9, 0.12).ball(0.018, '#1d1b26', 0.05, 0.9, 0.12)
  k.cyl(0.17, 0.17, 0.02, '#27253a', 0, 0.96, 0).cyl(0.105, 0.11, 0.17, '#27253a', 0, 1.05, 0).add(new THREE.TorusGeometry(0.15, 0.04, 8, 20), '#d8462f', { p: [0, 0.72, 0], r: [Math.PI / 2, 0, 0] }).box(0.07, 0.24, 0.04, '#d8462f', 0.09, 0.6, 0.16, [0.2, 0, 0.1])
  for (const [x, z] of [[-1.95, -0.35], [2.05, -0.3], [-0.75, -1.05]]) {
    k.at(x, FLOOR, z)
    lit.at(x, FLOOR, z)
    k.cyl(0.018, 0.03, 0.86, '#30304a', 0, 0.43, 0).cyl(0.02, 0.09, 0.07, '#30304a', 0, 0.99, 0)
    lit.ball(0.07, '#ffe2a3', 0, 0.9, 0)
  }
  const gift = (x: number, z: number, s: number, a: string, b: string, ry: number) =>
    k.at(x, FLOOR, z, ry, s).box(0.4, 0.34, 0.4, a, 0, 0.17, 0).box(0.09, 0.35, 0.41, b, 0, 0.176, 0).box(0.41, 0.35, 0.09, b, 0, 0.176, 0).ball(0.09, b, -0.07, 0.4, 0, [1, 0.6, 0.6]).ball(0.09, b, 0.07, 0.4, 0, [1, 0.6, 0.6])
  gift(-1.35, 0.35, 0.9, '#d8462f', '#ffe2a3', 0.4)
  gift(-1.75, 0.12, 0.62, '#2f7f86', '#fff4e2', -0.3)
  gift(1.0, 0.95, 0.72, '#f0a93c', '#c23b2c', 0.7)
  return { solid: k.done(), lit: lit.done() }
}

/** the frame, the striped awning and the sill, all standing proud of the wall */
export function buildFront() {
  const k = new Kit()
  const t = 0.3
  k.at(0, 0, 0)
  for (const d of [-1, 1]) k.box(t, H + t * 2, 0.34, '#c8553d', d * (W / 2 + t / 2), 0, 0.12).box(0.08, H, 0.4, '#f2c26a', d * (W / 2 + 0.04), 0, 0.14)
  k.box(W + t * 2, t, 0.34, '#c8553d', 0, H / 2 + t / 2, 0.12)
  k.box(W + t * 2 + 0.3, 0.2, 0.42, '#c8553d', 0, -H / 2 - 0.26, 0.16)
  const n = 12
  const w = (W + 1.1) / n
  const len = 1.75
  const pitch = 0.62
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * w
    const c = i % 2 ? '#fff1dc' : '#d8462f'
    k.box(w, 0.05, len, c, x, H / 2 + 0.98 - (Math.sin(pitch) * len) / 2, (Math.cos(pitch) * len) / 2, [pitch, 0, 0])
    const y = H / 2 + 0.98 - Math.sin(pitch) * len
    const z = Math.cos(pitch) * len
    k.box(w, 0.16, 0.035, c, x, y - 0.06, z)
    k.add(new THREE.CylinderGeometry(w / 2, w / 2, 0.035, 20, 1, false, -Math.PI / 2, Math.PI), c, { p: [x, y - 0.14, z], r: [Math.PI / 2, 0, 0] })
  }
  return k.done()
}

export function buildLoco() {
  const k = new Kit()
  const lit = new Kit()
  k.box(0.94, 0.09, 0.32, '#27253a', 0, 0.17, 0).cyl(0.155, 0.155, 0.56, '#c8342a', 0.16, 0.37, 0, [0, 0, Math.PI / 2]).cyl(0.16, 0.16, 0.05, '#f2c26a', 0.02, 0.37, 0, [0, 0, Math.PI / 2]).cyl(0.16, 0.16, 0.05, '#f2c26a', 0.3, 0.37, 0, [0, 0, Math.PI / 2])
  k.cyl(0.125, 0.125, 0.05, '#27253a', 0.455, 0.37, 0, [0, 0, Math.PI / 2])
  k.cyl(0.05, 0.045, 0.24, '#27253a', 0.32, 0.62, 0).cyl(0.085, 0.05, 0.08, '#f2c26a', 0.32, 0.76, 0).ball(0.07, '#f2c26a', 0.05, 0.53, 0)
  k.box(0.34, 0.42, 0.34, '#c8342a', -0.28, 0.42, 0).box(0.44, 0.05, 0.42, '#27253a', -0.28, 0.655, 0)
  k.add(prism(0.34, 0.16, 0.18), '#f2c26a', { p: [0.52, 0.09, 0], r: [0, Math.PI / 2, 0] })
  for (const d of [-1, 1]) {
    for (const x of [-0.3, -0.05, 0.22]) k.cyl(0.095, 0.095, 0.04, '#f2c26a', x, 0.12, d * 0.17, [Math.PI / 2, 0, 0]).cyl(0.05, 0.05, 0.05, '#27253a', x, 0.12, d * 0.17, [Math.PI / 2, 0, 0])
    k.box(0.6, 0.03, 0.03, '#e9e4da', -0.04, 0.12, d * 0.205)
    lit.box(0.17, 0.16, 0.01, '#ffdf95', -0.28, 0.5, d * 0.174)
  }
  lit.ball(0.055, '#fff2c4', 0.475, 0.44, 0)
  return { solid: k.done(), lit: lit.done() }
}
export function buildWagon(i: number) {
  const k = new Kit()
  const lit = new Kit()
  const c = ['#2f7f86', '#f0a93c', '#7a4b86'][i]
  k.box(0.76, 0.08, 0.3, '#27253a', 0, 0.17, 0)
  for (const x of [-0.24, 0.24]) for (const d of [-1, 1]) k.cyl(0.08, 0.08, 0.04, '#f2c26a', x, 0.11, d * 0.16, [Math.PI / 2, 0, 0])
  if (i === 1) {
    // an open truck full of presents
    k.box(0.72, 0.2, 0.32, c, 0, 0.31, 0)
    k.box(0.2, 0.2, 0.2, '#d8462f', -0.2, 0.48, 0.02, [0, 0.3, 0]).box(0.17, 0.26, 0.17, '#fff4e2', 0.04, 0.5, -0.03, [0, -0.2, 0]).box(0.2, 0.16, 0.2, '#2f7f86', 0.25, 0.47, 0.02, [0, 0.5, 0])
    k.box(0.05, 0.27, 0.18, '#d8462f', 0.04, 0.5, -0.03, [0, -0.2, 0]).box(0.05, 0.21, 0.21, '#ffe2a3', -0.2, 0.48, 0.02, [0, 0.3, 0])
  } else {
    k.box(0.72, 0.34, 0.32, c, 0, 0.38, 0).box(0.8, 0.05, 0.4, '#fff1dc', 0, 0.575, 0).box(0.6, 0.05, 0.28, '#f4f7ff', 0, 0.615, 0)
    for (const d of [-1, 1]) for (const x of [-0.22, 0, 0.22]) lit.box(0.13, 0.14, 0.01, '#ffdf95', x, 0.42, d * 0.164)
    lit.box(0.01, 0.1, 0.1, '#ffdf95', -0.365, 0.42, 0)
  }
  return { solid: k.done(), lit: i === 1 ? null : lit.done() }
}

/** wallpaper and starry back wall */
export function paperTexture(kind: 'sky' | 'side') {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = kind === 'sky' ? 720 : 720
  const g = c.getContext('2d', { willReadFrequently: true })!
  const l = g.createLinearGradient(0, 0, 0, c.height)
  l.addColorStop(0, '#141a4a')
  l.addColorStop(0.55, '#3a3f86')
  l.addColorStop(1, '#c98aa6')
  g.fillStyle = l
  g.fillRect(0, 0, c.width, c.height)
  const r = rnd(9)
  if (kind === 'side') {
    // broad stripes: the converging lines are what makes the depth readable
    for (let i = 0; i < 8; i += 2) {
      g.fillStyle = 'rgba(255,255,255,.09)'
      g.fillRect((i / 8) * 1024, 0, 128, 720)
    }
  }
  for (let i = 0; i < (kind === 'sky' ? 240 : 90); i++) {
    const x = r() * 1024
    const y = Math.pow(r(), 1.5) * 520
    const s = r()
    g.fillStyle = `rgba(255,236,190,${0.35 + 0.6 * r()})`
    if (s > 0.9) {
      g.beginPath()
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        const q = k % 2 ? 2 : 7
        g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q)
      }
      g.fill()
    } else {
      g.beginPath()
      g.arc(x, y, 0.8 + s * 1.3, 0, 7)
      g.fill()
    }
  }
  if (kind === 'sky')
    for (const [a, col] of [[0, 'rgba(86,78,146,.8)'], [1, 'rgba(120,96,160,.75)']] as const) {
      g.fillStyle = col
      g.beginPath()
      g.moveTo(0, 720)
      for (let x = 0; x <= 1024; x += 8) g.lineTo(x, 500 + a * 70 - Math.abs(Math.sin(x * 0.0075 + a * 2)) * 130 - Math.abs(Math.sin(x * 0.021 + a)) * 34)
      g.lineTo(1024, 720)
      g.fill()
    }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
