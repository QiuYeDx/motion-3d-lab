import { animate, motion, type AnimationPlaybackControls } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { POSTER } from '../../lib/iso'
import { Angler, Balloon, Cabin, Cliff, Climber, Cloud, Fish, Floor, Goose, Hills, Jelly, Reef, Ridge, Sailboat, Snailfish, Squid, Sub, Turtle, Wave, Whale } from './descentArt'

/*
 * 从云端到海底 — a long parallax page without a line of WebGL. One smoothed number, `cam`, says how many screens we have
 * come down. Every drawing knows the screen it belongs to and a speed: it sits exactly in its place when cam reaches
 * its screen, and before and after that it runs ahead or lags behind. One loop writes all transforms.
 */

type Item = {
  /** the screen it belongs to */
  s: number
  /** centre in % of the width, top in % of the height, at that moment (`afloat`: the top of the swell it sits in) */
  x: number
  y: number
  /** 1 = moves with the page, less = far away, more = close to the eye */
  v: number
  /** px; a string is any CSS width */
  w: number | string
  /** sideways travel in % of the width per screen scrolled */
  dx?: number
  /** seconds-based bobbing in px */
  bob?: number
  /** visible range in screens, with a soft edge */
  on?: [number, number]
  blur?: number
  z?: number
  flip?: boolean
  afloat?: boolean
  /** extra px to the side on a phone */
  ph?: number
  el: ReactNode
}

const WIDE = 'max(107vw, 1260px)'
const school = (s: number, x: number, y: number, a: string, b: string, v: number, w: number, dir: 1 | -1, seed: number): Item[] =>
  Array.from({ length: 9 }, (_, i) => {
    const r = (k: number) => Math.abs(Math.sin((i + 1) * k + seed) * 1000) % 1
    return { s, x: x + (r(12.9) - 0.5) * 24, y: y + (r(78.2) - 0.5) * 24, v: v + (r(37.7) - 0.5) * 0.12, w: w * (0.7 + r(5.1) * 0.6), dx: dir * (26 + r(9.3) * 12), bob: 6, z: 14, flip: dir < 0, el: <Fish a={a} b={b} /> }
  })

