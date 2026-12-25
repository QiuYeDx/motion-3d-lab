import * as THREE from 'three'

/*
 * Paper parts of the pop-up book. Everything on a spread is flat and parallel to the standing page: x runs along the
 * spine, y up the page, `z` is how far in front of the standing page the part is glued. See PopupBook.tsx for how a
 * spread folds.
 */

export const PAGE_W = 5.4
export const PAGE_D = 3.5
const H = PAGE_W / 2 - 0.12
const T = 0.028

export type Move = 'sway' | 'bob' | 'drift' | 'spin' | 'rise'
export type Part = {
  geo: THREE.BufferGeometry
  color: string
  x?: number
  y?: number
  z: number
  move?: { kind: Move; amp: number; speed: number; phase?: number }
  /** height of the paper strip that holds it to the standing page, and its x */
  strut?: [number, number][]
}
export type Spread = { sky: [string, string]; floor: string; parts: Part[]; boat: { z: number; y: number; from: number; to: number; tilt: number } }

type P = [number, number]
const ex = (s: THREE.Shape | THREE.Shape[], d = T) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 24 })
const poly = (p: P[]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)))
const round = (p: P[]) => {
  const c = new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal')
  return new THREE.Shape(c.getPoints(p.length * 8).map((v) => new THREE.Vector2(v.x, v.y)))
}
const disc = (r: number) => new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2)
const move = (p: P[], x: number, y: number, s = 1): P[] => p.map(([a, b]) => [x + a * s, y + b * s])

/** a strip of land across the page whose top edge follows f */
function land(f: (x: number) => number, w = H, n = 90) {
  const p: P[] = [[-w, 0]]
  for (let i = 0; i <= n; i++) {
    const x = -w + (2 * w * i) / n
    p.push([x, Math.max(0.03, f(x))])
  }
  p.push([w, 0])
  return poly(p)
}
const peaks = (list: [number, number, number][]) => (x: number) => Math.max(0.05, ...list.map(([c, h, w]) => h - Math.abs(x - c) * (h / w)))
const hills = (a: number, b: number, k: number, ph: number) => (x: number) => a + b * Math.sin(x * k + ph) + b * 0.4 * Math.sin(x * k * 2.3 + ph * 1.7)
const scallop = (y: number, r: number, off = 0) => (x: number) => {
  const u = (((x + off) / (2 * r)) % 1 + 1) % 1
  return y + Math.sqrt(Math.max(0, r * r - (u * 2 * r - r) ** 2)) * 0.75
}
const pine = (x: number, h: number, w: number): P[] => [[x - w * 0.12, 0], [x - w * 0.12, h * 0.16], [x - w, h * 0.16], [x - w * 0.36, h * 0.46], [x - w * 0.72, h * 0.46], [x - w * 0.24, h * 0.74], [x - w * 0.46, h * 0.74], [x, h], [x + w * 0.46, h * 0.74], [x + w * 0.24, h * 0.74], [x + w * 0.72, h * 0.46], [x + w * 0.36, h * 0.46], [x + w, h * 0.16], [x + w * 0.12, h * 0.16], [x + w * 0.12, 0]]
const cloud = (s = 1) => round(move([[-0.62, 0], [-0.68, 0.16], [-0.46, 0.27], [-0.3, 0.46], [0.02, 0.5], [0.2, 0.36], [0.42, 0.36], [0.6, 0.2], [0.62, 0.02], [0, -0.04]], 0, 0, s))
const star = (r: number, n = 5, k = 0.45) => poly(Array.from({ length: n * 2 }, (_, i) => [Math.sin((i / n) * Math.PI) * (i % 2 ? r * k : r), Math.cos((i / n) * Math.PI) * (i % 2 ? r * k : r)] as P))
const hang = (x: number, y: number) => ex(poly([[x - 0.006, y], [x + 0.006, y], [x + 0.006, PAGE_D - 0.1], [x - 0.006, PAGE_D - 0.1]]), 0.006)

