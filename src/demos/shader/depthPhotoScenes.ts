import * as THREE from 'three'
import { D, FLOOR, H, Kit, W, buildLoco, buildTown, buildWagon, paperTexture, rnd } from '../lab/shopWindowSet'

/** the sample "photographs": small sets, shot once each into a flat picture and a depth map, then thrown away */
export type Shot = { color: THREE.WebGLRenderTarget; depth: THREE.WebGLRenderTarget; read: Float32Array; focus: number }
export const SHOT = { w: 1920, h: 1200, dw: 960, dh: 600 }
type Set = { scene: THREE.Scene; cam: THREE.PerspectiveCamera; near: number; far: number; focus: number }

const std = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, ...o })
const lit = (k = 1.25) => {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  m.color.setScalar(k)
  return m
}
function put(s: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, cast = true) {
  const o = new THREE.Mesh(g, m)
  o.castShadow = cast
  o.receiveShadow = cast
  s.add(o)
  return o
}
function sun(s: THREE.Scene, color: string, k: number, p: [number, number, number], r: number) {
  const l = new THREE.DirectionalLight(color, k)
  l.position.set(...p)
  l.castShadow = true
  l.shadow.mapSize.set(2048, 2048)
  Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: 40 })
  l.shadow.normalBias = 0.02
  l.shadow.radius = 4
  s.add(l)
  return l
}
const cam = (fov: number, p: [number, number, number], t: [number, number, number]) => {
  const c = new THREE.PerspectiveCamera(fov, SHOT.w / SHOT.h, 0.1, 80)
  c.position.set(...p)
  c.lookAt(...t)
  c.updateMatrixWorld()
  return c
}

function town(): Set {
  const s = new THREE.Scene()
  const T = buildTown()
  put(s, T.solid, std())
  put(s, T.lit, lit(1.3), false)
  const sky = put(s, new THREE.PlaneGeometry(W * 2.2, H * 1.9), new THREE.MeshBasicMaterial({ map: paperTexture('sky') }), false)
  sky.position.set(0, 1.4, -D - 1.5)
  const L = [buildLoco(), buildWagon(0), buildWagon(1)]
  // the train is just coming round the near bend
  L.forEach((c, i) => {
    const a = 1.02 + i * 0.315
    const g = new THREE.Group()
    g.position.set(Math.cos(a) * 2.95, FLOOR + 0.06, -0.95 + Math.sin(a) * 2.75)
    g.rotation.y = Math.atan2(-2.75 * Math.cos(a), -2.95 * Math.sin(a)) + Math.PI
    put(g, c.solid, std())
    if (c.lit) put(g, c.lit, lit(1.4), false)
    s.add(g)
  })
  s.add(new THREE.HemisphereLight('#aab6ff', '#a06a78', 0.9))
  sun(s, '#ffd9ae', 1.5, [-5, 7, 6], 7)
  for (const [x, z] of [[-1.95, -0.35], [2.05, -0.3], [-0.75, -1.05]]) {
    const p = new THREE.PointLight('#ffb866', 3.2, 3.4, 1.6)
    p.position.set(x, FLOOR + 1, z)
    s.add(p)
  }
  return { scene: s, cam: cam(36, [0.45, FLOOR + 1.02, 4.15], [0.05, FLOOR + 0.78, -1.6]), near: 2.0, far: 11, focus: 0.62 }
}

