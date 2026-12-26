import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { IsoRig, POSTER } from '../../lib/iso'
import { useScreenWarmup } from './isoWarmup'
import { D, DEEP, DOOR, NODES, ROCKS, ROOM_NAME, W, createColony, dropFood, ground, hollow, stepColony, type Colony, type Room } from './antCore'

/*
 * 蚁穴 — antCore.ts moves the colony; this file digs the nest. The cut face is a height field pushed in wherever
 * `hollow()` says there is a tunnel, so ants can crawl on the back wall and still be seen, as in a glass ant farm.
 */

const TURN = 0.36 // turns the cut face towards the viewer
const ANTS = 84
const C = { ant: '#6a2f22', queen: '#7d3424', soil: ['#7b5238', '#b98351', '#a86b45', '#8f6a55'], inside: '#f3dcb4', deepIn: '#e0b98a', grass: '#8fbf62', grass2: '#79ad55', heap: '#c79560' }
const FOOD = ['#ee4b4b', '#d9a35e', '#ffcf4d', '#ff7f8c']
const depthAt = (d: number) => {
  const s = (a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (d - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  return 0.3 * s(0.02, -0.12) + 0.34 * s(-0.2, -0.58)
}
type Ctl = { click: { x: number; y: number } | null }

/* ------------------------------------------------------------------ the block */

const soilAt = (x: number, y: number, out: THREE.Color) => {
  const w = 0.16 * Math.sin(x * 0.9 + 0.7) + 0.08 * Math.sin(x * 2.3)
  const t = [-0.75, -3.6, -6.9]
  let i = 0
  while (i < 3 && y < t[i] + w * (i + 1)) i++
  return out.set(C.soil[i])
}
function dig() {
  const NX = 300
  const NY = 210
  const face = new THREE.PlaneGeometry(1, 1, NX, NY)
  const p = face.attributes.position
  const col = new Float32Array(p.count * 3)
  const c = new THREE.Color()
  const a = new THREE.Color(C.inside)
  const b = new THREE.Color(C.deepIn)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2 * W
    const v = p.getY(i) + 0.5
    const y = DEEP + v * (ground(x, D) - DEEP)
    const d = hollow(x, y)
    const k = depthAt(d)
    p.setXYZ(i, x, y, D - k)
    soilAt(x, y, c)
    const g = (Math.sin(x * 37.1 + y * 51.7) * 43758.5) % 1
    c.offsetHSL(0, 0, g * 0.018)
    // a packed, darker lining, then the light floor of the tunnel
    if (d < 0.12) c.lerp(b, Math.min(1, (0.12 - d) / 0.12) * 0.25)
    if (d < 0) c.lerp(k > 0.24 ? a : b, Math.min(1, -d / 0.07))
    if (y > -0.16 && d > 0.02) c.set(C.grass2)
    col.set([c.r, c.g, c.b], i * 3)
  }
  face.setAttribute('color', new THREE.BufferAttribute(col, 3))
  face.computeVertexNormals()

  const top = new THREE.PlaneGeometry(W * 2, D * 2, 200, 90).rotateX(-Math.PI / 2)
  const q = top.attributes.position
  const tc = new Float32Array(q.count * 3)
  const heap = new THREE.Color(C.heap)
  const g1 = new THREE.Color(C.grass)
  const g2 = new THREE.Color('#a3cc6e')
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i)
    const z = q.getZ(i)
    q.setY(i, ground(x, z))
    const d = Math.hypot(x - DOOR.x, z - DOOR.z)
    c.copy(g1).lerp(g2, 0.5 + 0.5 * Math.sin(x * 1.4 + z * 0.9) * Math.sin(z * 1.9 - x * 0.6))
    c.lerp(heap, THREE.MathUtils.smoothstep(1.35 + 0.16 * Math.sin(Math.atan2(z - DOOR.z, x - DOOR.x) * 7), d, d + 0.18) ? THREE.MathUtils.smoothstep(1.5 - d, 0, 0.35) : 0)
    if (d < 0.26) c.set('#4a2f20')
    tc.set([c.r, c.g, c.b], i * 3)
  }
  top.setAttribute('color', new THREE.BufferAttribute(tc, 3))
  top.computeVertexNormals()

  const side = new THREE.PlaneGeometry(1, 1, 24, 90)
  const s = side.attributes.position
  const sc = new Float32Array(s.count * 3)
  for (let i = 0; i < s.count; i++) {
    const z = -s.getX(i) * 2 * D
    const y = DEEP + (s.getY(i) + 0.5) * (ground(W, z) - DEEP)
    s.setXYZ(i, W, y, z)
    if (y > -0.16) c.set(C.grass2)
    else soilAt(W + (D - z) * 0.8, y, c)
    sc.set([c.r, c.g, c.b], i * 3)
  }
  side.setAttribute('color', new THREE.BufferAttribute(sc, 3))
  side.computeVertexNormals()
  return { face, top, side }
}