const ITEMS: Item[] = [
  // 0 · the summit
  { s: 0, x: 50, y: 45, v: 0.3, w: WIDE, on: [-1, 1.35], z: 1, el: <Ridge fade seed={3} top={40} amp={150} h={760} fill="#9cc4e4" fill2="#dbeefa" snow="#eef8ff" /> },
  { s: 0, x: 50, y: 49, v: 0.46, w: WIDE, on: [-1, 1.35], z: 2, el: <Ridge fade seed={8} top={30} amp={210} h={860} fill="#6f9fcb" fill2="#cfe6f5" snow="#f6fbff" shade="rgba(52,86,140,.3)" /> },
  { s: 0, x: 26, y: 66, v: 0.62, w: 760, dx: 3, on: [-1, 1.9], z: 3, el: <Cloud seed={2} /> },
  { s: 0, x: 88, y: 60, v: 0.66, w: 620, dx: -4, on: [-1, 1.9], z: 3, el: <Cloud seed={5} /> },
  { s: 0, x: 50, y: 30, v: 0.94, w: WIDE, z: 4, ph: -170, on: [-1, 1.08], el: <Ridge fade seed={5} top={60} amp={190} h={1350} peak={[1120, 330, 520]} fill="#456fa6" fill2="#e6f3fb" snow="#ffffff" shade="rgba(30,52,104,.42)"><Climber x={1120} y={-58} /></Ridge> },
  { s: 0, x: 8, y: 92, v: 1.35, w: 900, dx: -6, z: 6, el: <Cloud seed={9} w={900} /> },
  { s: 0, x: 74, y: 104, v: 1.5, w: 1100, dx: 6, z: 6, el: <Cloud seed={12} w={1000} /> },
  // 1 · geese over the clouds
  ...[0, 1, 2, 3, 4, 5, 6].map((i): Item => ({ s: 1, x: 66 - Math.ceil(i / 2) * 6.4, y: 34 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 5.6, v: 0.74 + i * 0.012, w: 96 - i * 4, dx: 20, bob: 7, z: 8, el: <Goose /> })),
  { s: 1, x: 22, y: 70, v: 0.52, w: 560, dx: 5, z: 5, el: <Cloud seed={21} /> },
  { s: 1, x: 92, y: 78, v: 0.9, w: 820, dx: -7, z: 9, el: <Cloud seed={23} w={820} /> },
  { s: 1, x: 40, y: 112, v: 1.6, w: 1200, dx: 9, z: 12, blur: 3, el: <Cloud seed={26} w={1000} /> },
  // 2 · balloons
  { s: 2, x: 70, y: 20, v: 0.8, w: 'clamp(130px, 16vw, 230px)', bob: 12, dx: -3, z: 8, el: <Balloon /> },
  { s: 2, x: 47, y: 52, v: 0.56, w: 'clamp(54px, 6vw, 88px)', bob: 8, dx: 3, z: 6, el: <Balloon /> },
  { s: 2, x: 88, y: 60, v: 0.48, w: 'clamp(40px, 4vw, 58px)', bob: 6, dx: 2, z: 5, el: <Balloon /> },
  { s: 2, x: 20, y: 74, v: 0.72, w: 620, dx: 7, z: 7, el: <Cloud seed={31} under="#ffe3c8" /> },
  { s: 2, x: 84, y: 96, v: 1.3, w: 900, dx: -9, z: 11, el: <Cloud seed={34} w={900} under="#ffe3c8" /> },
  // 3 · down among the trees
  { s: 3, x: 50, y: 38, v: 0.5, w: WIDE, on: [1.7, 3.9], z: 6, el: <Ridge seed={14} top={30} amp={130} h={1100} fill="#8fb3c4" fill2="#cfe0d8" snow="#ffffff" rough={0.7} /> },
  { s: 3, x: 50, y: 46, v: 0.7, w: WIDE, z: 7, on: [1.5, 3.92], el: <Hills seed={2} h={1200} fill="#7fb59a" fill2="#a9cfa8" trees={60} tone={['#4f9279', '#5fa283']} s={0.6} /> },
  { s: 3, x: 72, y: 50.5, v: 0.86, w: 'clamp(120px, 13vw, 190px)', z: 9, on: [1.5, 3.9], el: <Cabin /> },
  { s: 3, x: 50, y: 58, v: 0.86, w: WIDE, z: 8, on: [1.5, 3.92], el: <Hills seed={5} h={1300} fill="#5b9c7d" fill2="#7db98e" trees={46} tone={['#2f7a63', '#3d8a6c']} s={0.9} /> },
  { s: 3, x: 50, y: 78, v: 1.12, w: WIDE, z: 10, on: [1.5, 3.98], el: <Hills seed={9} h={1000} fill="#3f8a6d" fill2="#2f7360" trees={34} tone={['#1f5d52', '#276a59']} s={1.5} /> },
  // sea fog rolls past just as the hills give way to open water
  { s: 3.62, x: 22, y: 24, v: 1.25, w: 1300, dx: 8, z: 12, blur: 2, el: <Cloud seed={41} w={1000} under="#f7ead6" /> },
  { s: 3.66, x: 82, y: 44, v: 1.35, w: 1400, dx: -8, z: 12, blur: 2, el: <Cloud seed={44} w={1000} under="#f7ead6" /> },
  // 4 · sea level: far swells first; the water itself starts at the nearest one
  // a boat shares place and speed with the swell drawn right after it, so that swell always hides the bottom of its hull
  { s: 4, x: 24, y: 36, v: 0.62, w: 'clamp(54px, 6vw, 84px)', bob: 2, dx: 6, z: 11, on: [3.2, 9], afloat: true, el: <Sailboat /> },
  { s: 4, x: 50, y: 36, v: 0.62, w: WIDE, z: 11, el: <Wave seed={1} h={1500} a="#8fd3dc" b="#4fb3c9" amp={9} len={100} /> },
  { s: 4, x: 72, y: 41, v: 0.74, w: 'clamp(150px, 17vw, 250px)', bob: 4, dx: -5, z: 12, on: [3.2, 9], afloat: true, el: <Sailboat /> },
  { s: 4, x: 50, y: 41, v: 0.74, w: WIDE, z: 12, dx: 1.2, el: <Wave seed={2} h={1500} a="#5cc0d2" b="#2f9dbd" foam="rgba(255,255,255,.7)" amp={15} len={160} /> },
  // 5 · the sunlit zone
  ...school(4.8, 40, 46, '#ffb648', '#ef7f3b', 0.72, 58, 1, 1),
  ...school(5.1, 70, 30, '#8fe0ee', '#3f9fce', 0.58, 38, -1, 4),
  { s: 5, x: 72, y: 34, v: 0.86, w: 'clamp(170px, 19vw, 280px)', dx: 12, bob: 10, z: 15, el: <Turtle /> },
  { s: 5.2, x: 50, y: 62, v: 1.35, w: WIDE, z: 16, el: <Reef /> },
  // 6 · twilight
  { s: 6, x: 60, y: 24, v: 0.6, w: 'clamp(420px, 60vw, 900px)', dx: 16, bob: 14, z: 15, el: <Whale /> },
  { s: 6.45, x: 34, y: 52, v: 0.92, w: 'clamp(230px, 28vw, 420px)', dx: -12, bob: 9, z: 16, flip: true, el: <Squid /> },
  { s: 6.2, x: 88, y: 76, v: 0.8, w: 96, bob: 14, z: 15, el: <Jelly c="#7fb8ff" /> },
  { s: 6.5, x: 78, y: 40, v: 0.66, w: 64, bob: 10, z: 15, el: <Jelly c="#b79bff" /> },
  // 7 · midnight
  { s: 7, x: 70, y: 36, v: 0.84, w: 'clamp(210px, 25vw, 370px)', dx: -7, bob: 8, z: 16, flip: true, el: <Angler /> },
  { s: 7.1, x: 40, y: 14, v: 0.7, w: 84, bob: 12, z: 15, el: <Jelly c="#ff8fc0" /> },
  { s: 7.3, x: 90, y: 74, v: 0.95, w: 70, bob: 12, z: 15, el: <Jelly c="#7fe0d0" /> },
  { s: 7.35, x: 22, y: 78, v: 0.7, w: 54, bob: 9, z: 15, el: <Jelly c="#b79bff" /> },
  // 8 · the trench
  { s: 8, x: 50, y: 69, v: 1, w: WIDE, z: 17, el: <Floor /> },
  { s: 8, x: 66, y: 40, v: 0.9, w: 'clamp(180px, 20vw, 300px)', bob: 7, dx: -4, z: 18, flip: true, el: <Sub /> },
  { s: 8, x: 32, y: 68, v: 0.96, w: 130, bob: 4, dx: 8, z: 18, el: <Snailfish /> },
  { s: 7.8, x: 44, y: 77, v: 0.98, w: 88, bob: 4, dx: -6, z: 18, flip: true, el: <Snailfish /> },
]

