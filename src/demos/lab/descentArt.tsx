import type { ReactNode } from 'react'

/** every drawing on the way down. Scenery is 1600 wide and generated; creatures are small hand-drawn SVGs. */

const h1 = (n: number) => {
  const s = Math.sin(n * 91.7) * 43758.5453
  return s - Math.floor(s)
}
const n1 = (x: number) => {
  const i = Math.floor(x)
  const u = x - i
  const k = u * u * (3 - 2 * u)
  return h1(i) * (1 - k) + h1(i + 1) * k
}
const f1 = (v: number) => v.toFixed(1)

type RidgeP = { seed: number; top: number; amp: number; h: number; peak?: [number, number, number]; fill: string; fill2: string; snow?: string; shade?: string; rough?: number; fade?: boolean; children?: ReactNode }
/** a range of sharp peaks, lit from the left, with snow on the high ground */
export function Ridge({ seed, top, amp, h, peak, fill, fill2, snow, shade, rough = 1, fade, children }: RidgeP) {
  const pts: [number, number][] = []
  for (let x = 0; x <= 1600; x += 10) {
    let v = Math.abs(n1(x * 0.0052 + seed) - 0.5) * 1.7 * amp + (n1(x * 0.021 + seed * 2) - 0.5) * amp * 0.34 * rough + (n1(x * 0.07 + seed * 3) - 0.5) * amp * 0.12 * rough
    if (peak) v = Math.max(v, peak[1] * Math.pow(Math.max(0, 1 - Math.abs(x - peak[0]) / peak[2]), 1.12) + (n1(x * 0.05 + seed) - 0.5) * 26)
    pts.push([x, top + amp * 1.1 - v])
  }
  const d = `M0 ${h}L${pts.map(([x, y]) => `${x} ${f1(y)}`).join('L')}L1600 ${h}Z`
  const id = `r${seed}`
  // shadow side: from every local summit down to the right
  const sh: string[] = []
  let sn = ''
  for (let i = 3; i < pts.length - 3; i++) {
    const [x, y] = pts[i]
    if (y < pts[i - 1][1] && y <= pts[i + 1][1] && y < pts[i - 3][1] - 5 && y < pts[i + 3][1] - 5) {
      const main = peak && Math.abs(x - peak[0]) < 60
      const r = (60 + h1(i + seed) * 60 + amp * 0.34) * (main ? 2.3 : 1)
      // the dark face: a crooked spine down from the summit, everything right of it is in shadow and fades out below
      let px = x
      let py = y
      let d = `M${x} ${f1(y - 30)}`
      for (let k = 0; k < 7; k++) {
        px += r * ((k % 2 ? -0.1 : 0.17) + (h1(i + k * 3.3) - 0.5) * 0.12)
        py += r * (0.26 + h1(i * 2 + k) * 0.16)
        d += `L${f1(px)} ${f1(py)}`
      }
      sh.push(`${d}L${f1(px + r * 0.9)} ${f1(py - r * 0.5)}L${f1(x + r * 1.7)} ${f1(y + r * 0.9)}L${f1(x + r)} ${f1(y - 30)}Z`)
      const ribs = main ? 3 : 1
      for (let q = 0; q < ribs; q++) {
        const bx = x - r * (0.34 + q * 0.42)
        const by = y + r * (0.62 + q * 0.42)
        sh.push(`M${f1(bx)} ${f1(by - r * 0.1)}l${f1(r * 0.05)} ${f1(r * 0.3)}l${f1(-r * 0.1)} ${f1(r * 0.24)}l${f1(r * 0.13)} ${f1(r * 0.5)}l${f1(r * 0.2)} ${f1(-r * 0.34)}l${f1(-r * 0.12)} ${f1(-r * 0.3)}Z`)
      }
      const q = r * (main ? 0.4 : 0.62)
      sn += `M${f1(x - q * 1.2)} ${f1(y - 30)}L${f1(x + q * 1.2)} ${f1(y - 30)}L${f1(x + q * 0.8)} ${f1(y + q * 0.8)}l${f1(-q * 0.26)} ${f1(-q * 0.26)}l${f1(-q * 0.2)} ${f1(q * 0.5)}l${f1(-q * 0.24)} ${f1(-q * 0.36)}l${f1(-q * 0.24)} ${f1(q * 0.62)}l${f1(-q * 0.2)} ${f1(-q * 0.52)}l${f1(-q * 0.3)} ${f1(q * 0.24)}Z`
    }
  }
  return (
    <svg viewBox={`0 0 1600 ${h}`} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={fill} />
          <stop offset={fade ? 0.62 : 1} stopColor={fill2} />
          {fade && <stop offset="1" stopColor={fill2} stopOpacity="0" />}
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade} />
          <stop offset=".45" stopColor={shade} stopOpacity=".8" />
          <stop offset="1" stopColor={shade} stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <path d={d} />
        </clipPath>
        {/* the shadows have to dissolve before the mountain does, or they are left hanging in the sky */}
        {fade && (
          <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="0" y1={h * 0.26} x2="0" y2={h * 0.6}>
            <stop offset="0" stopColor="#fff" />
            <stop offset=".6" stopColor="#fff" stopOpacity=".3" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        )}
        {fade && (
          <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="-60" width="1600" height={h + 60}>
            <rect y="-60" width="1600" height={h + 60} fill={`url(#${id}f)`} />
          </mask>
        )}
      </defs>
      <path d={d} fill={`url(#${id})`} />
      <g clipPath={`url(#${id}c)`} mask={fade ? `url(#${id}m)` : undefined}>
        {snow && <path d={sn} fill={snow} />}
        {shade && sh.map((q, i) => <path key={i} d={q} fill={`url(#${id}s)`} />)}
      </g>
      {children}
    </svg>
  )
}

