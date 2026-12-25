/*
 * A cut stone is a convex solid, so a list of planes (n · x ≤ d) is all there is to it. Angles are the ones cutters
 * use, measured from the girdle plane.
 */

export type Plane = [number, number, number, number]
export type Cut = { id: string; label: string; note: string; planes: Plane[] }
const rad = Math.PI / 180
/** a facet facing azimuth az, tilted `tilt`° from horizontal; side +1 crown, −1 pavilion; passes through point p */
function facet(az: number, tilt: number, side: 1 | -1, p: [number, number, number]): Plane {
  const n: [number, number, number] = [Math.sin(tilt * rad) * Math.cos(az * rad), side * Math.cos(tilt * rad), Math.sin(tilt * rad) * Math.sin(az * rad)]
  return [...n, n[0] * p[0] + n[1] * p[1] + n[2] * p[2]]
}
const rim = (az: number, r: number, y: number): [number, number, number] => [Math.cos(az * rad) * r, y, Math.sin(az * rad) * r]

function brilliant(): Plane[] {
  const g = 0.025
  const out: Plane[] = []
  const crown = 34.5
  const top = g + (1 - 0.57) * Math.tan(crown * rad)
  out.push([0, 1, 0, top])
  for (let k = 0; k < 8; k++) {
    out.push(facet(k * 45, crown, 1, rim(k * 45, 1, g)))
    // stars: take the corner off between table and kite
    const c = 1 / Math.cos(22.5 * rad)
    const t = 0.34
    const r = (0.57 + (1 - 0.57) * t) * c
    out.push(facet(k * 45 + 22.5, 21.5, 1, rim(k * 45 + 22.5, r, top + (g - top) * t)))
    out.push(facet(k * 45, 40.75, -1, rim(k * 45, 1, -g)))
  }
  for (let k = 0; k < 16; k++) {
    const az = 11.25 + k * 22.5
    out.push(facet(az, 41.5, 1, rim(az, 1.0, g)))
    out.push(facet(az, 42.1, -1, rim(az, 1.0, -g)))
    out.push([Math.cos(az * rad), 0, Math.sin(az * rad), 1])
  }
  return out
}
function emerald(): Plane[] {
  const out: Plane[] = []
  const g = 0.03
  // eight sides: long, short, and the clipped corners
  const sides = Array.from({ length: 8 }, (_, k) => ({ az: k * 45, r: k % 4 === 0 ? 1.12 : k % 4 === 2 ? 0.82 : 1.09 }))
  const steps = (side: 1 | -1, list: [number, number][]) => {
    for (const { az, r } of sides) {
      let x = r
      let y = side * g
      for (const [tilt, run] of list) {
        out.push(facet(az, tilt, side, rim(az, x, y)))
        x -= run
        y += side * run * Math.tan(tilt * rad)
      }
    }
  }
  steps(1, [[52, 0.1], [42, 0.11], [30, 0.12]])
  steps(-1, [[56, 0.15], [47, 0.2], [39, 0.3]])
  const top = g + 0.1 * Math.tan(52 * rad) + 0.11 * Math.tan(42 * rad) + 0.12 * Math.tan(30 * rad)
  out.push([0, 1, 0, top])
  for (const { az, r } of sides) out.push([Math.cos(az * rad), 0, Math.sin(az * rad), r])
  return out
}
function rose(): Plane[] {
  // a dome of triangles over a flat back, made for candlelight
  const out: Plane[] = [[0, -1, 0, 0.2]]
  const dome = (az: number, tilt: number, k = 1): Plane => {
    const n: [number, number, number] = [Math.sin(tilt * rad) * Math.cos(az * rad), Math.cos(tilt * rad), Math.sin(tilt * rad) * Math.sin(az * rad)]
    return [...n, Math.hypot(n[0] * 1.04, n[1] * 0.62, n[2] * 1.04) * k - 0.12 * n[1]]
  }
  for (let k = 0; k < 6; k++) out.push(dome(k * 60, 17, 0.985))
  for (let k = 0; k < 12; k++) out.push(dome(15 + k * 30, 41))
  for (let k = 0; k < 12; k++) out.push(dome(k * 30, 61))
  for (let k = 0; k < 12; k++) out.push(dome(15 + k * 30, 84))
  return out
}
function rough(): Plane[] {
  // an uncut crystal: six sides, two uneven points
  const out: Plane[] = []
  const j = [0.02, -0.05, 0.04, -0.02, 0.06, -0.04]
  for (let k = 0; k < 6; k++) {
    out.push([Math.cos(k * 60 * rad), 0, Math.sin(k * 60 * rad), 0.66 + j[k]])
    out.push(facet(k * 60, 52, 1, rim(k * 60, 0.66, 0.62 + j[(k * 5 + 1) % 6] * 3)))
    out.push(facet(k * 60, 52, -1, rim(k * 60, 0.66, -0.66 - j[(k * 5 + 3) % 6] * 3)))
  }
  return out
}