/** one merged, vertex-coloured mesh for everything that never moves */
function dressing() {
  const parts: THREE.BufferGeometry[] = []
  const add = (g: THREE.BufferGeometry, color: string, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], scale: [number, number, number] | number = 1) => {
    const n = g.index ? g.toNonIndexed() : g.clone()
    n.deleteAttribute('uv')
    n.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale)))
    const c = new THREE.Color(color)
    const a = new Float32Array(n.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i)
    n.setAttribute('color', new THREE.BufferAttribute(a, 3))
    parts.push(n)
  }
  let seed = 5
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const ball = new THREE.SphereGeometry(1, 18, 14)
  const lump = new THREE.IcosahedronGeometry(1, 1)
  const cone = new THREE.ConeGeometry(1, 1, 4)
  const rod = new THREE.CylinderGeometry(1, 1, 1, 8)
  // stones, a toadstool, a stump
  ROCKS.forEach(([x, z, r], i) => {
    if (i === 0) {
      add(new THREE.CylinderGeometry(0.62, 0.78, 0.8, 16), '#9a6a45', [x, 0.36, z])
      add(new THREE.CylinderGeometry(0.6, 0.6, 0.03, 24), '#e8c48e', [x, 0.775, z])
      add(new THREE.TorusGeometry(0.38, 0.018, 6, 28), '#c4935c', [x, 0.79, z], [Math.PI / 2, 0, 0])
      add(new THREE.TorusGeometry(0.2, 0.018, 6, 22), '#c4935c', [x, 0.79, z], [Math.PI / 2, 0, 0])
      for (const a of [0.4, 2.2, 4.1]) add(ball, '#9a6a45', [x + Math.cos(a) * 0.72, 0.08, z + Math.sin(a) * 0.72], [0, -a, 0], [0.36, 0.17, 0.17])
    } else if (i === 1) {
      add(new THREE.CylinderGeometry(0.2, 0.28, 1.0, 14), '#fbf1df', [x, 0.5, z])
      add(new THREE.SphereGeometry(0.85, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), '#e4483f', [x, 0.9, z], [0, 0, 0], [1, 0.72, 1])
      add(new THREE.CylinderGeometry(0.83, 0.3, 0.14, 28), '#f3dfc6', [x, 0.84, z])
      for (const [a, e, k] of [[0.5, 0.5, 0.13], [1.7, 0.9, 0.1], [2.9, 0.55, 0.12], [4.2, 0.8, 0.12], [5.3, 0.4, 0.09], [0.9, 1.25, 0.11]]) add(ball, '#fff6ea', [x + Math.cos(a) * Math.cos(e) * 0.83, 0.9 + Math.sin(e) * 0.6, z + Math.sin(a) * Math.cos(e) * 0.83], [0, 0, 0], k)
    } else add(lump, i % 2 ? '#b9b3ab' : '#a39d96', [x, r * 0.3, z], [i, i * 2, 0], [r, r * 0.72, r * 0.9])
  })
  // grass and flowers, kept off the heap
  for (let i = 0; i < 260; i++) {
    const x = (rnd() * 2 - 1) * (W - 0.15)
    const z = (rnd() * 2 - 1) * (D - 0.12)
    if (Math.hypot(x - DOOR.x, z - DOOR.z) < 1.6) continue
    const h = 0.16 + rnd() * 0.3 * (z < 0 ? 1.4 : 0.8)
    add(cone, ['#6fa84c', '#84ba58', '#5f9a48'][i % 3], [x, ground(x, z) + h / 2 - 0.02, z], [(rnd() - 0.5) * 0.4, rnd() * 3, (rnd() - 0.5) * 0.4], [0.035, h, 0.035])
  }
  for (const [x, z, c] of [[-6.4, -0.4, '#ffffff'], [-1.2, -2.5, '#ffd75a'], [1.2, -1.9, '#ffffff'], [6.4, -0.3, '#f7a8c4'], [3.6, 0.9, '#ffd75a'], [-3.9, 2.4, '#f7a8c4'], [5.0, 2.4, '#ffffff'], [-5.5, 0.8, '#ffd75a']] as const) {
    add(rod, '#5f9a48', [x, 0.3, z], [0, 0, 0], [0.02, 0.6, 0.02])
    for (let k = 0; k < 6; k++) add(ball, c, [x + Math.cos(k * 1.047) * 0.11, 0.61, z + Math.sin(k * 1.047) * 0.11], [0, -k * 1.047, 0], [0.085, 0.03, 0.055])
    add(ball, c === '#ffd75a' ? '#e8873c' : '#ffc93c', [x, 0.63, z], [0, 0, 0], 0.055)
  }
  // things left in the ground: pebbles, roots, a shell and a bone
  for (let i = 0; i < 90; i++) {
    const x = (rnd() * 2 - 1) * (W - 0.2)
    const y = -0.9 - rnd() * (-DEEP - 1.1)
    if (hollow(x, y) < 0.34) continue
    const r = 0.05 + rnd() * rnd() * 0.24
    if (hollow(x, y) < 0.2 + r) continue
    add(lump, ['#cbb29a', '#9d8a7c', '#e0c9ab', '#876c5c'][i % 4], [x, y, D - r * 0.25], [rnd() * 3, rnd() * 3, 0], [r * 1.25, r, r * 0.55])
  }
  for (let i = 0; i < 34; i++) {
    const z = (rnd() * 2 - 1) * (D - 0.2)
    const y = -0.9 - rnd() * (-DEEP - 1.1)
    const r = 0.05 + rnd() * rnd() * 0.24
    add(lump, ['#cbb29a', '#9d8a7c', '#e0c9ab', '#876c5c'][i % 4], [W - r * 0.25, y, z], [rnd() * 3, rnd() * 3, 0], [r * 0.55, r, r * 1.25])
  }
  const tube = (pts: [number, number][], r: number, color: string) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, D + 0.015))), 26, r, 6), color, [0, 0, 0])
  tube([[-5.9, -0.1], [-5.7, -0.9], [-6.1, -1.7], [-5.8, -2.8]], 0.045, '#d9b98c')
  tube([[-5.72, -0.9], [-5.2, -1.3], [-5.3, -1.8]], 0.03, '#d9b98c')
  tube([[5.6, -0.1], [5.9, -0.8], [5.5, -1.6], [5.8, -2.3]], 0.04, '#d9b98c')
  tube([[5.6, -1.5], [5.1, -1.9]], 0.026, '#d9b98c')
  tube([[2.6, -0.1], [2.8, -0.7], [2.55, -1.2]], 0.03, '#d9b98c')
  const shell: [number, number][] = []
  for (let i = 0; i < 40; i++) {
    const a = i * 0.36
    const r = 0.07 * Math.exp(i * 0.05)
    shell.push([5.4 + Math.cos(a) * r, -8.1 + Math.sin(a) * r])
  }
  tube(shell, 0.055, '#e9dcc6')
  for (const [x, y] of [[-6.2, -7.2], [-5.15, -6.95]]) for (const k of [-1, 1]) add(ball, '#f4ead8', [x + 0.02 * k, y + 0.1 * k, D], [0, 0, 0], 0.13)
  add(rod, '#f4ead8', [-5.68, -7.07, D], [0, 0, Math.PI / 2 + 0.23], [0.075, 1.05, 0.075])

  // rooms
  const floor = (k: string, x: number) => NODES[k].y - NODES[k].h! * 0.74 * Math.sqrt(Math.max(0.05, 1 - (x / NODES[k].r!) ** 2)) - 0.02
  const zIn = D - 0.42
  const g = NODES.garden
  for (let i = 0; i < 15; i++) {
    const x = (i / 14 - 0.5) * 2.1
    add(ball, i % 2 ? '#dfe7cf' : '#c9d8b2', [g.x + x, floor('garden', x) + 0.05, zIn + (i % 3) * 0.06], [0, 0, 0], [0.15, 0.1, 0.13])
  }
  for (const [x, h, r] of [[-0.75, 0.34, 0.15], [-0.42, 0.5, 0.19], [-0.1, 0.32, 0.13], [0.28, 0.46, 0.18], [0.62, 0.36, 0.15], [0.9, 0.24, 0.1]]) {
    const y = floor('garden', x) + 0.08
    add(rod, '#fbf4e6', [g.x + x, y + h / 2, zIn + 0.1], [0, 0, 0], [r * 0.28, h, r * 0.28])
    add(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), '#f2b48c', [g.x + x, y + h - 0.02, zIn + 0.1], [0, 0, 0], [r, r * 0.8, r])
  }
  for (let i = 0; i < 26; i++) {
    const x = (rnd() - 0.5) * 1.1
    add(lump, ['#6d5a4d', '#8b7a55', '#54483f', '#a08a6a'][i % 4], [NODES.waste.x + x, floor('waste', x) + rnd() * 0.16 * (1 - Math.abs(x)), zIn + rnd() * 0.15], [rnd() * 3, rnd() * 3, 0], 0.05 + rnd() * 0.05)
  }
  return mergeGeometries(parts)!
}

