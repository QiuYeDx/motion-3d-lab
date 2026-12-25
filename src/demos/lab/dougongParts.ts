import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/*
 * One bracket set in the Song manner, measured in fen (分): an arm is 15 high and 10 wide, a block's bed lifts the next
 * arm by 6. Arms crossing at the same height are half-lapped: the one running out (z) is notched from above, the one
 * running along the wall (x) from below, so everything can be laid in from the top, layer by layer.
 */

export const FEN = 0.037
export type Kind = 'ludou' | 'huagong' | 'nidao' | 'guazi' | 'mangong' | 'linggong' | 'shuatou' | 'sandou' | 'jiaohu' | 'fang'
export const NAMES: Record<Kind, { zh: string; note: string }> = {
  ludou: { zh: '栌斗', note: '最底下的大斗，坐在柱头上，整朵斗拱的重量都落在它身上' },
  huagong: { zh: '华拱', note: '朝屋外伸出去的拱，一跳接一跳，把屋檐挑得更远' },
  nidao: { zh: '泥道拱', note: '顺着墙的第一层拱，和华拱十字咬合' },
  guazi: { zh: '瓜子拱', note: '架在华拱跳头上的短拱，长得像一粒瓜子' },
  mangong: { zh: '慢拱', note: '比瓜子拱长一截，压在它上面，把力摊得更开' },
  linggong: { zh: '令拱', note: '最外一跳上的拱，直接托着檐下的枋' },
  shuatou: { zh: '耍头', note: '最上面一根出挑的木头，端头削成蚂蚱头的样子' },
  sandou: { zh: '散斗', note: '拱两端的小斗，一面开槽，像小垫块一样接住上一层' },
  jiaohu: { zh: '交互斗', note: '十字开槽的小斗，两个方向的拱在这里相会' },
  fang: { zh: '枋', note: '通长的横木，把一朵朵斗拱连成一圈' },
}
export type Piece = { kind: Kind; geo: THREE.BufferGeometry; trim?: THREE.BufferGeometry; pos: [number, number, number]; turn: boolean; order: number; tone: 'arm' | 'dou' | 'beam' }
export const LAYERS = 11

type P = [number, number]
/** side view of an arm: curved-up ends, notches where others cross; `k` insets the outline for the painted panel */
function armProfile(len: number, notches: number[], from: 'top' | 'bottom', end: 'curve' | 'flat' | 'head', k = 0): THREE.Shape {
  const h = len / 2 - k
  const y0 = k
  const y1 = 15 - k
  const w = 5 + k
  const mid = 7.5
  const top: P[] = []
  const bottom: P[] = []
  for (const n of [...notches].sort((a, b) => a - b)) {
    const cut: P[] = from === 'top' ? [[n - w, y1], [n - w, mid - k], [n + w, mid - k], [n + w, y1]] : [[n - w, y0], [n - w, mid + k], [n + w, mid + k], [n + w, y0]]
    ;(from === 'top' ? top : bottom).push(...cut)
  }
  // 卷杀: the underside of the end is cut in four facets
  const curve = (s: 1 | -1): P[] => {
    if (end === 'flat') return [[s * h, y0], [s * h, y1]]
    if (end === 'head') return [[s * (h - 26), y0], [s * (h - 17), y0 + 4.5], [s * (h - 13), y0 + 3.5], [s * h, y0 + 9], [s * (h - 3), y1 - 1], [s * (h - 16), y1]]
    return Array.from({ length: 5 }, (_, i): P => {
      const a = (i / 4) * (Math.PI / 2)
      return [s * (h - 15 + 15 * Math.sin(a)), y0 + (9 - k) * (1 - Math.cos(a))]
    }).concat([[s * h, y1]])
  }
  const pts: P[] = [...bottom, ...curve(1), ...top.reverse(), ...curve(-1).reverse()]
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * FEN, y * FEN)))
}
function arm(len: number, notches: number[], from: 'top' | 'bottom', end: 'curve' | 'flat' | 'head' = 'curve') {
  const bev = 0.35 * FEN
  const geo = new THREE.ExtrudeGeometry(armProfile(len, notches, from, end, 0.35), { depth: 10 * FEN - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 1 }).translate(0, 0, -5 * FEN + bev)
  const trim = new THREE.ExtrudeGeometry(armProfile(len, notches, from, end, 1.7), { depth: 10.16 * FEN, bevelEnabled: false }).translate(0, 0, -5.08 * FEN)
  return { geo, trim }
}