function alley(): Set {
  const s = new THREE.Scene()
  s.background = new THREE.Color('#1b2146')
  s.fog = new THREE.Fog('#2a2a5e', 6, 34)
  const k = new Kit()
  const e = new Kit()
  const r = rnd(17)
  // paving, one slab at a time
  for (let i = -3; i < 26; i++)
    for (let j = -1; j < 6; j++) {
      const v = 0.8 + r() * 0.35
      const c = new THREE.Color('#4a4f74').multiplyScalar(v)
      k.at(0, 0, 0).box(0.78, 0.1, 1.12, `#${c.getHexString()}`, (j - 2) * 0.82 + (i % 2) * 0.2 - 0.1, -0.05 + r() * 0.012, 1 - i * 1.18)
    }
  for (const d of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const z = 0.4 - i * 3.3
      const h = 3 + r() * 1.2
      const wood = ['#6d3f30', '#7c4a35', '#5a3a3c'][Math.floor(r() * 3)]
      k.at(d * 2.3, 0, z)
      k.box(0.5, h, 3.2, ['#c9b8a0', '#b7a79a', '#cdbfae'][i % 3], d * 0.35, h / 2, 0)
      k.box(0.12, 2.1, 2.7, wood, d * 0.04, 1.05, 0)
      for (let q = 0; q < 4; q++) {
        const zz = -1.02 + q * 0.68
        e.at(d * 2.3, 0, z).box(0.03, 1.12, 0.52, r() < 0.7 ? '#ffb95e' : '#6b4a5c', -d * 0.03, 1.36, zz)
        for (let g = 0; g < 4; g++) k.box(0.05, 1.12, 0.025, wood, -d * 0.045, 1.36, zz - 0.2 + g * 0.133)
        for (let g = 0; g < 3; g++) k.box(0.05, 0.025, 0.54, wood, -d * 0.045, 0.98 + g * 0.36, zz)
      }
      // eaves with tiles
      k.box(1.5, 0.08, 3.36, '#2e3350', -d * 0.18, 2.62, 0, [0, 0, d * 0.34])
      for (let q = 0; q < 14; q++) k.cyl(0.05, 0.05, 1.5, '#3b4166', -d * 0.18, 2.68, -1.56 + q * 0.24, [0, 0, Math.PI / 2 + d * 0.34], 8)
      k.box(0.3, 0.1, 3.3, '#8a4a34', -d * 0.5, 2.3, 0)
      k.box(0.5, 0.16, 2.6, '#777a96', -d * 0.42, 0.08, 0)
    }
  const lantern = (x: number, y: number, z: number, q: number) => {
    e.at(x, y, z, r() * 3, q)
    k.at(x, y, z, 0, q)
    e.ball(0.27, '#ff4a2a', 0, 0, 0, [1, 0.84, 1])
    for (let i = 0; i < 10; i++) k.add(new THREE.TorusGeometry(0.272, 0.007, 4, 28, Math.PI), '#c42a1a', { r: [0, (i / 10) * Math.PI * 2, Math.PI / 2], s: [0.84, 1, 1] })
    k.cyl(0.12, 0.12, 0.06, '#e8b04a', 0, 0.23, 0).cyl(0.12, 0.12, 0.06, '#e8b04a', 0, -0.23, 0).cyl(0.02, 0.045, 0.3, '#e8a23a', 0, -0.42, 0).cyl(0.006, 0.006, 1.2, '#2a2038', 0, 0.8, 0)
  }
  for (let i = 0; i < 12; i++) for (const d of [-1, 1]) lantern(d * (1.28 + (i % 2) * 0.1), 2.16 + (i % 2) * 0.1, 0.9 - i * 2.15, 0.92)
  for (const z of [-3.4, -8.2, -13, -18]) for (let i = 0; i < 5; i++) lantern((i - 2) * 0.62, 3.3 - (1 - Math.abs(i - 2) / 2) * 0.32, z, 0.62)
  lantern(-0.98, 1.98, 3.1, 1.05)
  // a cat waiting on the step, a barrel, some pots
  k.at(1.24, 0.16, 0.95, -0.7, 1)
  k.ball(0.17, '#f3ead9', 0, 0.17, 0, [0.9, 1.15, 1.1]).ball(0.12, '#f3ead9', 0, 0.42, 0.06).ball(0.08, '#e08a3c', 0.05, 0.27, -0.09).ball(0.07, '#e08a3c', -0.05, 0.49, 0.03)
  for (const d of [-1, 1]) k.cyl(0.002, 0.045, 0.09, d < 0 ? '#e08a3c' : '#f3ead9', d * 0.065, 0.54, 0.06, [0, 0, -d * 0.2], 6).ball(0.015, '#1b1626', d * 0.042, 0.44, 0.168).ball(0.045, '#f3ead9', d * 0.06, 0.03, 0.14)
  k.cyl(0.02, 0.03, 0.4, '#e08a3c', 0.16, 0.05, -0.12, [1.4, 0, 0.7], 8)
  k.at(-1.5, 0.12, 0.2).cyl(0.23, 0.2, 0.56, '#7a4a34', 0, 0.28, 0).cyl(0.235, 0.235, 0.05, '#2f2b3e', 0, 0.44, 0).cyl(0.21, 0.21, 0.05, '#2f2b3e', 0, 0.1, 0)
  for (const [x, z, c] of [[-1.5, -1.0, '#3a7f88'], [1.5, -0.9, '#b85a3c'], [1.52, -2.4, '#3a7f88']] as const) {
    k.at(x, 0.12, z).cyl(0.17, 0.11, 0.26, c, 0, 0.13, 0)
    for (let i = 0; i < 16; i++) k.ball(0.075, ['#3f7a5a', '#4f8f66', '#e46a7e'][i % 3], (r() - 0.5) * 0.34, 0.34 + r() * 0.26, (r() - 0.5) * 0.34)
  }
  put(s, k.done(), std({ roughness: 0.62 }))
  put(s, e.done(), lit(1.45), false)
  // light from the lanterns lying on wet stone: long additive streaks
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 256
  const g = c.getContext('2d', { willReadFrequently: true })!
  const a = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  a.addColorStop(0, 'rgba(255,120,60,.85)')
  a.addColorStop(1, 'rgba(255,60,20,0)')
  g.setTransform(1, 0, 0, 4, 0, 0)
  g.fillStyle = a
  g.fillRect(0, 0, 64, 64)
  const streak = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  for (let i = 0; i < 10; i++)
    for (const d of [-1, 1]) {
      const m = put(s, new THREE.PlaneGeometry(0.7, 2.3), streak, false)
      m.rotation.x = -Math.PI / 2
      m.position.set(d * 0.95, 0.025, 1.3 - i * 2.15)
      m.userData.noDepth = true
    }
  s.add(new THREE.HemisphereLight('#7f8cff', '#7a4a5a', 0.95))
  sun(s, '#8fa4ff', 0.7, [3, 9, 4], 12)
  for (const [x, z, q] of [[-0.9, 2.2, 5], [1.1, 0.2, 7], [-1.1, -3.6, 9], [1.1, -8, 11], [-1, -14, 12]]) {
    const p = new THREE.PointLight('#ff8a4a', q, 8, 1.5)
    p.position.set(x, 1.85, z)
    s.add(p)
  }
  return { scene: s, cam: cam(44, [0.05, 1.12, 4.6], [0.02, 1.3, -4]), near: 1.45, far: 30, focus: 0.36 }
}

