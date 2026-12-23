/*
 * Where the planets are: Keplerian elements at J2000 with their rates per century (JPL's approximate table, valid
 * 1800 – 2050 and still fine a few centuries around it), solved for the heliocentric ecliptic longitude.
 */

export type Planet = {
  id: string
  zh: string
  en: string
  /** semi-major axis (au) */
  a: number
  /** eccentricity, and change per century */
  e: [number, number]
  /** mean longitude and longitude of perihelion, degrees, and change per century */
  L: [number, number]
  w: [number, number]
  /** sidereal period in days, for the card */
  days: number
  fact: string
}

export const PLANETS: Planet[] = [
  { id: 'mercury', zh: '水星', en: 'Mercury', a: 0.387, e: [0.20563593, 0.00001906], L: [252.2503235, 149472.67411175], w: [77.45779628, 0.16047689], days: 87.97, fact: '一年只有 88 天，跑得最快' },
  { id: 'venus', zh: '金星', en: 'Venus', a: 0.723, e: [0.00677672, -0.00004107], L: [181.9790995, 58517.81538729], w: [131.60246718, 0.00268329], days: 224.7, fact: '自转比公转还慢，而且是反着转' },
  { id: 'earth', zh: '地球', en: 'Earth', a: 1, e: [0.01671123, -0.00004392], L: [100.46457166, 35999.37244981], w: [102.93768193, 0.32327364], days: 365.26, fact: '你在这里' },
  { id: 'mars', zh: '火星', en: 'Mars', a: 1.524, e: [0.0933941, 0.00007882], L: [-4.55343205, 19140.30268499], w: [-23.94362959, 0.44441088], days: 686.98, fact: '每 26 个月离地球近一次' },
  { id: 'jupiter', zh: '木星', en: 'Jupiter', a: 5.203, e: [0.04838624, -0.00013253], L: [34.39644051, 3034.74612775], w: [14.72847983, 0.21252668], days: 4332.6, fact: '质量是其余行星总和的 2.5 倍' },
  { id: 'saturn', zh: '土星', en: 'Saturn', a: 9.537, e: [0.05386179, -0.00050991], L: [49.95424423, 1222.49362201], w: [92.59887831, -0.41897216], days: 10759, fact: '光环横跨 28 万公里，厚度只有几十米' },
  { id: 'uranus', zh: '天王星', en: 'Uranus', a: 19.189, e: [0.04725744, -0.00004397], L: [313.23810451, 428.48202785], w: [170.9542763, 0.40805281], days: 30687, fact: '躺着自转，一季长达 21 年' },
  { id: 'neptune', zh: '海王星', en: 'Neptune', a: 30.07, e: [0.00859048, 0.00005105], L: [-55.12002969, 218.45945325], w: [44.96476227, -0.32241464], days: 60190, fact: '1846 年被算出来，然后才被看到' },
]

const RAD = Math.PI / 180
const wrap = (d: number) => d - 360 * Math.floor(d / 360)
/** days since J2000.0 */
export const daysOf = (ms: number) => ms / 86400000 - 10957.5

/** heliocentric ecliptic longitude (degrees, 0 … 360) and distance from the Sun (au) */
export function helio(p: Planet, ms: number) {
  const T = daysOf(ms) / 36525
  const e = p.e[0] + p.e[1] * T
  const w = p.w[0] + p.w[1] * T
  let M = wrap(p.L[0] + p.L[1] * T - w)
  if (M > 180) M -= 360
  // Kepler's equation by Newton
  const m = M * RAD
  let E = m + e * Math.sin(m)
  for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E))
  const v = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2))
  return { lon: wrap(v / RAD + w), r: p.a * (1 - e * Math.cos(E)) }
}
export const longitude = (p: Planet, ms: number) => helio(p, ms).lon

/** the Moon's mean elongation from the Sun, degrees: 0 new, 180 full (good to a few degrees) */
export function moonPhase(ms: number) {
  const d = daysOf(ms)
  const D = 297.8502 + 12.19074912 * d
  const M = (357.5291 + 0.98560028 * d) * RAD
  const Mm = (134.9634 + 13.06499295 * d) * RAD
  return wrap(D + 6.29 * Math.sin(Mm) - 2.1 * Math.sin(M) + 1.27 * Math.sin(2 * D * RAD - Mm) + 0.66 * Math.sin(2 * D * RAD))
}