export const CUTS: Cut[] = [
  { id: 'brilliant', label: '圆钻', note: '57 个刻面，角度算好了让光全从台面回来', planes: brilliant() },
  { id: 'emerald', label: '祖母绿切', note: '一级级平行的台阶，闪得少，但看得深', planes: emerald() },
  { id: 'rose', label: '玫瑰切', note: '平底圆顶，烛光年代的切法，光很柔', planes: rose() },
  { id: 'rough', label: '原石', note: '还没有切过，光进去了多半从别处漏走', planes: rough() },
]
export const MAX_PLANES = Math.max(...CUTS.map((c) => c.planes.length))

export type V = [number, number, number]
/** first way out of the solid from inside: distance and plane */
function exit(P: Plane[], o: V, d: V): [number, number] {
  let t = 1e9
  let k = 0
  for (let i = 0; i < P.length; i++) {
    const p = P[i]
    const c = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]
    if (c <= 1e-6) continue
    const s = (p[3] - (p[0] * o[0] + p[1] * o[1] + p[2] * o[2])) / c
    if (s < t) {
      t = s
      k = i
    }
  }
  return [Math.max(0, t), k]
}
function refract(d: V, n: Plane, eta: number): V | null {
  const c = -(d[0] * n[0] + d[1] * n[1] + d[2] * n[2])
  const k = 1 - eta * eta * (1 - c * c)
  if (k < 0) return null
  const a = eta * c - Math.sqrt(k)
  return [eta * d[0] + a * n[0], eta * d[1] + a * n[1], eta * d[2] + a * n[2]]
}
/** follow one light ray through the stone; returns where and in which direction it leaves, and how much is left */
export function through(P: Plane[], o: V, d: V, ior: number): { o: V; d: V; k: number } | null {
  let near = -1e9
  let far = 1e9
  let hit = -1
  for (let i = 0; i < P.length; i++) {
    const p = P[i]
    const c = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]
    const s = (p[3] - (p[0] * o[0] + p[1] * o[1] + p[2] * o[2])) / c
    if (c < 0) {
      if (s > near) {
        near = s
        hit = i
      }
    } else if (s < far) far = s
  }
  if (hit < 0 || near >= far) return null
  let q: V = [o[0] + d[0] * near, o[1] + d[1] * near, o[2] + d[2] * near]
  let r = refract(d, P[hit], 1 / ior)
  if (!r) return null
  let k = 1
  for (let b = 0; b < 5; b++) {
    const [t, i] = exit(P, q, r)
    q = [q[0] + r[0] * t, q[1] + r[1] * t, q[2] + r[2] * t]
    const n = P[i]
    const inward: Plane = [-n[0], -n[1], -n[2], 0]
    const out = refract(r, inward, ior)
    if (out) return { o: q, d: out, k }
    const c: number = 2 * (r[0] * n[0] + r[1] * n[1] + r[2] * n[2])
    r = [r[0] - c * n[0], r[1] - c * n[1], r[2] - c * n[2]]
    k *= 0.93
  }
  return null
}