const STOPS = [
  { m: 8849, t: '从云端到海底', d: '地球表面最高和最深的两个点，竖着摆在一页里。往下滚，别急。', at: '珠峰峰顶' },
  { m: 7000, t: '七千米，还有鸟', d: '斑头雁每年翻越喜马拉雅山，有记录飞到七千米上下。这里的氧气不到海边的一半。', at: '斑头雁' },
  { m: 2500, t: '钻进云里', d: '云不是一层，是好几层。近的从你身边擦过去，远的几乎没动。', at: '云层' },
  { m: 500, t: '看得见炊烟了', d: '山坡、松树、一间屋子。大多数人一辈子住在这个高度以下。', at: '山脚' },
  { m: 0, t: '海平面', d: '数字从这里开始变成负的。', at: '海平面', wet: true },
  { m: -120, t: '有光的一层', d: '阳光照得进来的海水只有大约两百米，绝大多数你认识的鱼都住在这里。', at: '透光层' },
  { m: -1200, t: '鲸鱼的饭桌', d: '一千米以下就没有阳光了。抹香鲸憋着一口气潜下来，找大王乌贼。', at: '暮色层' },
  { m: -4000, t: '自己带灯', d: '这里的亮光都是活的。移动鼠标，用你的灯找一找。', at: '午夜层' },
  { m: -10935, t: '到底了', d: '马里亚纳海沟。头顶的水压，相当于每平方厘米站着一吨多重的东西。把珠峰放进来，还差两千米才露头。', at: '挑战者深渊' },
]
const LAST = STOPS.length - 1
const WATER = 4.52 // the screen at which the surface reaches the top edge