function fruit(): Set {
  const s = new THREE.Scene()
  s.background = new THREE.Color('#39463f')
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d', { willReadFrequently: true })!
  const r = rnd(8)
  for (let i = 0; i < 6; i++) {
    g.fillStyle = ['#8f5a38', '#9a6340', '#845231'][i % 3]
    g.fillRect(0, i * 171, 1024, 171)
    for (let j = 0; j < 90; j++) {
      g.strokeStyle = `rgba(${r() < 0.5 ? '60,30,14' : '205,150,100'},${0.05 + r() * 0.13})`
      g.lineWidth = 0.6 + r() * 2.4
      const y = i * 171 + r() * 171
      const a = (r() - 0.5) * 16
      g.beginPath()
      g.moveTo(0, y)
      g.bezierCurveTo(340, y + a, 680, y - a, 1024, y + a * 0.4)
      g.stroke()
    }
    g.fillStyle = 'rgba(30,14,6,.75)'
    g.fillRect(0, i * 171, 1024, 3)
  }
  const wood = new THREE.CanvasTexture(c)
  wood.colorSpace = THREE.SRGBColorSpace
  wood.anisotropy = 8
  const table = put(s, new THREE.BoxGeometry(9, 0.2, 5.4), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.46 }))
  table.position.set(0, -0.1, -0.4)
  const wall = put(s, new THREE.PlaneGeometry(24, 12), new THREE.MeshStandardMaterial({ color: '#7d9584', roughness: 0.95 }))
  wall.position.set(0, 2, -4.6)
  const k = new Kit()
  const shiny = new Kit()
  const lathe = (p: [number, number][], n = 40) => new THREE.LatheGeometry(new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(48), n)
  // bowl heaped with oranges
  const bowl = lathe([[0.02, 0.03], [0.34, 0.02], [0.4, 0.06], [0.78, 0.36], [0.96, 0.56], [0.93, 0.57], [0.7, 0.36], [0.3, 0.12], [0.0, 0.1]])
  const bm = put(s, bowl, new THREE.MeshPhysicalMaterial({ color: '#2f6f8c', roughness: 0.22, clearcoat: 1, side: THREE.DoubleSide }))
  bm.position.set(-0.35, 0, -0.75)
  const orange = (x: number, y: number, z: number, q: number) => k.at(x, y, z, r() * 6, q).ball(0.29, '#f08a24').cyl(0.03, 0.04, 0.02, '#5c7a34', 0, 0.285, 0, [r() * 0.4, 0, r() * 0.4], 6)
  for (const [x, y, z] of [[-0.72, 0.58, -0.72], [-0.12, 0.57, -0.95], [-0.36, 0.6, -0.36], [0.08, 0.6, -0.48], [-0.5, 0.62, -1.14], [-0.34, 0.98, -0.76]]) orange(x, y, z, 1)
  orange(1.02, 0.28, 0.1, 0.98)
  orange(0.62, 0.27, 0.68, 0.94)
  // lemon, and pears with their stalks
  k.at(-1.42, 0.2, 0.55, 0.5).ball(0.21, '#f6cf3e', 0, 0, 0, [1.3, 1, 1]).ball(0.05, '#f6cf3e', 0.27, 0, 0)
  k.at(-1.85, 0.2, 0.16, -0.7).ball(0.21, '#f3c833', 0, 0, 0, [1.3, 1, 1]).ball(0.05, '#f3c833', 0.27, 0, 0)
  const pear = lathe([[0.0, 0.0], [0.2, 0.02], [0.32, 0.2], [0.27, 0.42], [0.15, 0.62], [0.1, 0.72], [0.0, 0.76]])
  k.at(1.72, 0, -0.62, 0.3).add(pear, '#b7bf4a').cyl(0.014, 0.02, 0.2, '#5a3a22', 0.02, 0.84, 0, [0, 0, -0.25], 6)
  k.at(2.22, 0, -0.98, 1).add(pear, '#c9a544', { r: [0, 0, 0.06] }).cyl(0.014, 0.02, 0.2, '#5a3a22', -0.03, 0.84, 0, [0, 0, 0.2], 6)
  // grapes spilling towards the lens
  for (let i = 0; i < 46; i++) {
    const t = r()
    shiny.at(-0.62 + t * 1.0 + (r() - 0.5) * 0.12, 0.1 + r() * 0.2 * (1.2 - t), 1.42 - t * 0.35 + (r() - 0.5) * 0.4 * (1.2 - t)).ball(0.098, ['#5b2a66', '#7a3a7a', '#46224f'][i % 3])
  }
  k.at(0, 0, 0).cyl(0.012, 0.016, 0.5, '#6b7a3a', -0.78, 0.34, 1.34, [0.2, 0, 1.0], 6)
  // jug with branches of blossom
  const jug = put(s, lathe([[0.0, 0.0], [0.36, 0.01], [0.52, 0.3], [0.5, 0.66], [0.26, 1.02], [0.22, 1.24], [0.31, 1.4], [0.28, 1.4], [0.18, 1.22], [0.0, 1.1]]), new THREE.MeshPhysicalMaterial({ color: '#efe6d4', roughness: 0.3, clearcoat: 0.7, side: THREE.DoubleSide }))
  jug.position.set(1.12, 0, -1.7)
  for (let b = 0; b < 7; b++) {
    const a = -1.0 + b * 0.36
    const len = 1.3 + r() * 0.8
    const pts = [0, 0.35, 0.7, 1].map((t) => new THREE.Vector3(1.12 + Math.sin(a) * len * t * (0.4 + t * 0.6), 1.2 + Math.cos(a) * len * t, -1.7 + (r() - 0.5) * 0.5 * t))
    const cv = new THREE.CatmullRomCurve3(pts)
    k.at(0, 0, 0).add(new THREE.TubeGeometry(cv, 16, 0.018, 5), '#5a4030')
    for (let i = 0; i < 15; i++) {
      const p = cv.getPoint(0.25 + (i / 15) * 0.75)
      k.at(p.x + (r() - 0.5) * 0.2, p.y + (r() - 0.5) * 0.2, p.z + (r() - 0.5) * 0.24, r() * 6, 0.7 + r() * 0.5)
      for (let q = 0; q < 5; q++) k.ball(0.055, r() < 0.6 ? '#fff3f2' : '#f7bcc8', Math.cos((q / 5) * 6.283) * 0.056, 0, Math.sin((q / 5) * 6.283) * 0.056, [1, 0.45, 1])
      k.ball(0.026, '#f3c24a', 0, 0.02, 0)
    }
  }
  // books behind, a knife by the front edge
  k.at(-2.35, 0, -1.7, 0.22).box(1.5, 0.22, 1.05, '#a8452f', 0, 0.11, 0).box(1.42, 0.17, 1.02, '#efe3cb', 0.05, 0.11, 0.03).box(1.3, 0.2, 0.95, '#2f5d62', 0.05, 0.32, 0.02, [0, 0.2, 0])
  k.at(-2.4, 0.42, -1.7).cyl(0.1, 0.1, 0.72, '#f6ecd8', 0, 0.38, 0).cyl(0.22, 0.24, 0.04, '#c69a4a', 0, 0.02, 0).cyl(0.006, 0.006, 0.08, '#33261c', 0, 0.78, 0)
  const flame = put(s, new THREE.SphereGeometry(0.045, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffe9a8', toneMapped: false }), false)
  flame.scale.set(1, 2.1, 1)
  flame.position.set(-2.4, 1.3, -1.7)
  put(s, k.done(), std({ roughness: 0.52 }))
  put(s, shiny.done(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.8 }))
  s.add(new THREE.HemisphereLight('#dfeaf0', '#6a4a34', 0.75))
  const l = sun(s, '#ffe2b4', 3.6, [-6.5, 5.2, 3.4], 6)
  l.shadow.radius = 6
  // the window bars that throw a cross onto the wall
  for (const [w, h, x, y] of [[0.1, 5, 0, 0], [5, 0.1, 0, 0.6], [0.5, 6, -1.7, 0], [0.5, 6, 1.7, 0], [5, 0.7, 0, 2.3]]) {
    const b = put(s, new THREE.BoxGeometry(w, h, 0.08), new THREE.MeshBasicMaterial())
    b.receiveShadow = false
    const f = new THREE.Vector3(-6.5, 5.2, 3.4).normalize()
    b.lookAt(f)
    b.position.copy(f).multiplyScalar(6.4).add(new THREE.Vector3(x, y, 0).applyQuaternion(b.quaternion))
  }
  const p = new THREE.PointLight('#ffb866', 1.6, 4, 1.6)
  p.position.set(-2.4, 1.35, -1.6)
  s.add(p)
  return { scene: s, cam: cam(32, [0.05, 1.5, 6.1], [0.02, 0.8, -0.5]), near: 4.1, far: 12.5, focus: 0.62 }
}