/** a block: hollowed-out foot, a flat band, and ears left standing round the slot */
function dou(w: number, h: number, cross: boolean) {
  const qi = h * 0.4
  const ping = h * 0.2
  const f = FEN
  const foot = new THREE.BufferGeometry()
  const ring: [number, number][] = Array.from({ length: 6 }, (_, i) => {
    const t = i / 5
    return [(w / 2) * (0.76 + 0.24 * Math.pow(t, 2.2)), qi * t]
  })
  ring.push([w / 2, qi + ping])
  const pos: number[] = []
  const corner = (r: number, i: number) => [[-r, r], [r, r], [r, -r], [-r, -r]][i % 4]
  for (let k = 0; k < ring.length - 1; k++)
    for (let s = 0; s < 4; s++) {
      const [r0, y0] = ring[k]
      const [r1, y1] = ring[k + 1]
      const a = corner(r0, s)
      const b = corner(r0, s + 1)
      const c = corner(r1, s + 1)
      const d = corner(r1, s)
      pos.push(a[0], y0, a[1], b[0], y0, b[1], c[0], y1, c[1], a[0], y0, a[1], c[0], y1, c[1], d[0], y1, d[1])
    }
  const lid = (r: number, y: number, up: boolean) => {
    const c = [0, 1, 2, 3].map((i) => corner(r, i))
    for (const [i, j, k] of up ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) pos.push(c[i][0], y, c[i][1], c[j][0], y, c[j][1], c[k][0], y, c[k][1])
  }
  lid(ring[0][0], 0, false)
  lid(w / 2, qi + ping, true)
  foot.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v) => v * f), 3))
  foot.computeVertexNormals()
  const parts = [foot]
  const er = h * 0.4
  const t = (w - 10.4) / 2
  const box = (sx: number, sz: number, x: number, z: number) => {
    const g = new THREE.BoxGeometry(sx * f, er * f, sz * f).toNonIndexed().translate(x * f, (qi + ping + er / 2) * f, z * f)
    g.deleteAttribute('uv')
    parts.push(g)
  }
  const o = w / 2 - t / 2
  if (cross) for (const x of [-o, o]) for (const z of [-o, o]) box(t, t, x, z)
  else for (const z of [-o, o]) box(w, t, 0, z)
  const g = mergeGeometries(parts)!
  // planks have a grain: map it by position
  const p = g.attributes.position
  g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [p.getX(i) + p.getZ(i), p.getY(i)]).flat(), 2))
  return g
}

export function buildDougong(): Piece[] {
  const out: Piece[] = []
  const at = (x: number, y: number, z: number): [number, number, number] => [x * FEN, y * FEN, z * FEN]
  const D = { big: dou(32, 20, true), x: dou(16, 10, false), cross: dou(16, 10, true) }
  const A = { hua1: arm(74, [0], 'top'), nidao: arm(62, [0], 'bottom'), hua2: arm(134, [-30, 0, 30], 'top'), man: arm(92, [0], 'bottom'), guazi: arm(62, [0], 'bottom'), ling: arm(72, [0], 'bottom'), shua: arm(178, [-60, -30, 0, 30, 60], 'top', 'head'), beam3: arm(158, [0], 'bottom', 'flat'), beam4: arm(158, [], 'top', 'flat') }
  const put = (kind: Kind, a: { geo: THREE.BufferGeometry; trim: THREE.BufferGeometry }, x: number, y: number, z: number, turn: boolean, order: number, tone: Piece['tone'] = 'arm') => out.push({ kind, geo: a.geo, trim: a.trim, pos: at(x, y, z), turn, order, tone })
  const block = (x: number, y: number, z: number, cross: boolean, order: number) => out.push({ kind: cross ? 'jiaohu' : 'sandou', geo: cross ? D.cross : D.x, pos: at(x, y, z), turn: false, order, tone: 'dou' })
  out.push({ kind: 'ludou', geo: D.big, pos: at(0, 0, 0), turn: false, order: 0, tone: 'dou' })
  // first jump
  put('huagong', A.hua1, 0, 12, 0, true, 1)
  put('nidao', A.nidao, 0, 12, 0, false, 2)
  block(0, 27, 0, true, 3)
  for (const s of [-1, 1]) {
    block(s * 24, 27, 0, false, 3)
    block(0, 27, s * 30, true, 3)
  }
  // second jump
  put('huagong', A.hua2, 0, 33, 0, true, 4)
  put('mangong', A.man, 0, 33, 0, false, 5)
  block(0, 48, 0, true, 6)
  for (const s of [-1, 1]) {
    put('guazi', A.guazi, 0, 33, s * 30, false, 5)
    block(s * 38, 48, 0, false, 6)
    block(0, 48, s * 30, true, 6)
    block(0, 48, s * 60, true, 6)
    for (const x of [-24, 24]) block(x, 48, s * 30, false, 6)
  }
  // top: the locust-head beam and the arms and ties it holds together
  put('shuatou', A.shua, 0, 54, 0, true, 7)
  put('fang', A.beam3, 0, 54, 0, false, 8, 'beam')
  for (const x of [-60, 0, 60]) block(x, 69, 0, false, 9)
  for (const s of [-1, 1]) {
    put('mangong', A.man, 0, 54, s * 30, false, 8)
    put('linggong', A.ling, 0, 54, s * 60, false, 8)
    for (const x of [-38, 0, 38]) block(x, 69, s * 30, false, 9)
    for (const x of [-28, 0, 28]) block(x, 69, s * 60, false, 9)
  }
  for (const z of [-60, -30, 0, 30, 60]) put('fang', A.beam4, 0, 75, z, false, 10, 'beam')
  return out
}