type RGB = [number, number, number]
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const AIR: [number, RGB, RGB][] = ([[0, '#4f9ddb', '#d6ecf8'], [1, '#79bdec', '#e8f5fc'], [2, '#a3d3ec', '#ffe9cc'], [3, '#b5dbe6', '#ffe3bb'], [4, '#8fd0e8', '#ffeccf']] as const).map(([a, b, c]) => [a, hex(b), hex(c)])
const SEA: [number, RGB, RGB][] = ([[3.6, '#3fbccb', '#1787b4'], [4.5, '#2ba6c4', '#0f74a6'], [5.3, '#1581ab', '#0a527f'], [6, '#0c4a78', '#062f57'], [6.7, '#062746', '#03152f'], [7.3, '#020c1e', '#010714'], [8, '#0b1330', '#1d1a3a']] as const).map(([a, b, c]) => [a, hex(b), hex(c)])
const mixAt = (t: [number, RGB, RGB][], k: number) => {
  let i = 0
  while (i < t.length - 2 && k > t[i + 1][0]) i++
  const u = Math.min(1, Math.max(0, (k - t[i][0]) / (t[i + 1][0] - t[i][0])))
  const m = (a: RGB, b: RGB) => `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * u)).join(' ')})`
  return [m(t[i][1], t[i + 1][1]), m(t[i][2], t[i + 1][2])]
}
/** metres at a scroll position: straight lines between the stops, eased in proportion so the deep end speeds up */
const metres = (k: number) => {
  const i = Math.min(LAST - 1, Math.max(0, Math.floor(k)))
  const u = Math.min(1, Math.max(0, k - i))
  return STOPS[i].m + (STOPS[i + 1].m - STOPS[i].m) * u
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export default function Descent() {
  const scroller = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLDivElement | null)[]>([])
  const cards = useRef<(HTMLElement | null)[]>([])
  const water = useRef<HTMLDivElement>(null)
  const rays = useRef<HTMLDivElement>(null)
  const dark = useRef<HTMLDivElement>(null)
  const lure = useRef<HTMLDivElement>(null)
  const beam = useRef<HTMLDivElement>(null)
  const cliffs = useRef<(HTMLDivElement | null)[]>([])
  const sun = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLElement>(null)
  const ui = useRef<HTMLDivElement>(null)
  const tape = useRef<HTMLDivElement>(null)
  const motes = useRef<HTMLCanvasElement>(null)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const [auto, setAuto] = useState(false)
  const [stop, setStop] = useState(0)
  const ticks = useMemo(() => Array.from({ length: 41 }, (_, i) => 9000 - i * 500), [])

  useEffect(() => {
    const el = scroller.current!
    const cv = motes.current!
    const g = cv.getContext('2d')!
    let raf = 0
    let cam = POSTER ? 5.22 : (el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)) * LAST
    let t = 0
    let last = performance.now()
    let lx = 0.72
    let ly = 0.5
    let px = 0.72
    let py = 0.5
    let shown = -1
    const dots = Array.from({ length: 110 }, (_, i) => ({ x: Math.random(), y: Math.random(), d: 0.25 + ((i * 37) % 100) / 100, r: Math.random() }))
    const move = (e: PointerEvent) => {
      lx = e.clientX / innerWidth
      ly = e.clientY / innerHeight
    }
    addEventListener('pointermove', move)
    const css = (n: HTMLElement | null, k: 'opacity' | 'transform' | 'visibility' | 'background', v: string) => {
      if (n && n.style[k] !== v) n.style[k] = v
    }
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      t += POSTER ? 0 : dt
      const W = el.clientWidth
      const H = el.clientHeight
      const before = cam
      if (!POSTER) cam += ((el.scrollTop / Math.max(1, el.scrollHeight - H)) * LAST - cam) * (1 - Math.exp(-dt * 7))
      px += (lx - px) * (1 - Math.exp(-dt * 5))
      py += (ly - py) * (1 - Math.exp(-dt * 5))
      const phone = W < 760

      ITEMS.forEach((it, i) => {
        const n = items.current[i]
        if (!n) return
        const rel = cam - it.s
        // the height is in the element's own aspect ratio; ask for it once it has been laid out
        const h = n.offsetHeight
        const wide = it.w === WIDE
        // the lettering takes the upper half of a phone, so creatures move down out of its way
        let y = ((it.y + (phone && !wide && !it.afloat && it.s >= 1 && it.s < 8 ? 22 : 0)) / 100 - rel * it.v) * H
        // a swell's line lies 60 / 1600 of its width below its top edge
        if (it.afloat) y += (60 / 1600) * Math.max(W * 1.07, 1260) - h * 0.95
        const o = it.on ? smooth(it.on[0], it.on[0] + 0.25, cam) * (1 - smooth(it.on[1] - 0.35, it.on[1], cam)) : 1
        const off = y > H + 30 || y + h < -30 || o <= 0
        css(n, 'visibility', off ? 'hidden' : 'visible')
        if (off) return
        if (it.bob) y += Math.sin(t * 1.1 + i * 1.7) * it.bob
        // on a phone everything huddles closer to the middle
        const cx = phone && !wide ? 50 + (it.x - 50) * 0.8 : it.x
        const x = ((cx + rel * (it.dx ?? 0)) / 100) * W + (0.5 - px) * it.v * 34 - n.offsetWidth / 2 + (phone ? (it.ph ?? 0) : 0)
        css(n, 'transform', `translate3d(${x.toFixed(1)}px,${(y + (0.5 - py) * it.v * 12).toFixed(1)}px,0)`)
        css(n, 'opacity', String(+o.toFixed(3)))
      })

      const [a0, a1] = mixAt(AIR, cam)
      css(view.current, 'background', `linear-gradient(180deg, ${a0}, ${a1})`)
      // the nearest swell carries the whole sea below it
      const wy = (WATER - cam) * H
      css(water.current, 'visibility', wy > H + 90 ? 'hidden' : 'visible')
      css(water.current, 'transform', `translate3d(0,${Math.max(-90, wy).toFixed(1)}px,0)`)
      const [s0, s1] = mixAt(SEA, cam)
      water.current!.style.setProperty('--a', s0)
      water.current!.style.setProperty('--b', s1)
      css(rays.current, 'opacity', (smooth(4.3, 4.9, cam) * (1 - smooth(5.2, 6.3, cam)) * 0.9).toFixed(3))
      css(sun.current, 'transform', `translate3d(${(-px * 20).toFixed(1)}px,${(H * (0.46 - (cam - 4) * 0.1 + (cam < 3 ? (3 - cam) * -0.06 : 0))).toFixed(1)}px,0)`)
      css(sun.current, 'opacity', (smooth(1.4, 2.6, cam) * (1 - smooth(4.4, 4.7, cam))).toFixed(3))

      const night = smooth(6.35, 7, cam) * (1 - smooth(7.55, 8, cam) * 0.55)
      css(dark.current, 'opacity', night.toFixed(3))
      dark.current!.style.setProperty('--lx', `${(px * 100).toFixed(2)}%`)
      dark.current!.style.setProperty('--ly', `${(py * 100).toFixed(2)}%`)
      cliffs.current.forEach((c, i) => {
        const shut = smooth(6.9, 8, cam)
        const sp = i < 2 ? 0.7 : 1.05
        css(c, 'visibility', shut > 0 ? 'visible' : 'hidden')
        css(c, 'transform', `translate3d(${((i % 2 ? 1 : -1) * (1 - shut) * 100 + (0.5 - px) * sp * 3).toFixed(2)}%,${((8 - cam) * sp * 55 - 18).toFixed(2)}%,0)`)
      })
      // light that belongs to somebody follows its owner
      const glue = (n: HTMLElement | null, idx: number, fx: number, fy: number, op: number) => {
        const o = items.current[idx]
        if (!n || !o) return
        const m = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(o.style.transform)
        css(n, 'opacity', (o.style.visibility === 'hidden' || !m ? 0 : op).toFixed(3))
        if (m) css(n, 'transform', `translate3d(${(+m[1] + o.offsetWidth * fx).toFixed(1)}px,${(+m[2] + o.offsetHeight * fy).toFixed(1)}px,0)`)
      }
      glue(lure.current, ANGLER, 0.165, 0.13, smooth(6.4, 6.9, cam) * (0.8 + 0.2 * Math.sin(t * 3)))
      glue(beam.current, SUB, 0.14, 0.3, smooth(7.4, 7.9, cam))

      cards.current.forEach((c, i) => {
        const d = cam - i
        const o = i === LAST ? smooth(-0.42, -0.12, d) : (1 - smooth(0.2, 0.42, d)) * smooth(-0.5, -0.2, d)
        css(c, 'visibility', o <= 0.002 ? 'hidden' : 'visible')
        css(c, 'opacity', o.toFixed(3))
        css(c, 'transform', `translate3d(0,${(-d * (d > 0 ? 16 : 130)).toFixed(1)}px,0)`)
      })
      const m = Math.round(metres(cam))
      if (num.current) num.current.textContent = `${m < 0 ? '−' : ''}${Math.abs(m).toLocaleString('en-US')}`
      css(tape.current, 'transform', `translate3d(0,${(((metres(cam) - 9000) / 500) * 34).toFixed(1)}px,0)`)
      // dark lettering against the pale sky, white on the mountain and in the water
      const ink = smooth(0.42, 0.62, cam) * (1 - smooth(4.22, 4.4, cam)) > 0.5
      if (ui.current && ui.current.dataset.ink !== String(ink)) ui.current.dataset.ink = String(ink)
      const near = Math.round(cam)
      if (near !== shown) setStop((shown = near))

      // snow, then bubbles, then the slow rain of the deep sea
      const dpr = Math.min(2, devicePixelRatio)
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr)
        cv.height = Math.round(H * dpr)
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      const snow = 1 - smooth(0.7, 1.7, cam)
      const deep = smooth(4.5, 5, cam)
      const k = Math.max(snow, deep)
      if (k > 0.01) {
        const bubbly = deep * (1 - smooth(5.6, 6.4, cam))
        for (const p of dots) {
          p.y -= (cam - before) * p.d * 1.1
          p.y += dt * (snow > 0 ? 0.09 * p.d : bubbly > 0.5 ? -0.07 * p.d : 0.012 * p.d)
          p.x += dt * (snow > 0 ? 0.05 * p.d : 0.004) + Math.sin(t * 0.8 + p.r * 9) * 0.0002
          p.y -= Math.floor(p.y)
          p.x -= Math.floor(p.x)
          if (deep > 0 && p.y * H < wy + 10) continue
          g.globalAlpha = k * (0.25 + p.d * 0.45)
          g.beginPath()
          g.arc((p.x + (0.5 - px) * p.d * 0.04) * W, p.y * H, (snow > 0 ? 1.2 : bubbly > 0.5 ? 1.6 + p.r * 3 : 0.9) * p.d + 0.4, 0, 7)
          if (bubbly > 0.5 && !snow) {
            g.strokeStyle = '#e6fbff'
            g.lineWidth = 1.1
            g.stroke()
          } else {
            g.fillStyle = '#fff'
            g.fill()
          }
        }
      }
      if (POSTER && t === 0 && now - start > 1500) return
      raf = requestAnimationFrame(frame)
    }
    const start = performance.now()
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', move)
    }
  }, [])

  const to = (s: number, seconds?: number) => {
    const el = scroller.current!
    const max = el.scrollHeight - el.clientHeight
    const goal = (s / LAST) * max
    run.current?.stop()
    run.current = animate(el.scrollTop, goal, {
      duration: seconds ?? 0.9 + Math.sqrt(Math.abs(goal - el.scrollTop) / el.clientHeight) * 0.75,
      ease: seconds ? 'linear' : [0.45, 0, 0.15, 1],
      onUpdate: (v) => (el.scrollTop = v),
      onComplete: () => setAuto(false),
    })
  }
  const halt = () => {
    run.current?.stop()
    setAuto(false)
  }
  useEffect(() => () => run.current?.stop(), [])
  return (
    <div ref={scroller} className="stage ds" onWheel={halt} onTouchStart={halt} tabIndex={-1}>
      <style>{css}</style>
      <div ref={view} className="ds-view">
        <div ref={sun} className="ds-sun" />
        {ITEMS.map((it, i) => (
          <div key={i} ref={(n) => void (items.current[i] = n)} className="ds-item" style={{ width: it.w, zIndex: it.z, filter: it.blur ? `blur(${it.blur}px)` : undefined, visibility: 'hidden' }}>
            <div style={it.flip ? { transform: 'scaleX(-1)' } : undefined}>{it.el}</div>
          </div>
        ))}
        <div ref={water} className="ds-water">
          <svg viewBox="0 0 1600 90" preserveAspectRatio="none" aria-hidden>
            <path className="ds-crest" d="M-200 60q60-8 104-30 4 32 96 30t104-30q4 32 96 30t104-30q4 32 96 30t104-30q4 32 96 30t104-30q4 32 96 30t104-30q4 32 96 30t104-30q4 32 96 30t104-30q4 32 96 30t104-30q4 32 96 30V120H-200Z" />
          </svg>
          <div />
        </div>
        <div ref={rays} className="ds-rays" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} ref={(n) => void (cliffs.current[i] = n)} className="ds-cliff" style={{ [i % 2 ? 'right' : 'left']: 0, zIndex: i < 2 ? 15 : 17, width: i < 2 ? '34%' : '26%', visibility: 'hidden' }}>
            <Cliff seed={i * 5 + 2} fill={i < 2 ? '#222a52' : '#151b3a'} side={i % 2 ? -1 : 1} />
          </div>
        ))}
        <canvas ref={motes} className="ds-motes" />
        <div ref={dark} className="ds-dark" />
        <div ref={lure} className="ds-lure" />
        <div ref={beam} className="ds-beam" />
        <div ref={ui} className="overlay ds-ui">
          <div className="ds-gauge" aria-hidden>
            <div className="ds-tape">
              <div ref={tape}>
                {ticks.map((m) => (
                  <i key={m} data-major={m % 1000 === 0 || undefined}>
                    {m % 1000 === 0 ? (m < 0 ? `−${-m / 1000}` : m / 1000) + (m ? ' km' : '') : ''}
                  </i>
                ))}
              </div>
            </div>
            <span />
          </div>
          <p className="ds-num">
            <b ref={num}>8,849</b>
            <em>米</em>
          </p>
          {STOPS.map((s, i) => (
            <section key={s.at} ref={(n) => void (cards.current[i] = n)} className={`ds-card${i === 0 ? ' ds-first' : ''}`} style={{ visibility: 'hidden' }}>
              {i === 0 ? <h1>{s.t}</h1> : <h2>{s.t}</h2>}
              <p>{s.d}</p>
            </section>
          ))}
          <div className="dock">
            <button
              className="seg"
              aria-pressed={auto}
              onClick={() => {
                if (auto) return halt()
                const at = (scroller.current!.scrollTop / (scroller.current!.scrollHeight - scroller.current!.clientHeight)) * LAST
                if (at > LAST - 0.1) return to(0)
                to(LAST, (LAST - at) * 4.2)
                setAuto(true)
              }}
            >
              <span>{auto ? '停下' : stop === LAST ? '回到峰顶' : '自动下潜'}</span>
            </button>
            <span className="dock-sep" />
            {[0, 2, 4, 6, 8].map((i) => (
              <button
                key={i}
                className="seg"
                aria-pressed={stop === i}
                onClick={() => {
                  setAuto(false)
                  to(i)
                }}
              >
                {stop === i && <motion.span layoutId="ds-stop" className="seg-bg" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
                <span>{['峰顶', '', '云层', '', '海面', '', '鲸鱼', '', '海沟'][i]}</span>
              </button>
            ))}
          </div>
          <p className="hint">往下滚</p>
        </div>
      </div>
      <div style={{ height: `${LAST * 135}vh` }} />
    </div>
  )
}
const ANGLER = ITEMS.findIndex((i) => i.s === 7)
const SUB = ITEMS.findIndex((i) => i.s === 8 && i.y === 40)