/* ------------------------------------------------------------------ ants */

/** facing +x, standing on y = 0, one unit long */
function antBody() {
  const parts: THREE.BufferGeometry[] = []
  const el = (x: number, y: number, z: number, a: number, b: number, c: number) => parts.push(new THREE.SphereGeometry(1, 14, 10).scale(a, b, c).translate(x, y, z))
  el(-0.3, 0.17, 0, 0.23, 0.15, 0.165)
  el(-0.08, 0.15, 0, 0.05, 0.06, 0.05)
  el(0.07, 0.17, 0, 0.13, 0.085, 0.085)
  el(0.31, 0.2, 0, 0.125, 0.105, 0.12)
  for (const s of [-1, 1]) {
    parts.push(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 5).rotateZ(-0.7).translate(0.42, 0.31, s * 0.06))
    parts.push(new THREE.CylinderGeometry(0.01, 0.012, 0.17, 5).rotateZ(-1.45).translate(0.55, 0.36, s * 0.085))
  }
  return mergeGeometries(parts.map((g) => (g.deleteAttribute('uv'), g.toNonIndexed())))!
}
/** three legs that move together: middle on one side, front and back on the other */
function tripod(s: number) {
  const parts: THREE.BufferGeometry[] = []
  for (const [x, out, side] of [[0.15, 0.5, s], [0.06, 0.02, -s], [-0.03, -0.5, s]]) {
    const upper = new THREE.CylinderGeometry(0.016, 0.018, 0.19, 5).rotateX(1.05).translate(0, 0.2, 0.15)
    const lower = new THREE.CylinderGeometry(0.01, 0.015, 0.27, 5).rotateX(0.42).rotateX(-0.95).translate(0, 0.12, 0.31)
    for (const g of [upper, lower]) parts.push(g.scale(1, 1, side).rotateY(side * out * 1.0).translate(x, 0, 0))
  }
  return mergeGeometries(parts.map((g) => (g.deleteAttribute('uv'), g.toNonIndexed())))!
}