const SETS = { town, alley, fruit }
export type SetName = keyof typeof SETS

export async function shoot(gl: THREE.WebGLRenderer, name: SetName): Promise<Shot> {
  const { scene, cam: c, near, far, focus } = SETS[name]()
  const color = new THREE.WebGLRenderTarget(SHOT.w, SHOT.h, { samples: 4, type: THREE.HalfFloatType, generateMipmaps: false })
  const depth = new THREE.WebGLRenderTarget(SHOT.dw, SHOT.dh, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  const keep = { rt: gl.getRenderTarget(), shadow: gl.shadowMap.enabled }
  gl.shadowMap.enabled = true
  gl.shadowMap.type = THREE.PCFShadowMap
  gl.setRenderTarget(color)
  const job = gl.compileAsync(scene, c)
  gl.setRenderTarget(keep.rt)
  await job
  const old = gl.getRenderTarget()
  gl.setRenderTarget(color)
  gl.clear()
  gl.render(scene, c)
  // depth as disparity (1/z): that is what sideways shift is proportional to
  scene.overrideMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uN: { value: near }, uF: { value: far } },
    vertexShader: 'varying float vZ; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vZ = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: 'uniform float uN, uF; varying float vZ; void main() { gl_FragColor = vec4(vec3(clamp((1.0 / vZ - 1.0 / uF) / (1.0 / uN - 1.0 / uF), 0.0, 1.0)), 1.0); }',
  })
  scene.traverse((o) => o.userData.noDepth && (o.visible = false))
  scene.background = new THREE.Color(0)
  gl.setRenderTarget(depth)
  gl.clear()
  gl.render(scene, c)
  const buf = new Float32Array(SHOT.dw * SHOT.dh * 4)
  await gl.readRenderTargetPixelsAsync(depth, 0, 0, SHOT.dw, SHOT.dh, buf)
  gl.setRenderTarget(old)
  const read = new Float32Array(SHOT.dw * SHOT.dh)
  for (let i = 0; i < read.length; i++) read[i] = buf[i * 4]
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.geometry.dispose()
    ;(m.material as THREE.Material).dispose()
  })
  return { color, depth, read, focus }
}