/** rolling hills with a tree line */
export function Hills({ seed, h, fill, fill2, trees, tone, s = 1 }: { seed: number; h: number; fill: string; fill2: string; trees: number; tone: [string, string]; s?: number }) {
  const y = (x: number) => 150 + Math.sin(x * 0.004 + seed) * 46 + Math.sin(x * 0.0093 + seed * 2.3) * 24
  let d = `M0 ${h}`
  for (let x = 0; x <= 1600; x += 20) d += `L${x} ${f1(y(x))}`
  const T: [number, number, number, number][] = []
  for (let i = 0; i < trees; i++) {
    const x = h1(i * 3.1 + seed) * 1600
    const down = Math.pow(h1(i * 7.7 + seed), 2) * 90
    T.push([x, y(x) + down, (0.6 + h1(i * 1.7 + seed) * 0.6) * s * (1 + down / 160), i % 2])
  }
  T.sort((a, b) => a[1] - b[1])
  return (
    <svg viewBox={`0 0 1600 ${h}`} aria-hidden>
      <defs>
        <linearGradient id={`h${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={fill} />
          <stop offset="1" stopColor={fill2} />
        </linearGradient>
      </defs>
      <path d={d + `L1600 ${h}Z`} fill={`url(#h${seed})`} />
      {T.map(([x, yy, k, c], i) => (
        <g key={i} transform={`translate(${f1(x)} ${f1(yy + 6)}) scale(${k.toFixed(2)})`}>
          <path d="M-3 0V-16H3V0Z" fill="#5b3b33" />
          <path d="M0-104L20-66H11L29-38H16L36-10H-36L-16-38H-29L-11-66H-20Z" fill={tone[c]} />
          <path d="M0-104L20-66H11L29-38H16L36-10H4Z" fill="rgba(10,30,50,.18)" />
        </g>
      ))}
    </svg>
  )
}

export function Cloud({ seed, tone = '#fff', under = '#cfe3f2', w = 700 }: { seed: number; tone?: string; under?: string; w?: number }) {
  const n = 9
  const c = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    const r = 46 + Math.sin(t * Math.PI) * 74 * (0.7 + h1(i + seed) * 0.6)
    return [70 + t * (w - 140), 200 - r * 0.62, r] as const
  })
  return (
    <svg viewBox={`0 0 ${w} 260`} aria-hidden>
      <g fill={under}>
        {c.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y + 14} r={r} />
        ))}
        <rect x="60" y="150" width={w - 120} height="84" rx="42" />
      </g>
      <g fill={tone}>
        {c.map(([x, y, r], i) => (
          <circle key={i} cx={x - 6} cy={y - 4} r={r * 0.95} />
        ))}
        <rect x="70" y="140" width={w - 150} height="66" rx="33" />
      </g>
    </svg>
  )
}