function Colony3D({ col }: { col: Colony }) {
  const S = useMemo(() => {
    const lam = (color = '#ffffff') => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const o = new THREE.InstancedMesh(g, m, n)
      o.castShadow = true
      o.frustumCulled = false
      return o
    }
    const ant = lam(C.ant)
    const load = mk(new THREE.IcosahedronGeometry(0.13, 1), lam(), ANTS)
    const store = mk(new THREE.IcosahedronGeometry(0.095, 1), lam(), 60)
    const eggs = mk(new THREE.SphereGeometry(1, 12, 9).scale(0.115, 0.075, 0.075), lam('#fffaf0'), 46)
    const scent = mk(new THREE.CircleGeometry(0.055, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3b0', toneMapped: false }), 6 * 26)
    scent.castShadow = false
    const c = new THREE.Color()
    for (let i = 0; i < 60; i++) store.setColorAt(i, c.set(FOOD[i % 4]))
    for (let i = 0; i < ANTS; i++) load.setColorAt(i, c.set('#fff'))
    const m = new THREE.Matrix4()
    // grains piled up on the floor of the store
    const n = NODES.store
    let k = 0
    for (let row = 0; row < 7; row++)
      for (let j = 0; j < 14 - row * 2 && k < 60; j++) {
        const x = (j - (13 - row * 2) / 2) * 0.145
        const y = n.y - n.h! * 0.74 * Math.sqrt(Math.max(0.1, 1 - (x / n.r!) ** 2)) + 0.06 + row * 0.125
        store.setMatrixAt(k++, m.makeTranslation(n.x + x, y, D - 0.42 + ((j * 7 + row) % 3) * 0.05))
      }
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    const one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < 46; i++) {
      const inQ = i >= 34
      const r = NODES[inQ ? 'queen' : 'nursery']
      const row = inQ ? Math.floor((i - 34) / 6) : Math.floor(i / 12)
      const j = inQ ? (i - 34) % 6 : i % 12
      const x = inQ ? -1.22 + j * 0.13 + row * 0.06 : (j - 5.5) * 0.17 + (row % 2) * 0.08
      const y = r.y - r.h! * 0.74 * Math.sqrt(Math.max(0.1, 1 - (x / r.r!) ** 2)) + 0.05 + row * 0.11
      eggs.setMatrixAt(i, m.compose(v.set(r.x + x, y, D - 0.38 + (i % 2) * 0.05), q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(i * 5) * 0.4), one))
    }
    const body = antBody()
    const legs = [tripod(1), tripod(-1)]
    return { body: mk(body, ant, ANTS), a: mk(legs[0], ant, ANTS), b: mk(legs[1], ant, ANTS), queen: { body, legs, mat: lam(C.queen) }, load, store, eggs, scent, m, q, v, s: new THREE.Vector3(), f: new THREE.Vector3(), u: new THREE.Vector3(), r: new THREE.Vector3(), q2: new THREE.Quaternion(), c, t: 0 }
  }, [])
  const foods = useRef<(THREE.Group | null)[]>([])
  const queen = useRef<THREE.Group>(null)
  const qa = useRef<THREE.Mesh>(null)
  const qb = useRef<THREE.Mesh>(null)
  const cork = useRef<THREE.Mesh>(null)
  useFrame((_, raw) => {
    S.t += Math.min(raw, 1 / 30)
    col.ants.forEach((a, i) => {
      const cs = Math.cos(a.dir)
      const sn = Math.sin(a.dir)
      const L = 0.46 * a.size
      if (a.under) {
        // on the back wall, legs towards it; each keeps to its own side of the tunnel
        S.f.set(cs, sn, 0)
        S.u.set(0, 0, 1)
        S.v.set(a.a - sn * a.off, a.b + cs * a.off, 0)
        S.v.z = D - depthAt(hollow(S.v.x, S.v.y)) - 0.01
      } else {
        const e = 0.1
        S.v.set(a.a - sn * a.off, 0, a.b + cs * a.off)
        S.v.y = ground(S.v.x, S.v.z)
        S.u.set(ground(S.v.x - e, S.v.z) - ground(S.v.x + e, S.v.z), 2 * e, ground(S.v.x, S.v.z - e) - ground(S.v.x, S.v.z + e)).normalize()
        S.f.set(cs, 0, sn)
        S.f.addScaledVector(S.u, -S.f.dot(S.u)).normalize()
      }
      S.r.crossVectors(S.f, S.u)
      S.q.setFromRotationMatrix(S.m.makeBasis(S.f, S.u, S.r))
      S.s.setScalar(L)
      const swing = Math.sin(a.walk * 21) * (a.wait > 0 ? 0 : 0.26)
      S.body.setMatrixAt(i, S.m.compose(S.v, S.q, S.s))
      S.q2.setFromAxisAngle(S.r.set(0, 1, 0), swing)
      S.a.setMatrixAt(i, S.m.compose(S.v, S.q2.premultiply(S.q), S.s))
      S.q2.setFromAxisAngle(S.r.set(0, 1, 0), -swing)
      S.b.setMatrixAt(i, S.m.compose(S.v, S.q2.premultiply(S.q), S.s))
      // held up in front of the face
      S.v.addScaledVector(S.f, 0.56 * L).addScaledVector(S.u, 0.3 * L)
      const k = a.carry === '' ? 0.0001 : a.carry === 'leaf' ? 1.25 : a.carry === 'bit' ? 0.6 : 0.85
      S.s.set(k, a.carry === 'leaf' ? k * 0.3 : a.carry === 'egg' ? k * 0.7 : k, k)
      S.load.setMatrixAt(i, S.m.compose(S.v, S.q, S.s))
      S.load.setColorAt(i, S.c.set(a.carry === 'food' ? FOOD[a.tint | 0] : a.carry === 'leaf' ? '#6fb24a' : a.carry === 'egg' ? '#fffaf0' : '#7a6350'))
    })
    for (const o of [S.body, S.a, S.b, S.load]) o.instanceMatrix.needsUpdate = true
    S.load.instanceColor!.needsUpdate = true
    S.store.count = Math.round(col.store)

    let n = 0
    col.foods.forEach((f, k) => {
      if (k > 5) return
      const len = Math.hypot(f.x - DOOR.x, f.z - DOOR.z)
      const num = Math.min(26, Math.floor(len / 0.26))
      for (let i = 1; i < num; i++) {
        const t = i / num
        const x = f.x + (DOOR.x - f.x) * t
        const z = f.z + (DOOR.z - f.z) * t
        const pulse = 0.72 + 0.4 * Math.sin(S.t * 4 - i * 0.7)
        S.scent.setMatrixAt(n++, S.m.compose(S.v.set(x, ground(x, z) + 0.03, z), S.q.identity(), S.s.setScalar(Math.max(0.0001, f.scent * pulse))))
      }
    })
    S.scent.count = n
    S.scent.instanceMatrix.needsUpdate = true
    foods.current.forEach((g, i) => {
      const f = col.foods.find((x) => x.id % 6 === i)
      g!.visible = !!f && f.left > 0
      if (!f) return
      const k = 0.35 + 0.65 * Math.cbrt(f.left / f.full)
      const t = f.drop
      const h = t < 0.55 ? 6 * (1 - (t / 0.55) ** 2) : 0.7 * Math.sin(((t - 0.55) / 0.45) * Math.PI) * (1 - t)
      g!.position.set(f.x, ground(f.x, f.z) + h, f.z)
      g!.scale.setScalar(k * 1.15)
      g!.children.forEach((c, j) => (c.visible = j === f.kind))
    })
    if (queen.current) {
      queen.current.rotation.z = 0.05 * Math.sin(S.t * 0.9)
      queen.current.scale.set(1.75 + 0.03 * Math.sin(S.t * 2.1), 1.65, 1.6)
      qa.current!.rotation.y = 0.1 * Math.sin(S.t * 1.7)
      qb.current!.rotation.y = -0.1 * Math.sin(S.t * 1.7)
    }
    cork.current!.position.y = 0.3 + (1 - col.shut) * 0.9
    cork.current!.scale.setScalar(0.32 * Math.min(1, col.shut * 1.6) + 0.0001)
  })
  const Q = NODES.queen
  return (
    <>
      {[S.body, S.a, S.b, S.load, S.store, S.eggs, S.scent].map((o, i) => (
        <primitive key={i} object={o} />
      ))}
      <group ref={queen} position={[Q.x + 0.28, Q.y - 0.5, D - 0.36]}>
        <mesh geometry={S.queen.body} material={S.queen.mat} castShadow />
        <mesh position={[-0.5, 0.2, 0]} scale={[0.42, 0.24, 0.24]} material={S.queen.mat} castShadow>
          <sphereGeometry args={[1, 22, 16]} />
        </mesh>
        {[-0.68, -0.52, -0.36].map((x, i) => (
          <mesh key={x} position={[x, 0.2, 0]} rotation-y={Math.PI / 2} scale={[[0.222, 0.24, 0.226][i], [0.222, 0.24, 0.226][i], 0.4]}>
            <torusGeometry args={[1, 0.05, 6, 30]} />
            <meshLambertMaterial color="#e9b27a" />
          </mesh>
        ))}
        <mesh ref={qa} geometry={S.queen.legs[0]} material={S.queen.mat} />
        <mesh ref={qb} geometry={S.queen.legs[1]} material={S.queen.mat} />
        <group position={[0.31, 0.3, 0]} rotation-z={-0.1}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[Math.cos(i * 1.257) * 0.06, 0.045, Math.sin(i * 1.257) * 0.06]}>
              <coneGeometry args={[0.026, 0.1, 6]} />
              <meshLambertMaterial color="#ffc93c" />
            </mesh>
          ))}
          <mesh>
            <cylinderGeometry args={[0.078, 0.072, 0.045, 16]} />
            <meshLambertMaterial color="#ffc93c" />
          </mesh>
        </group>
      </group>
      <mesh ref={cork} position={[DOOR.x, 1, DOOR.z]} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial color="#b9b3ab" />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <group key={i} ref={(g) => void (foods.current[i] = g)} rotation-y={i * 1.3}>
          {/* strawberry, biscuit, cheese, melon */}
          <group>
            <mesh position-y={0.24} rotation-z={1.2} scale={[0.27, 0.36, 0.27]} castShadow>
              <sphereGeometry args={[1, 20, 14]} />
              <meshLambertMaterial color="#ee4b4b" />
            </mesh>
            {[0, 1, 2, 3, 4].map((k) => (
              <mesh key={k} position={[-0.32, 0.36, 0]} rotation={[k * 1.257, 0, 2.2]} scale={[0.05, 0.16, 0.03]}>
                <coneGeometry args={[1, 1.6, 5]} />
                <meshLambertMaterial color="#5f9a48" />
              </mesh>
            ))}
          </group>
          <group rotation-z={0.12}>
            <mesh position-y={0.1} castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.14, 26]} />
              <meshLambertMaterial color="#d9a35e" />
            </mesh>
            {[[0.1, 0.1], [-0.18, 0.12], [0.02, -0.2], [0.24, -0.1], [-0.2, -0.14]].map(([x, z]) => (
              <mesh key={x} position={[x, 0.18, z]}>
                <sphereGeometry args={[0.055, 10, 8]} />
                <meshLambertMaterial color="#6b3f26" />
              </mesh>
            ))}
          </group>
          <group>
            <mesh position-y={0.18} castShadow>
              <cylinderGeometry args={[0.52, 0.52, 0.34, 18, 1, false, 0, 1.05]} />
              <meshLambertMaterial color="#ffcf4d" side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0.2, 0.18, 0.26]} rotation-y={0.52}>
              <boxGeometry args={[0.01, 0.34, 0.5]} />
              <meshLambertMaterial color="#ffdf80" />
            </mesh>
          </group>
          <group position-y={0.02} rotation-x={-0.25}>
            <mesh castShadow rotation-x={0}>
              <cylinderGeometry args={[0.52, 0.52, 0.16, 26, 1, false, Math.PI / 2, Math.PI]} />
              <meshLambertMaterial color="#5fa84c" side={THREE.DoubleSide} />
            </mesh>
            <mesh position-y={0.03}>
              <cylinderGeometry args={[0.45, 0.45, 0.17, 26, 1, false, Math.PI / 2, Math.PI]} />
              <meshLambertMaterial color="#ff7f8c" side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      ))}
    </>
  )
}