function sunburst(r: number) {
  const rays = star(r * 1.55, 16, 0.78)
  return { rays: ex(rays), face: ex(disc(r)) }
}
function tower(x: number, w: number, h: number, roof: 'flat' | 'gable' | 'dome' | 'step', cols: number, rows: number) {
  const a = x - w / 2
  const b = x + w / 2
  const top: P[] = roof === 'gable' ? [[b, h], [x, h + w * 0.7], [a, h]] : roof === 'dome' ? Array.from({ length: 13 }, (_, i) => [x + Math.cos((i / 12) * Math.PI) * (w / 2), h + Math.sin((i / 12) * Math.PI) * (w / 2)] as P) : roof === 'step' ? [[b, h], [b - w * 0.22, h], [b - w * 0.22, h + 0.16], [x + 0.03, h + 0.16], [x + 0.03, h + 0.42], [x - 0.03, h + 0.42], [x - 0.03, h + 0.16], [a + w * 0.22, h + 0.16], [a + w * 0.22, h], [a, h]] : [[b, h], [a, h]]
  const s = poly([[a, 0], [b, 0], ...top])
  const ww = (w * 0.62) / cols
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const cx = x + (c - (cols - 1) / 2) * (w / cols) * 0.82
      const cy = 0.28 + (r + 0.5) * ((h - 0.38) / rows)
      const k = Math.min(0.09, ((h - 0.38) / rows) * 0.3)
      const q = new THREE.Path()
      q.moveTo(cx - ww * 0.36, cy - k)
      q.lineTo(cx - ww * 0.36, cy + k)
      q.lineTo(cx + ww * 0.36, cy + k)
      q.lineTo(cx + ww * 0.36, cy - k)
      s.holes.push(q)
    }
  return s
}

/** the red paper boat, folded from one sheet */
export function boatParts() {
  return {
    hull: ex(poly([[-0.46, 0.2], [-0.27, 0], [0.27, 0], [0.46, 0.2]]), 0.05),
    sail: ex(poly([[-0.2, 0.19], [0.0, 0.52], [0.2, 0.19]]), 0.03),
    fold: ex(poly([[0.0, 0.52], [0.2, 0.19], [0.0, 0.19]]), 0.006),
  }
}