/** one swell; `d` of the crest is shared so foam can follow it */
export function Wave({ seed, h = 420, a, b, foam, amp = 22, len = 200 }: { seed: number; h?: number; a: string; b: string; foam?: string; amp?: number; len?: number }) {
  let d = 'M0 60'
  const n = Math.round(1600 / len)
  for (let i = 0; i < n; i++) d += `q${len * 0.3} ${-amp * 0.3} ${len * 0.52} ${-amp}q${len * 0.02} ${amp * 1.05} ${len * 0.48} ${amp}`
  return (
    <svg viewBox={`0 0 1600 ${h}`} aria-hidden>
      <defs>
        <linearGradient id={`w${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <path d={`${d}V${h}H0Z`} fill={`url(#w${seed})`} />
      {foam && <path d={d} fill="none" stroke={foam} strokeWidth="5" strokeLinecap="round" />}
    </svg>
  )
}

const Svg = ({ v, children }: { v: string; children: ReactNode }) => (
  <svg viewBox={v} aria-hidden>
    {children}
  </svg>
)

/** sits inside a Ridge, so it stays on its summit whatever the shape of the window */
export const Climber = ({ x, y }: { x: number; y: number }) => (
  <svg viewBox="0 0 120 150" x={x - 32} y={y - 78} width="66" height="82" overflow="visible">
    <path d="M78 140V18" stroke="#5a3b36" strokeWidth="4" strokeLinecap="round" />
    <path className="ds-flag" d="M80 20q18-9 34 0t0 26q-18-8-34 0Z" fill="#e8483a" />
    <path d="M44 142l6-36 14-2 4 38" fill="none" stroke="#2a3552" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M40 66q18-14 32 0l-2 42H42Z" fill="#ff8a3c" />
    <rect x="28" y="66" width="18" height="36" rx="8" fill="#2f7f86" />
    <path d="M66 72L80 60" stroke="#ff8a3c" strokeWidth="10" strokeLinecap="round" />
    <circle cx="57" cy="50" r="13" fill="#ffd9b8" />
    <path d="M43 50q-1-18 14-18t14 16q-14-6-28 2Z" fill="#e8483a" />
    <rect x="58" y="46" width="14" height="7" rx="3.500" fill="#22304f" />
  </svg>
)
export const Goose = () => (
  <Svg v="0 0 120 70">
    <path d="M8 40q20 4 34 2t26-10l30-10 14 2-12 5-24 16q-20 14-44 6Z" fill="#8d8b93" />
    <path d="M66 30l32-9 12 2-12 5-22 12Z" fill="#fff" />
    <path d="M94 22l4 5M100 21l2 4" stroke="#33313c" strokeWidth="3" />
    <path d="M109 22l9 3-10 1Z" fill="#f2a03c" />
    <g className="ds-flap">
      <path d="M36 40Q30 14 8 4q28 0 44 14t10 22Z" fill="#b9b7bf" />
      <path d="M8 4q12 0 22 4l-6 8Q18 8 8 4Z" fill="#33313c" />
    </g>
  </Svg>
)
export const Balloon = () => (
  <Svg v="0 0 200 290">
    <defs>
      <clipPath id="dsb">
        <path d="M100 8C44 8 10 48 10 98c0 48 50 82 66 112h48c16-30 66-64 66-112C190 48 156 8 100 8Z" />
      </clipPath>
    </defs>
    <g clipPath="url(#dsb)">
      <rect width="200" height="220" fill="#fff1dc" />
      <path d="M100 0C60 20 48 70 52 110s24 70 28 110h40c4-40 24-70 28-110S140 20 100 0Z" fill="#e8553f" />
      <path d="M100 0C84 30 80 80 82 120s8 60 10 100h16c2-40 8-60 10-100S116 30 100 0Z" fill="#fff1dc" />
      <path d="M-10 60Q0 140 60 215H-10ZM210 60q-10 80-70 155h70Z" fill="#2f7f86" />
      <path d="M150 0q50 90-20 220h90V0Z" fill="rgba(50,30,80,.14)" />
    </g>
    <path d="M78 212l8 34M122 212l-8 34" stroke="#7a5a48" strokeWidth="2.500" />
    <rect x="80" y="246" width="40" height="30" rx="6" fill="#a9693f" />
    <rect x="77" y="243" width="46" height="8" rx="4" fill="#7c4a2c" />
  </Svg>
)
export const Cabin = () => (
  <Svg v="0 0 260 190">
    <path className="ds-smoke" d="M186 44q-14-14 2-24t-4-18" stroke="#fff" strokeOpacity=".7" strokeWidth="9" fill="none" strokeLinecap="round" />
    <rect x="174" y="46" width="24" height="48" fill="#8d4a3c" />
    <rect x="50" y="92" width="160" height="90" fill="#c98656" />
    <path d="M50 108H210M50 124H210M50 140H210M50 156H210M50 172H210" stroke="#a86a40" strokeWidth="3" />
    <path d="M28 100L130 28 232 100l-10 10L130 48 38 110Z" fill="#3b4f63" />
    <rect x="112" y="122" width="36" height="60" rx="3" fill="#5a3326" />
    <rect x="66" y="118" width="32" height="30" fill="#ffd87a" stroke="#fff1dc" strokeWidth="5" />
    <rect x="162" y="118" width="32" height="30" fill="#ffd87a" stroke="#fff1dc" strokeWidth="5" />
    <circle cx="130" cy="76" r="12" fill="#ffd87a" stroke="#fff1dc" strokeWidth="5" />
  </Svg>
)
export const Sailboat = () => (
  <Svg v="0 0 260 260">
    <path d="M122 16V206" stroke="#6b4430" strokeWidth="6" />
    <path d="M130 24Q214 110 222 188H130Z" fill="#fff6e8" />
    <path d="M130 90q60 12 82 60l10 38H130Z" fill="#e8553f" />
    <path d="M114 46Q60 120 34 186h80Z" fill="#fff6e8" />
    <path d="M24 204H238q-14 44-44 44H70q-34 0-46-44Z" fill="#23466e" />
    <path d="M24 204H238l-4 12H29Z" fill="#fff1dc" />
  </Svg>
)
export const Fish = ({ a, b }: { a: string; b: string }) => (
  <Svg v="0 0 100 60">
    <path d="M6 10q14 20 0 40 18-4 26-14Q50 54 72 48q20-6 26-18-8-14-28-18-22-4-38 12Q24 14 6 10Z" fill={a} />
    <path d="M34 36Q52 54 72 48q20-6 26-18-30 14-64 6Z" fill={b} />
    <path d="M48 14q8-12 22-8l-4 8Z" fill={b} />
    <circle cx="82" cy="26" r="4.500" fill="#fff" />
    <circle cx="83" cy="26" r="2.500" fill="#14202e" />
  </Svg>
)
export const Turtle = () => (
  <Svg v="0 0 260 190">
    <g className="ds-paddle">
      <path d="M160 84Q196 20 176 4q-34 8-58 66Z" fill="#7fb07a" />
    </g>
    <path d="M70 118q-44 6-58 34 34 6 72-16Z" fill="#6b9a69" />
    <path d="M150 128q0 44-28 56-14-26-6-58Z" fill="#6b9a69" />
    <path d="M192 92q14-26 40-22 24 6 22 26-4 18-28 18t-38-8Z" fill="#8fbf86" />
    <circle cx="234" cy="86" r="4.500" fill="#1d2b2a" />
    <path d="M46 112q14-58 80-58t76 44q-10 38-76 38t-80-24Z" fill="#a8733f" />
    <path d="M46 112q24-6 78-4t78-10q-10 38-76 38t-80-24Z" fill="#e8cf9a" />
    <path d="M92 66l30 14-6 28M122 80l36-16 14 30M122 80V56M92 66L66 90l10 20M158 64l-14-10" stroke="#7c5028" strokeWidth="5" fill="none" strokeLinejoin="round" />
  </Svg>
)
export const Jelly = ({ c }: { c: string }) => (
  <Svg v="0 0 160 260">
    <g fill="none" stroke={c} strokeLinecap="round" opacity=".75">
      <path className="ds-sway" d="M48 96q-16 40 0 74t-8 78" strokeWidth="5" />
      <path className="ds-sway" d="M70 98q12 46-2 80t6 72" strokeWidth="8" opacity=".7" />
      <path className="ds-sway" d="M92 98q-14 44 4 78t-6 66" strokeWidth="8" opacity=".7" />
      <path className="ds-sway" d="M114 96q16 38 0 76t10 70" strokeWidth="5" />
    </g>
    <path d="M12 92C12 36 44 10 80 10s68 26 68 82q-10 14-22 2-10 14-24 2-10 14-22 2-10 14-22 2-12 12-24-2-12 12-22-6Z" fill={c} opacity=".55" />
    <path d="M34 72c4-30 24-44 46-44s42 14 46 44" stroke="#fff" strokeOpacity=".7" strokeWidth="5" fill="none" strokeLinecap="round" />
    <ellipse cx="80" cy="66" rx="24" ry="14" fill="#fff" opacity=".45" />
  </Svg>
)
export const Whale = () => (
  <Svg v="0 0 900 330">
    <defs>
      <linearGradient id="dsw" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5b7f9e" />
        <stop offset=".6" stopColor="#365672" />
        <stop offset="1" stopColor="#22394f" />
      </linearGradient>
    </defs>
    <path className="ds-tail" d="M130 150Q70 130 6 60q70-4 108 40-4-54 26-94 34 50 22 140Z" fill="#2e4b64" />
    <path d="M110 150Q220 118 340 86 500 40 700 44q150 8 176 92 14 66-22 118-20 28-90 30-150 4-300-20Q260 232 110 150Z" fill="url(#dsw)" />
    <path d="M868 214q-110 34-250 14 96 24 236 18 8-14 14-32Z" fill="#6f8fa8" />
    <path d="M868 212q-120 30-262 8" stroke="#1b2f42" strokeWidth="4" fill="none" />
    <path d="M330 90q22-26 50-18l12 8Z" fill="#365672" />
    <path d="M560 214q-14 70-74 98-20-54 14-104Z" fill="#2b455c" />
    <circle cx="640" cy="196" r="7" fill="#0f1c28" />
    <circle cx="642" cy="194" r="2" fill="#fff" />
    <g stroke="#89a9c2" strokeOpacity=".4" strokeWidth="4" strokeLinecap="round" fill="none">
      <path d="M720 84l60 26M740 72l70 30M690 96l44 22M800 140l30 34M420 92l80-14M300 140l90-20M260 164l120-14" />
    </g>
  </Svg>
)
export const Squid = () => (
  <Svg v="0 0 520 170">
    <path d="M10 84Q60 20 120 40q80 20 170 26v40q-90 6-170 26Q60 150 10 84Z" fill="#c8504e" />
    <path d="M10 84Q40 24 96 24 70 60 70 84t26 62Q40 146 10 84Z" fill="#a63a44" />
    <path d="M286 62q34-8 58 6v36q-24 14-58 6Z" fill="#d96b5f" />
    <circle cx="318" cy="86" r="15" fill="#f6e4c8" />
    <circle cx="320" cy="86" r="8" fill="#140c18" />
    <g fill="none" stroke="#d96b5f" strokeLinecap="round" className="ds-arms">
      <path d="M342 70q60-22 100 2t70-16" strokeWidth="8" />
      <path d="M344 80q70-8 110 10t60-8" strokeWidth="9" />
      <path d="M344 92q70 10 104 0t62 16" strokeWidth="9" />
      <path d="M342 102q50 26 90 16t66 22" strokeWidth="8" />
    </g>
  </Svg>
)
export const Angler = () => (
  <Svg v="0 0 330 260">
    <path d="M22 128l-20-34q34 6 48 26 2 24-46 52Z" fill="#3a2c3c" />
    <path d="M40 146Q60 60 168 56q92 0 120 66-40 14-58 34 26 24 46 58-56 34-128 22Q58 222 40 146Z" fill="#4b3947" />
    <path d="M288 122q-52 14-66 36 28 22 54 56 20-10 28-26-10-34-16-66Z" fill="#1b1018" />
    <path d="M286 124l-8 24-8-18-8 26-10-16-6 22-10-10-4 14M276 212l-6-24-10 16-6-26-10 14-6-20-8 8" stroke="#f3ead2" strokeWidth="5" fill="none" strokeLinejoin="round" />
    <circle cx="214" cy="108" r="12" fill="#d9e6cf" />
    <circle cx="217" cy="108" r="6" fill="#0b0710" />
    <path d="M150 58q10-44 60-50 40-2 66 24" stroke="#4b3947" strokeWidth="7" fill="none" strokeLinecap="round" />
    <path d="M110 160q-30 10-40 44 34 0 62-22Z" fill="#3a2c3c" />
    <path d="M120 64l-14-26 28 14 6-28 18 28Z" fill="#3a2c3c" />
  </Svg>
)
export const Snailfish = () => (
  <Svg v="0 0 240 90">
    <path d="M4 50Q60 34 110 26q60-14 104 4 26 14 18 32-14 20-60 18-50-4-88-16Q40 56 4 50Z" fill="#e9c9d4" />
    <path d="M60 38q40-22 90-18l-10 8Z" fill="#f6e2ea" opacity=".8" />
    <path d="M168 62q-20 26-44 22 4-20 22-28Z" fill="#f6e2ea" />
    <circle cx="206" cy="42" r="4" fill="#241821" />
    <path d="M214 56q10 2 16-2" stroke="#b98a9c" strokeWidth="3" fill="none" strokeLinecap="round" />
  </Svg>
)
export const Sub = () => (
  <Svg v="0 0 300 220">
    <path d="M96 40h90l10 24H86Z" fill="#f0a93c" />
    <rect x="126" y="18" width="34" height="26" rx="6" fill="#d98a26" />
    <path d="M28 92q8-34 60-36h110q56 6 64 56-4 54-66 58H84q-52-4-56-78Z" fill="#ffc64a" />
    <path d="M28 104q0 66 56 66h112q58-4 66-50Z" fill="#e59a2c" />
    <circle cx="212" cy="112" r="40" fill="#27405a" />
    <circle cx="212" cy="112" r="32" fill="#9fe3f2" />
    <path d="M190 100q8-16 26-16" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
    <circle cx="212" cy="122" r="11" fill="#ffd9b8" />
    <path d="M200 120q0-14 12-14t12 14Z" fill="#e8483a" />
    <circle cx="112" cy="112" r="14" fill="#27405a" />
    <circle cx="112" cy="112" r="9" fill="#9fe3f2" />
    <path d="M22 84v54M8 92l28 38M36 92L8 130" stroke="#c9d6e2" strokeWidth="7" strokeLinecap="round" />
    <path d="M70 184h150M96 168v16M194 168v16" stroke="#8fa3b5" strokeWidth="8" strokeLinecap="round" />
    <path d="M250 152l28 14" stroke="#8fa3b5" strokeWidth="8" strokeLinecap="round" />
    <circle cx="256" cy="66" r="10" fill="#fff6d0" />
  </Svg>
)
export const Reef = () => {
  const fan = (x: number, y: number, s: number, c: string, k: number) => (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`} stroke={c} strokeLinecap="round" fill="none">
      {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
        <path key={i} d={`M0 0Q${i * 6} -50 ${i * 22} ${-116 + Math.abs(i) * 14}M${i * 8} -56q${i * 2 + 8} -16 ${i * 5 + 20} -30`} strokeWidth="11" />
      ))}
    </g>
  )
  // two ledges with rough undersides; the middle stays open for the way down
  const ledge = (dir: 1 | -1, len: number) => {
    const X = (x: number) => (dir > 0 ? x : 1600 - x)
    let d = `M${X(-60)} 250`
    for (let x = -60; x <= len; x += 20) d += `L${X(x)} ${f1(252 + Math.sin(x * 0.012) * 16 + n1(x * 0.02 + dir) * 34 + Math.pow(Math.max(0, x / len), 5) * 60)}`
    for (let x = len; x >= -60; x -= 26) d += `L${X(x)} ${f1(352 + (1 - x / len) * 210 + n1(x * 0.024 + dir * 3) * 70 + n1(x * 0.09) * 22)}`
    return `${d}Z`
  }
  return (
    <svg viewBox="0 0 1600 640" aria-hidden>
      {fan(150, 262, 1.15, '#ff7f8e', 0)}
      {fan(360, 290, 0.8, '#ffb457', 1)}
      {fan(1240, 262, 0.95, '#c37be0', 2)}
      {fan(1450, 250, 1.2, '#ff7f8e', 3)}
      {fan(1130, 320, 0.7, '#ffd36b', 4)}
      {[60, 250, 470, 1090, 1330, 1540].map((x, i) => (
        <g key={x} className="ds-weed" stroke={i % 2 ? '#2fa585' : '#46bd83'} strokeWidth="11" fill="none" strokeLinecap="round">
          <path d={`M${x} 330q-26-60 0-110t-4-100`} />
          <path d={`M${x + 24} 330q22-44 0-86t10-72`} />
        </g>
      ))}
      <path d={ledge(1, 590)} fill="#0d4a72" />
      <path d={ledge(-1, 560)} fill="#0d4a72" />
      {[200, 330, 480, 1130, 1260, 1390].map((x, i) => (
        <circle key={x} cx={x} cy={330 + (i % 3) * 14} r={26 + (i % 3) * 12} fill={['#f29bb0', '#ffc27a', '#9a7be0'][i % 3]} opacity=".9" />
      ))}
    </svg>
  )
}
/** one wall of the trench */
export function Cliff({ seed, fill, side }: { seed: number; fill: string; side: 1 | -1 }) {
  let d = 'M0 0'
  for (let y = 0; y <= 1600; y += 25) d += `L${f1(150 + n1(y * 0.009 + seed) * 190 + n1(y * 0.04 + seed) * 60 + y * 0.1)} ${y}`
  return (
    <svg viewBox="0 0 600 1600" preserveAspectRatio="none" style={{ transform: side < 0 ? 'scaleX(-1)' : undefined }} aria-hidden>
      <path d={`${d}L0 1600Z`} fill={fill} />
    </svg>
  )
}
export const Floor = () => {
  let d = 'M0 300'
  for (let x = 0; x <= 1600; x += 20) d += `L${x} ${f1(120 + n1(x * 0.006 + 4) * 60 + n1(x * 0.03) * 14)}`
  return (
    <svg viewBox="0 0 1600 300" aria-hidden>
      <path d={`${d}L1600 300Z`} fill="#5a5478" />
      {[180, 420, 700, 990, 1230, 1480].map((x, i) => (
        <ellipse key={x} cx={x} cy={206 + (i % 3) * 22} rx={50 + (i % 2) * 34} ry={9} fill="#7b7499" />
      ))}
      <g stroke="#ff9f7a" strokeWidth="7" strokeLinecap="round">
        {[300, 330, 352, 1100, 1128].map((x, i) => (
          <path key={x} d={`M${x} 200V${148 - (i % 2) * 20}`} />
        ))}
      </g>
    </svg>
  )
}