function Rain({ col }: { col: Colony }) {
  const S = useMemo(() => {
    const n = 500
    const p = new Float32Array(n * 6)
    for (let i = 0; i < n; i++) {
      const v = [Math.random(), Math.random(), Math.random()]
      p.set([...v, ...v], i * 6)
    }
    const e = Float32Array.from({ length: n * 2 }, (_, i) => i % 2)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aEnd', new THREE.BufferAttribute(e, 1))
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: { value: 0 }, uA: { value: 0 } },
      vertexShader: `uniform float uT; attribute float aEnd; varying float vA; void main() { float y = fract(position.y - uT * (1.5 + position.x * 0.4)); vec3 w = vec3((position.x - 0.5) * ${(W * 2.1).toFixed(1)}, y * 7.0 + aEnd * 0.45, (position.z - 0.5) * ${(D * 2.1).toFixed(1)}); vA = 0.4 + 0.6 * aEnd; gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0); }`,
      fragmentShader: 'uniform float uA; varying float vA; void main() { gl_FragColor = vec4(0.36, 0.52, 0.72, uA * vA); }',
    })
    return { g, m }
  }, [])
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30)
    S.m.uniforms.uT.value += dt
    const u = S.m.uniforms.uA
    u.value += ((col.rain > 0 ? 0.75 : 0) - u.value) * (1 - Math.exp(-dt * 3))
  })
  return <lineSegments geometry={S.g} material={S.m} frustumCulled={false} renderOrder={6} />
}