const css = `
.ds { overflow: hidden auto; background: #9cc9ea; outline: 0; --fg: #fff; --fg-2: rgba(255,255,255,.86); }
.ds-view { position: sticky; top: 0; height: 100dvh; overflow: hidden; }
.ds-item { position: absolute; left: 0; top: 0; pointer-events: none; will-change: transform; }
.ds-item svg { display: block; width: 100%; height: auto; overflow: visible; }
.ds-sun { position: absolute; left: 62%; top: 0; z-index: 4; width: 190px; height: 190px; border-radius: 50%; background: #fff4cf; box-shadow: 0 0 90px 50px rgba(255,238,190,.6), 0 0 220px 130px rgba(255,214,150,.35); }
.ds-water { position: absolute; z-index: 13; left: 0; right: 0; top: 0; height: calc(100% + 180px); }
.ds-water svg { display: block; width: 100%; height: 90px; margin-bottom: -1px; }
.ds-crest { fill: var(--a); stroke: rgba(255,255,255,.75); stroke-width: 3; animation: ds-roll 7s linear infinite; }
@keyframes ds-roll { to { transform: translateX(200px); } }
.ds-water > div { height: calc(100% - 90px); background: linear-gradient(180deg, var(--a), var(--b)); }
.ds-rays { position: absolute; inset: -10% -20%; z-index: 14; mix-blend-mode: screen; background: repeating-conic-gradient(from 160deg at 60% -30%, rgba(200,250,255,.26) 0deg, transparent 2.5deg 4deg, rgba(200,250,255,.16) 6deg, transparent 8deg 11deg); -webkit-mask: linear-gradient(180deg, #000, transparent 78%); mask: linear-gradient(180deg, #000, transparent 78%); animation: ds-ray 9s ease-in-out infinite alternate; }
@keyframes ds-ray { from { transform: rotate(-1.6deg); } to { transform: rotate(1.8deg); } }
.ds-cliff { position: absolute; top: 0; height: 150%; pointer-events: none; }
.ds-cliff svg { width: 100%; height: 100%; display: block; }
.ds-motes { position: absolute; inset: 0; z-index: 19; width: 100%; height: 100%; pointer-events: none; }
.ds-dark { position: absolute; inset: 0; z-index: 20; pointer-events: none; opacity: 0; background: radial-gradient(circle max(210px, 21vw) at var(--lx, 70%) var(--ly, 50%), rgba(190,235,255,.12) 0%, rgba(20,50,80,.12) 45%, rgba(1,4,12,.9) 100%); }
.ds-lure { position: absolute; left: -90px; top: -90px; z-index: 21; width: 180px; height: 180px; opacity: 0; pointer-events: none; background: radial-gradient(circle, #f4ffd9 0 5%, rgba(214,255,150,.75) 8%, rgba(150,230,140,.24) 28%, transparent 66%); }
.ds-beam { position: absolute; left: -560px; top: -170px; z-index: 21; width: 560px; height: 420px; opacity: 0; pointer-events: none; background: linear-gradient(270deg, rgba(255,246,208,.62), rgba(255,240,190,.1) 78%, transparent); clip-path: polygon(100% 39%, 100% 42%, 0 100%, 0 34%); filter: blur(5px); }
.ds-ui { z-index: 30; pointer-events: none; --t: #fff; --glow: rgba(8,36,74,.55); }
.ds-ui[data-ink='true'] { --t: #12395f; --glow: rgba(255,255,255,.75); }
.ds-num, .ds-card, .ds-tape i { transition: color .45s, text-shadow .45s; }
.ds-gauge { position: absolute; left: clamp(14px, 2.2vw, 32px); top: 34%; height: 300px; width: 74px; transform: translateY(-50%); }
.ds-tape { position: absolute; inset: 0; overflow: hidden; -webkit-mask: linear-gradient(180deg, transparent, #000 30% 70%, transparent); mask: linear-gradient(180deg, transparent, #000 30% 70%, transparent); }
.ds-tape > div { position: absolute; left: 0; right: 0; top: 150px; }
.ds-tape i { display: block; position: relative; height: 34px; margin-top: 0; padding-left: 26px; font: 500 11px/1 var(--mono); font-style: normal; color: var(--t); opacity: .9; transform: translateY(-5px); }
.ds-tape i::before { content: ''; position: absolute; left: 0; top: 5px; width: 10px; height: 1.5px; background: var(--t); opacity: .65; }
.ds-tape i[data-major]::before { width: 18px; opacity: 1; }
.ds-gauge > span { position: absolute; left: -6px; top: 149px; width: 34px; height: 3px; border-radius: 2px; background: #ff5a3c; }
.ds-num { position: absolute; left: clamp(100px, 9vw, 140px); top: 34%; margin: 0; transform: translateY(-50%); color: var(--t); text-shadow: 0 2px 24px var(--glow); pointer-events: none !important; }
.ds-num b { font: 600 clamp(40px, 5.4vw, 80px)/1 var(--display); letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
.ds-num em { margin-left: 8px; font-size: 18px; }
.ds-card { position: absolute; left: clamp(100px, 9vw, 140px); top: calc(34% + 52px); width: min(340px, calc(100% - 140px)); color: var(--t); pointer-events: none !important; text-shadow: 0 1px 16px var(--glow), 0 0 3px var(--glow); }
.ds-card h1, .ds-card h2 { margin: 0; font: 600 clamp(24px, 2.3vw, 34px)/1.2 var(--display); letter-spacing: -.02em; }
.ds-card p { margin: 10px 0 0; font-size: 15px; line-height: 1.75; }
.ds .dock { pointer-events: auto; }
.ds .hint { color: #fff; text-shadow: 0 1px 10px rgba(8,36,74,.6); }
.ds .ds-flap { transform-origin: 44px 38px; animation: ds-flap .62s ease-in-out infinite alternate; }
@keyframes ds-flap { from { transform: scaleY(1); } to { transform: scaleY(-.55); } }
.ds .ds-flag { transform-origin: 80px 30px; animation: ds-flag .9s ease-in-out infinite alternate; }
@keyframes ds-flag { to { transform: skewY(9deg) scaleX(.93); } }
.ds .ds-tail { transform-origin: 130px 150px; animation: ds-wag 2.6s ease-in-out infinite alternate; }
.ds .ds-paddle { transform-origin: 150px 80px; animation: ds-wag 1.8s ease-in-out infinite alternate; }
@keyframes ds-wag { from { transform: rotate(-9deg); } to { transform: rotate(11deg); } }
.ds .ds-sway, .ds .ds-weed path { transform-box: fill-box; transform-origin: 50% 0; animation: ds-sway 2.8s ease-in-out infinite alternate; }
.ds .ds-weed path { transform-origin: 50% 100%; }
@keyframes ds-sway { from { transform: skewX(-7deg); } to { transform: skewX(8deg); } }
.ds .ds-arms { transform-origin: 340px 86px; animation: ds-sq 1.9s ease-in-out infinite alternate; }
@keyframes ds-sq { from { transform: scaleY(.8); } to { transform: scaleY(1.2) skewY(2deg); } }
.poster .ds { overflow: hidden; }
.poster .ds-ui { display: none; }
@media (max-width: 760px) {
  .ds-gauge { height: 220px; top: 24%; }
  .ds-gauge > span { top: 109px; }
  .ds-tape > div { top: 110px; }
  .ds-num { left: 88px; top: 24%; }
  .ds-card { left: 88px; top: calc(24% + 34px); width: calc(100% - 112px); }
  .ds-card p { font-size: 14px; line-height: 1.6; margin-top: 6px; }
  .ds .dock .seg { padding: 0 10px; flex: none; }
}
@media (prefers-reduced-motion: reduce) { .ds * { animation: none !important; } }
`