export function buildSpreads(): Spread[] {
  const sun = sunburst(0.42)
  const whale = round([[-0.95, 0.02], [-0.98, 0.3], [-0.7, 0.62], [-0.2, 0.74], [0.35, 0.6], [0.72, 0.36], [0.96, 0.5], [1.12, 0.86], [1.2, 0.62], [1.42, 0.62], [1.22, 0.36], [1.0, 0.1], [0.6, -0.1], [-0.5, -0.14]])
  const eye = new THREE.Path().absarc(-0.62, 0.32, 0.045, 0, Math.PI * 2)
  whale.holes.push(eye)
  const spout = [round([[0, 0], [-0.04, 0.3], [-0.2, 0.46], [-0.36, 0.36], [-0.3, 0.52], [-0.12, 0.6], [0, 0.5], [0.12, 0.6], [0.3, 0.52], [0.36, 0.36], [0.2, 0.46], [0.04, 0.3]])]
  const gull = round([[-0.3, 0.1], [-0.14, 0.17], [0, 0.04], [0.14, 0.17], [0.3, 0.1], [0.13, 0.09], [0, -0.04], [-0.13, 0.09]])
  const cabin = poly([[-0.3, 0], [0.3, 0], [0.3, 0.3], [0.38, 0.3], [0.17, 0.52], [0.17, 0.66], [0.08, 0.66], [0.08, 0.6], [0, 0.68], [-0.38, 0.3], [-0.3, 0.3]])
  const pane = new THREE.Path()
  pane.moveTo(-0.08, 0.1)
  pane.lineTo(-0.08, 0.28)
  pane.lineTo(0.08, 0.28)
  pane.lineTo(0.08, 0.1)
  cabin.holes.push(pane)
  const bridge = land((x) => 0.52 + 0.22 * Math.cos((x / H) * 1.45))
  for (const [c, r] of [[-1.7, 0.42], [0, 0.56], [1.7, 0.42]]) {
    const q = new THREE.Path()
    q.moveTo(c - r, 0.012)
    q.lineTo(c - r, 0.05)
    q.absarc(c, 0.05, r, Math.PI, 0, true)
    q.lineTo(c + r, 0.012)
    bridge.holes.push(q)
  }
  const moon = round([[0.1, -0.52], [-0.28, -0.44], [-0.5, -0.12], [-0.46, 0.24], [-0.2, 0.48], [0.12, 0.5], [-0.12, 0.26], [-0.16, -0.08], [-0.02, -0.36]])
  const ring = new THREE.Shape().absellipse(0, 0, 0.62, 0.17, 0, Math.PI * 2, false, 0.3)
  ring.holes.push(new THREE.Path().absellipse(0, 0, 0.5, 0.1, 0, Math.PI * 2, false, 0.3))
  const waves = (y: number, r: number, off: number) => ex(land(scallop(y, r, off), H - 0.16, 200))

  return [
    {
      sky: ['#fbe3c4', '#f3b891'],
      floor: '#7fa98e',
      parts: [
        { geo: sun.rays, color: '#fff0c9', x: 1.25, y: 2.45, z: 0.22, strut: [[2.45, 1.25]], move: { kind: 'spin', amp: 1, speed: 0.12 } },
        { geo: sun.face, color: '#f0803c', x: 1.25, y: 2.45, z: 0.3 },
        { geo: ex(land(peaks([[-1.7, 2.35, 1.5], [-0.35, 1.75, 1.2], [0.9, 2.0, 1.35], [2.2, 1.6, 1.1]]))), color: '#e2926c', z: 0.62, strut: [[1.2, -1.7], [1.1, 0.9]] },
        { geo: ex([poly([[-2.08, 1.755], [-1.7, 2.35], [-1.32, 1.755], [-1.5, 1.88], [-1.68, 1.7], [-1.88, 1.9]]), poly([[0.56, 1.5], [0.9, 2.0], [1.24, 1.5], [1.06, 1.6], [0.9, 1.44], [0.72, 1.62]])]), color: '#fff6ea', z: 0.66 },
        { geo: ex(land(peaks([[-2.4, 1.3, 1.2], [-0.95, 1.35, 1.05], [0.3, 1.0, 1.0], [1.7, 1.45, 1.3]]))), color: '#b8604a', z: 1.15, strut: [[0.7, -0.95], [0.7, 1.7]] },
        { geo: ex(cloud(0.8)), color: '#fffaf0', x: -0.7, y: 2.45, z: 0.85, strut: [[2.6, -0.7]], move: { kind: 'drift', amp: 0.22, speed: 0.35 } },
        { geo: ex([-2.3, -1.95, -1.55, -1.2, -0.8, 0.75, 1.1, 1.5, 1.85, 2.25].map((x, i) => poly(pine(x, 0.85 + 0.35 * Math.abs(Math.sin(i * 2.3)), 0.25)))), color: '#3f7566', z: 1.75, strut: [[0.3, -1.55], [0.3, 1.5]] },
        { geo: ex(cabin), color: '#fff3dc', x: 1.55, y: 0.24, z: 2.28 },
        { geo: ex(land(hills(0.3, 0.1, 1.5, 0.8))), color: '#2f5a50', z: 2.24, strut: [[0.2, -1.9]] },
        { geo: ex(land((x) => 0.17 + 0.42 * Math.max(0, Math.abs(x) - 1.35) ** 1.4)), color: '#24453f', z: 3.1 },
      ],
      boat: { z: 2.75, y: 0.06, from: -1.5, to: 0.5, tilt: 0.05 },
    },
    {
      sky: ['#dff1ec', '#9fd2d2'],
      floor: '#1f6076',
      parts: [
        { geo: ex(cloud(1.05)), color: '#ffffff', x: -1.45, y: 2.5, z: 0.35, strut: [[2.7, -1.45]], move: { kind: 'drift', amp: 0.18, speed: 0.3 } },
        { geo: ex(cloud(0.75)), color: '#f4fbf9', x: 1.5, y: 2.1, z: 0.55, strut: [[2.2, 1.5]], move: { kind: 'drift', amp: 0.2, speed: 0.4, phase: 2 } },
        { geo: ex([gull]), color: '#33566a', x: 0.2, y: 2.55, z: 0.9, strut: [[2.6, 0.2]], move: { kind: 'bob', amp: 0.07, speed: 1.6 } },
        { geo: ex([gull]), color: '#33566a', x: 0.85, y: 2.85, z: 0.7, strut: [[2.88, 0.85]], move: { kind: 'bob', amp: 0.06, speed: 1.9, phase: 1 } },
        { geo: waves(1.05, 0.24, 0), color: '#7fc4c6', z: 0.85, strut: [[0.8, -1.8], [0.8, 1.8]], move: { kind: 'sway', amp: 0.13, speed: 0.7 } },
        { geo: ex(whale), color: '#274766', x: 0.55, y: 0.62, z: 1.18, strut: [[0.9, 0.5]], move: { kind: 'rise', amp: 0.2, speed: 0.7 } },
        { geo: ex(spout), color: '#ffffff', x: 0.3, y: 1.36, z: 1.14, move: { kind: 'rise', amp: 0.2, speed: 0.7 } },
        { geo: waves(0.72, 0.27, 0.2), color: '#4aa3b0', z: 1.5, strut: [[0.55, -1.5]], move: { kind: 'sway', amp: 0.13, speed: 0.7, phase: 1.6 } },
        { geo: waves(0.46, 0.3, 0.1), color: '#2f8597', z: 2.05, strut: [[0.35, 1.6]], move: { kind: 'sway', amp: 0.13, speed: 0.7, phase: 3.1 } },
        { geo: waves(0.2, 0.33, 0.3), color: '#1f6a7f', z: 2.85, move: { kind: 'sway', amp: 0.13, speed: 0.7, phase: 4.6 } },
      ],
      boat: { z: 2.45, y: 0.44, from: -1.7, to: 0.2, tilt: 0.16 },
    },
    {
      sky: ['#ffd9a8', '#e98f7f'],
      floor: '#3d5a86',
      parts: [
        { geo: ex(disc(0.5)), color: '#fff1cf', x: -1.5, y: 1.95, z: 0.2, strut: [[1.95, -1.5]] },
        { geo: ex([tower(-2.1, 0.7, 1.5, 'flat', 3, 5), tower(-1.35, 0.55, 2.1, 'step', 2, 7), tower(-0.65, 0.75, 1.35, 'gable', 3, 4), tower(0.15, 0.6, 1.9, 'dome', 2, 6), tower(0.95, 0.8, 1.5, 'flat', 3, 5), tower(1.7, 0.5, 2.35, 'step', 2, 8), tower(2.25, 0.5, 1.4, 'gable', 2, 4)]), color: '#c86a72', z: 0.7, strut: [[1.1, -1.35], [1.1, 1.7]] },
        { geo: ex([tower(-2.2, 0.6, 1.1, 'gable', 2, 3), tower(-1.55, 0.6, 1.35, 'flat', 2, 4), tower(-0.9, 0.55, 0.95, 'gable', 2, 3), tower(-0.2, 0.7, 1.2, 'step', 3, 4), tower(0.6, 0.65, 1.0, 'dome', 2, 3), tower(1.3, 0.6, 1.4, 'gable', 2, 4), tower(2.0, 0.7, 1.0, 'flat', 3, 3)]), color: '#7d4668', z: 1.3, strut: [[0.7, -1.55], [0.7, 1.3]] },
        { geo: ex(bridge), color: '#f6e6cb', z: 1.95, strut: [[0.4, -2.3], [0.4, 2.3]] },
        { geo: ex([poly([[-2.1, 0], [-2.04, 0], [-2.04, 1.1], [-2.1, 1.1]]), round(move([[-0.13, 0], [-0.13, 0.2], [0, 0.27], [0.13, 0.2], [0.13, 0]], -2.07, 1.08)), poly([[2.04, 0], [2.1, 0], [2.1, 1.1], [2.04, 1.1]]), round(move([[-0.13, 0], [-0.13, 0.2], [0, 0.27], [0.13, 0.2], [0.13, 0]], 2.07, 1.08))]), color: '#2c2f52', z: 2.4 },
        { geo: waves(0.09, 0.22, 0), color: '#5679ab', z: 2.2, move: { kind: 'sway', amp: 0.1, speed: 0.6 } },
        { geo: waves(0.05, 0.24, 0.1), color: '#2f4a74', z: 3.0, move: { kind: 'sway', amp: 0.1, speed: 0.6, phase: 2 } },
      ],
      boat: { z: 2.62, y: 0.1, from: -1.2, to: 1.1, tilt: 0.05 },
    },
    {
      sky: ['#2c3873', '#161c42'],
      floor: '#222b5e',
      parts: [
        { geo: ex(moon), color: '#ffe7a8', x: -1.55, y: 2.35, z: 0.4, strut: [[2.35, -1.95]], move: { kind: 'bob', amp: 0.04, speed: 0.8 } },
        ...([[-0.55, 2.75, 0.14], [0.35, 2.25, 0.1], [0.95, 2.95, 0.12], [1.55, 2.05, 0.09], [2.25, 2.8, 0.15], [-2.3, 1.55, 0.1], [-0.85, 1.75, 0.09]] as [number, number, number][]).flatMap(([x, y, r], i): Part[] => [
          { geo: ex(star(r)), color: i % 3 ? '#fff6d8' : '#ffd166', x, y, z: 0.5 + (i % 4) * 0.3, move: { kind: 'spin', amp: 0.35, speed: 0.9, phase: i } },
          { geo: hang(x, y + r * 0.8), color: '#8c93c9', z: 0.51 + (i % 4) * 0.3 },
        ]),
        { geo: ex(disc(0.34)), color: '#ee8f6b', x: 1.45, y: 1.45, z: 0.95, strut: [[1.45, 1.45]] },
        { geo: ex(ring, 0.02), color: '#ffe0b5', x: 1.45, y: 1.45, z: 0.99 },
        { geo: ex(land((x) => scallop(0.62, 0.36, 0.1)(x) + 0.2 * Math.cos(x * 1.1))), color: '#5a5fb0', z: 1.35, strut: [[0.5, -1.5], [0.5, 1.6]], move: { kind: 'sway', amp: 0.07, speed: 0.4 } },
        { geo: ex(land((x) => scallop(0.4, 0.42, 0.3)(x) + 0.12 * Math.cos(x * 1.4 + 1))), color: '#8d8fd6', z: 1.95, strut: [[0.3, 0.6]], move: { kind: 'sway', amp: 0.07, speed: 0.4, phase: 2 } },
        { geo: ex(land((x) => scallop(0.12, 0.46, 0)(x) + 0.1 * Math.cos(x * 1.2 + 2))), color: '#d5d3f5', z: 2.85, move: { kind: 'sway', amp: 0.07, speed: 0.4, phase: 4 } },
      ],
      boat: { z: 2.35, y: 0.85, from: -1.4, to: 0.3, tilt: 0.24 },
    },
  ]
}