type Ui = { out: number; brought: number; line: string }

function World({ col, ctl, onUi, tags }: { col: Colony; ctl: Ctl; onUi: (u: Ui) => void; tags: React.RefObject<(HTMLButtonElement | null)[]> }) {
  const camera = useThree((s) => s.camera)
  useScreenWarmup()
  const S = useMemo(() => ({ ...dig(), dress: dressing(), mat: new THREE.MeshLambertMaterial({ vertexColors: true }), warm: 0, key: '', ray: new THREE.Raycaster(), inv: new THREE.Matrix4(), v: new THREE.Vector3(), said: 0, event: '', until: 0 }), [])
  const g = useRef<THREE.Group>(null)
  useFrame(({ size }, raw) => {
    // the colony has been busy for half a minute before anyone looks; a slice of that per frame while shaders compile
    if (S.warm < 1020) {
      const n = POSTER ? 1020 : 85
      for (let i = 0; i < n; i++) stepColony(col, 1 / 30)
      S.warm += n
    }
    if (!POSTER) stepColony(col, Math.min(raw, 1 / 30))
    if (ctl.click) {
      S.ray.setFromCamera(new THREE.Vector2(ctl.click.x, ctl.click.y), camera)
      ctl.click = null
      const r = S.ray.ray.clone().applyMatrix4(S.inv.copy(g.current!.matrixWorld).invert())
      const t = -r.origin.y / r.direction.y
      const p = r.at(t, S.v)
      if (Math.abs(p.x) < W && Math.abs(p.z) < D) {
        const ok = dropFood(col, p.x, p.z)
        S.event = ok ? '等侦察蚁撞见它' : col.rain > 0 ? '下雨呢，先别放' : '这里放不下，换个地方'
        S.until = col.now + 4
      }
    }
    if (col.found !== S.said) {
      S.said = col.found
      S.event = '找到了！带一口回去叫人'
      S.until = col.now + 4.5
    }
    const out = col.ants.filter((a) => !a.under).length
    const line = col.rain > 0 ? (col.shut > 0.9 ? '人齐了，用石子堵上门' : '下雨了，都往家跑') : col.now < S.until ? S.event : `${out} 只在外面忙`
    const ui = { out, brought: col.brought, line }
    const key = `${line}|${col.brought}`
    if (key !== S.key) {
      S.key = key
      onUi(ui)
    }
    // names of the rooms follow the picture
    ;(Object.keys(ROOM_NAME) as Room[]).forEach((k, i) => {
      const el = tags.current![i]
      if (!el) return
      const n = NODES[k]
      S.v.set(n.x, n.y + n.h! + 0.26, D).applyMatrix4(g.current!.matrixWorld).project(camera)
      el.style.transform = `translate(${((S.v.x + 1) / 2) * size.width}px, ${((1 - S.v.y) / 2) * size.height}px) translate(-50%, -50%)`
    })
  }, -1)
  return (
    <>
      <hemisphereLight args={['#ffffff', '#e2c9a4', 1.85]} />
      <directionalLight position={[2, 15, 13]} intensity={1.75} color="#fff2dc" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={9} shadow-camera-bottom={-12} shadow-camera-far={44} shadow-bias={-0.0005} shadow-normalBias={0.03} shadow-radius={3} />
      <group ref={g} rotation-y={TURN}>
        <mesh geometry={S.face} material={S.mat} receiveShadow />
        <mesh geometry={S.top} material={S.mat} receiveShadow castShadow />
        <mesh geometry={S.side} material={S.mat} receiveShadow />
        <mesh geometry={S.dress} material={S.mat} castShadow receiveShadow />
        <Colony3D col={col} />
        <Rain col={col} />
      </group>
    </>
  )
}

export default function AntColony() {
  const col = useMemo(() => createColony(ANTS), [])
  const ctl = useMemo<Ctl>(() => ({ click: null }), [])
  const [ui, setUi] = useState<Ui>({ out: 0, brought: 0, line: '' })
  const [room, setRoom] = useState<Room | null>(null)
  const [wet, setWet] = useState(false)
  const tags = useRef<(HTMLButtonElement | null)[]>([])
  useEffect(() => {
    if (!wet) return
    const id = setTimeout(() => setWet(false), 13000)
    return () => clearTimeout(id)
  }, [wet])
  return (
    <div
      className={`stage antc${wet ? ' antc-wet' : ''}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return
        setRoom(null)
        ctl.click = { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 }
      }}
    >
      <style>{css}</style>
      <div className="antc-sky" />
      <Canvas orthographic flat shadows="percentage" dpr={[1, 2]} camera={{ near: 0.1, far: 300 }} gl={{ antialias: true, alpha: true }}>
        <IsoRig fit={POSTER ? 20.2 : 21.4} mobileFit={16.8} mobileOffsetY={0.13} offset={[0.17, 0.025]} target={[0, POSTER ? -4.5 : -3.9, 0]} />
        <World col={col} ctl={ctl} onUi={setUi} tags={tags} />
      </Canvas>
      <div className="overlay">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}>
          <div className="scrim" />
          <h1>
            没人发号施令，
            <br />
            活儿都有人干
          </h1>
          <p className="antc-text">往草地上丢块吃的。第一只撞见它的蚂蚁会一路留下气味走回家，闻到的就跟着出来；吃完了，气味自己散掉。</p>
          <div className="antc-now">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={room ?? ui.line} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
                <b>{room ? ROOM_NAME[room][0] : ui.line}</b>
                <p>{room ? ROOM_NAME[room][1] : `今天搬回来 ${ui.brought} 口粮食`}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
        {!POSTER &&
          (Object.keys(ROOM_NAME) as Room[]).map((k, i) => (
            <button key={k} ref={(e) => void (tags.current[i] = e)} className="antc-tag" aria-pressed={room === k} onClick={() => setRoom((r) => (r === k ? null : k))}>
              {ROOM_NAME[k][0]}
            </button>
          ))}
        <div className="dock">
          <button
            className="seg"
            onClick={() => {
              setRoom(null)
              for (let t = 0; t < 20; t++) if (dropFood(col, (Math.random() * 2 - 1) * (W - 1), (Math.random() * 2 - 1) * (D - 0.9))) break
            }}
          >
            <span>丢块吃的</span>
          </button>
          <span className="dock-sep" />
          <button
            className="seg"
            disabled={wet}
            onClick={() => {
              setRoom(null)
              col.rain = 13
              setWet(true)
            }}
          >
            <span>下场雨</span>
          </button>
        </div>
        <p className="hint">点草地丢食物 · 点名字看房间</p>
      </div>
    </div>
  )
}

const css = `
.antc { background: linear-gradient(180deg, #fbf2dc 0%, #f6e6c8 60%, #f0dab6 100%); --soft-bg: #f8ebd0; cursor: pointer; }
.antc-wet { --soft-bg: #d9dad2; }
.antc .hint { padding: 6px 11px; margin: 0; border-radius: 999px; background: color-mix(in srgb, var(--soft-bg) 84%, transparent); }
.antc-sky { position: absolute; inset: 0; background: linear-gradient(180deg, #cbd8e2 0%, #dfdfd6 60%, #e2d3b8 100%); opacity: 0; transition: opacity 1.2s; }
.antc-wet .antc-sky { opacity: 1; }
.antc canvas { display: block; }
.antc .hero-copy { width: min(400px, calc(100% - 48px)); pointer-events: none; }
.antc .hero-copy h1 { font-size: clamp(34px, 3.7vw, 52px); }
.antc-now { min-height: 72px; margin-top: 26px; }
.antc-now b { font: 600 19px/1.3 var(--display); }
.antc-now p { margin-top: 5px; font-size: 14px; font-variant-numeric: tabular-nums; }
.antc-tag { position: absolute; left: 0; top: 0; padding: 5px 9px; border: 0; border-radius: 999px; background: rgba(66,38,22,.78); color: #fff4dc; font: 500 12px/1 var(--sans); cursor: pointer; white-space: nowrap; transition: background .2s; }
.antc-tag:hover, .antc-tag[aria-pressed='true'] { background: #2c1810; }
.antc-tag:focus-visible { outline: 2px solid #fff4dc; outline-offset: 1px; }
.antc .seg:disabled { opacity: .45; }
@media (max-width: 760px) {
  .antc .hero-copy h1 { font-size: 26px; }
  .antc-text { display: none; }
  .antc-now { margin-top: 12px; min-height: 54px; }
  .antc-tag { font-size: 11px; padding: 4px 7px; }
}
`
