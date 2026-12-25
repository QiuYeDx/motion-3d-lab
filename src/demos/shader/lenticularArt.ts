import * as THREE from 'three'

/** the three prints: layers for the 3D card, two pictures for the flip card, twelve frames for the moving one */
const W = 768
const H = 1075
type G = CanvasRenderingContext2D

function canvas(w = W, h = H): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })!]
}
function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.NoColorSpace
  t.anisotropy = 8
  return t
}
const rand = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const grad = (g: G, stops: [number, string][], y0 = 0, y1 = H) => {
  const l = g.createLinearGradient(0, y0, 0, y1)
  for (const [k, c] of stops) l.addColorStop(k, c)
  return l
}
const disc = (g: G, x: number, y: number, r: number, c: string | CanvasGradient) => {
  g.fillStyle = c
  g.beginPath()
  g.arc(x, y, r, 0, 7)
  g.fill()
}
const oval = (g: G, x: number, y: number, a: number, b: number, c: string | CanvasGradient, rot = 0) => {
  g.fillStyle = c
  g.beginPath()
  g.ellipse(x, y, a, b, rot, 0, 7)
  g.fill()
}

/* ------------------------------------------------------------------ 1 · space cat, five layers */
function starShape(g: G, x: number, y: number, r: number, c: string) {
  g.fillStyle = c
  g.beginPath()
  for (let i = 0; i < 8; i++) g.lineTo(x + Math.cos((i / 8) * Math.PI * 2) * (i % 2 ? r * 0.26 : r), y + Math.sin((i / 8) * Math.PI * 2) * (i % 2 ? r * 0.26 : r))
  g.fill()
}
function sky() {
  const [c, g] = canvas()
  g.fillStyle = grad(g, [[0, '#1b1150'], [0.45, '#5a2a9c'], [0.8, '#e0569a'], [1, '#ffb27a']])
  g.fillRect(0, 0, W, H)
  const r = rand(77)
  for (let i = 0; i < 16; i++) {
    const x = r() * W
    const y = r() * H * 0.7
    const q = 120 + r() * 170
    const l = g.createRadialGradient(x, y, 0, x, y, q)
    l.addColorStop(0, ['rgba(255,120,200,.2)', 'rgba(90,140,255,.22)', 'rgba(255,190,120,.14)'][i % 3])
    l.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = l
    g.fillRect(0, 0, W, H)
  }
  for (let i = 0; i < 260; i++) disc(g, r() * W, r() * H * 0.86, 0.8 + r() * 2.4, `rgba(255,244,220,${0.4 + r() * 0.6})`)
  for (let i = 0; i < 12; i++) starShape(g, r() * W, r() * H * 0.7, 10 + r() * 12, '#fff2cf')
  return c
}
function planet() {
  const [c, g] = canvas()
  const x = 505
  const y = 330
  const R = 168
  const ring = (front: boolean) => {
    g.save()
    g.translate(x, y)
    g.rotate(-0.38)
    g.beginPath()
    g.rect(-500, front ? 0 : -400, 1000, 400)
    g.clip()
    for (const [a, w, col] of [[262, 34, '#ffd98a'], [226, 18, '#ff9f7a'], [298, 10, '#fff0c9']] as const) {
      g.strokeStyle = col
      g.lineWidth = w
      g.beginPath()
      g.ellipse(0, 0, a, a * 0.27, 0, 0, 7)
      g.stroke()
    }
    g.restore()
  }
  ring(false)
  g.save()
  g.beginPath()
  g.arc(x, y, R, 0, 7)
  g.clip()
  g.fillStyle = '#ff7a5c'
  g.fillRect(0, 0, W, H)
  g.translate(x, y)
  g.rotate(-0.38)
  const bands = ['#ffb37a', '#ff8f66', '#f2618a', '#ffa66e', '#d9477f', '#ff8f66']
  bands.forEach((b, i) => oval(g, 0, -140 + i * 56, 230, 22 + (i % 3) * 9, b))
  g.setTransform(1, 0, 0, 1, 0, 0)
  const l = g.createRadialGradient(x - 70, y - 80, 30, x, y, R * 1.12)
  l.addColorStop(0, 'rgba(255,255,255,.34)')
  l.addColorStop(0.45, 'rgba(255,255,255,0)')
  l.addColorStop(1, 'rgba(60,10,90,.72)')
  g.fillStyle = l
  g.fillRect(0, 0, W, H)
  g.restore()
  ring(true)
  return c
}
function moons() {
  const [c, g] = canvas()
  const ball = (x: number, y: number, r: number, a: string, b: string) => {
    const l = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r)
    l.addColorStop(0, a)
    l.addColorStop(1, b)
    disc(g, x, y, r, l)
  }
  ball(150, 250, 62, '#c9f3ff', '#3f7ad0')
  oval(g, 132, 236, 14, 10, 'rgba(40,90,170,.35)')
  oval(g, 172, 276, 18, 12, 'rgba(40,90,170,.35)')
  ball(640, 640, 36, '#fff0c9', '#e88b4a')
  // a rocket on its way
  g.save()
  g.translate(196, 585)
  g.rotate(-0.75)
  g.fillStyle = 'rgba(255,240,210,.5)'
  for (let i = 0; i < 6; i++) disc(g, -96 - i * 26, Math.sin(i * 1.4) * 7, 15 - i * 2, 'rgba(255,240,215,.75)')
  g.fillStyle = '#ffb648'
  g.beginPath()
  g.moveTo(-58, -14)
  g.quadraticCurveTo(-118, 0, -58, 14)
  g.fill()
  g.fillStyle = '#e8433d'
  g.beginPath()
  g.moveTo(-60, -34)
  g.lineTo(-24, -12)
  g.lineTo(-24, 12)
  g.lineTo(-60, 34)
  g.fill()
  g.fillStyle = '#fff6ea'
  g.beginPath()
  g.moveTo(-58, -20)
  g.quadraticCurveTo(20, -34, 66, 0)
  g.quadraticCurveTo(20, 34, -58, 20)
  g.fill()
  g.fillStyle = '#e8433d'
  g.beginPath()
  g.moveTo(34, -18)
  g.quadraticCurveTo(54, -10, 66, 0)
  g.quadraticCurveTo(54, 10, 34, 18)
  g.fill()
  disc(g, 4, 0, 12, '#2f3a86')
  disc(g, 4, 0, 8, '#8fdcff')
  g.restore()
  return c
}
function cat() {
  const [c, g] = canvas()
  g.save()
  g.translate(395, 655)
  g.rotate(0.13)
  const suit = '#fbf5ff'
  const shade = '#cdbdf0'
  // tail, pack, limbs, body, helmet
  g.lineCap = 'round'
  g.strokeStyle = '#f59b43'
  g.lineWidth = 30
  g.beginPath()
  g.moveTo(74, 150)
  g.bezierCurveTo(190, 190, 215, 60, 172, 20)
  g.stroke()
  g.strokeStyle = '#fff3df'
  g.lineWidth = 30
  g.beginPath()
  g.moveTo(178, 34)
  g.lineTo(172, 20)
  g.stroke()
  g.fillStyle = '#7a5bd6'
  g.beginPath()
  g.roundRect(-104, 18, 208, 142, 34)
  g.fill()
  const limb = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    g.strokeStyle = shade
    g.lineWidth = w + 8
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
    g.strokeStyle = suit
    g.lineWidth = w
    g.beginPath()
    g.moveTo(x0 - 3, y0 - 3)
    g.lineTo(x1 - 3, y1 - 3)
    g.stroke()
  }
  limb(-40, 170, -78, 250, 50)
  limb(42, 170, 62, 256, 50)
  disc(g, -84, 262, 34, '#e8433d')
  disc(g, 66, 268, 34, '#e8433d')
  limb(-72, 60, -150, -10, 42)
  limb(72, 62, 150, 104, 42)
  disc(g, -156, -18, 27, '#e8433d')
  disc(g, 158, 110, 27, '#e8433d')
  oval(g, 4, 108, 92, 100, shade)
  oval(g, 0, 104, 90, 98, suit)
  g.fillStyle = '#5b46b0'
  g.beginPath()
  g.roundRect(-42, 84, 84, 54, 12)
  g.fill()
  disc(g, -20, 104, 8, '#ff6f61')
  disc(g, 4, 104, 8, '#ffd15c')
  disc(g, 26, 104, 8, '#67e0a3')
  g.fillStyle = '#cbb9ff'
  g.fillRect(-28, 121, 56, 7)
  disc(g, 0, -72, 138, shade)
  disc(g, -3, -76, 134, suit)
  const v = g.createLinearGradient(0, -180, 0, 30)
  v.addColorStop(0, '#3b2f8f')
  v.addColorStop(1, '#7a4fc4')
  disc(g, 0, -74, 112, v)
  // the cat itself
  g.save()
  g.beginPath()
  g.arc(0, -74, 110, 0, 7)
  g.clip()
  const fur = '#f7a64b'
  for (const d of [-1, 1]) {
    g.fillStyle = fur
    g.beginPath()
    g.moveTo(d * 78, -84)
    g.lineTo(d * 74, -168)
    g.lineTo(d * 18, -124)
    g.fill()
    g.fillStyle = '#ffc3b0'
    g.beginPath()
    g.moveTo(d * 66, -100)
    g.lineTo(d * 65, -146)
    g.lineTo(d * 32, -120)
    g.fill()
  }
  oval(g, 0, -54, 88, 76, fur)
  oval(g, 0, -26, 48, 36, '#fff3df')
  g.fillStyle = '#d9772b'
  for (const x of [-22, 0, 22]) {
    g.beginPath()
    g.roundRect(x - 5, -128 + Math.abs(x) * 0.25, 10, 28, 5)
    g.fill()
  }
  for (const d of [-1, 1]) {
    oval(g, d * 38, -62, 17, 20, '#2a1c3f')
    disc(g, d * 38 - 5, -69, 6.5, '#fff')
    oval(g, d * 62, -34, 14, 9, 'rgba(255,110,110,.5)')
    g.strokeStyle = 'rgba(255,255,255,.85)'
    g.lineWidth = 3
    for (const k of [-1, 1]) {
      g.beginPath()
      g.moveTo(d * 48, -27 + k * 4)
      g.lineTo(d * 92, -29 + k * 13)
      g.stroke()
    }
  }
  oval(g, 0, -40, 8, 6, '#e0566a')
  g.strokeStyle = '#8a4a2c'
  g.lineWidth = 4
  g.beginPath()
  g.arc(-9, -31, 9, 0.1, Math.PI - 0.3)
  g.stroke()
  g.beginPath()
  g.arc(9, -31, 9, 0.3, Math.PI - 0.1)
  g.stroke()
  g.restore()
  g.strokeStyle = 'rgba(255,255,255,.6)'
  g.lineWidth = 11
  g.beginPath()
  g.arc(0, -74, 92, 3.5, 4.3)
  g.stroke()
  g.beginPath()
  g.arc(0, -74, 92, 4.5, 4.62)
  g.stroke()
  g.restore()
  return c
}
function front() {
  const [c, g] = canvas()
  const l = grad(g, [[0, '#6a36b8'], [1, '#2a1366']], 850, H)
  g.fillStyle = l
  g.beginPath()
  g.moveTo(-10, H)
  g.lineTo(-10, 940)
  g.bezierCurveTo(160, 840, 330, 960, 470, 930)
  g.bezierCurveTo(600, 900, 680, 850, W + 10, 900)
  g.lineTo(W + 10, H)
  g.fill()
  g.strokeStyle = 'rgba(255,190,240,.65)'
  g.lineWidth = 5
  g.beginPath()
  g.moveTo(-10, 940)
  g.bezierCurveTo(160, 840, 330, 960, 470, 930)
  g.bezierCurveTo(600, 900, 680, 850, W + 10, 900)
  g.stroke()
  for (const [x, y, a] of [[130, 975, 62], [350, 1010, 44], [600, 985, 74]]) {
    oval(g, x, y, a, a * 0.3, '#2a1366')
    oval(g, x, y + 5, a * 0.86, a * 0.22, '#472090')
  }
  g.lineJoin = 'round'
  for (const [t, x, y, s, rot] of [['喵', 196, 168, 140, -0.16], ['!', 306, 160, 122, 0.1]] as const) {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    g.font = `900 ${s}px "PingFang SC", "Microsoft YaHei", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineWidth = 30
    g.strokeStyle = '#2a1366'
    g.strokeText(t, 6, 10)
    g.lineWidth = 20
    g.strokeStyle = '#fff'
    g.strokeText(t, 0, 0)
    g.fillStyle = '#ffcf3f'
    g.fillText(t, 0, 0)
    g.restore()
  }
  starShape(g, 672, 160, 34, '#fff2cf')
  starShape(g, 118, 790, 26, '#ffd98a')
  starShape(g, 694, 806, 30, '#ffd98a')
  return c
}

/* ------------------------------------------------------------------ 2 · the same street, noon and midnight */
function street(night: boolean) {
  const [c, g] = canvas()
  g.fillStyle = night ? grad(g, [[0, '#0b1238'], [0.6, '#2b2a72'], [1, '#6a3f86']]) : grad(g, [[0, '#4fb4e8'], [0.62, '#bfe9f2'], [1, '#fff2cf']])
  g.fillRect(0, 0, W, H)
  const r = rand(night ? 5 : 8)
  if (night) {
    for (let i = 0; i < 160; i++) disc(g, r() * W, r() * 620, 0.8 + r() * 2.2, `rgba(255,248,220,${0.4 + r() * 0.6})`)
    const l = g.createRadialGradient(560, 210, 60, 560, 210, 260)
    l.addColorStop(0, 'rgba(255,240,190,.42)')
    l.addColorStop(1, 'rgba(255,240,190,0)')
    g.fillStyle = l
    g.fillRect(0, 0, W, H)
    disc(g, 560, 210, 78, '#fff0bf')
    disc(g, 535, 195, 13, '#ecd592')
    disc(g, 582, 236, 18, '#ecd592')
  } else {
    disc(g, 560, 210, 118, 'rgba(255,255,255,.35)')
    disc(g, 560, 210, 78, '#ffd84f')
    for (const [x, y, s] of [[170, 200, 1], [330, 380, 0.7], [680, 430, 0.8]]) for (const [a, b, q] of [[-60, 8, 38], [-18, -14, 52], [36, -4, 44], [76, 12, 30], [0, 18, 46]]) disc(g, x + a * s, y + b * s, q * s, '#fff')
  }
  const house = (x: number, w: number, top: number, day: string, dark: string, roof: string, roofN: string, cols: number, rows: number, kind: number) => {
    g.fillStyle = night ? dark : day
    g.fillRect(x, top, w, 920 - top)
    g.fillStyle = night ? 'rgba(0,0,20,.28)' : 'rgba(90,50,60,.12)'
    g.fillRect(x + w * 0.82, top, w * 0.18, 920 - top)
    g.fillStyle = night ? roofN : roof
    g.beginPath()
    if (kind === 0) {
      g.moveTo(x - 14, top)
      g.lineTo(x + w / 2, top - w * 0.62)
      g.lineTo(x + w + 14, top)
    } else if (kind === 1) {
      g.moveTo(x - 10, top)
      g.lineTo(x + 18, top - 66)
      g.lineTo(x + w - 18, top - 66)
      g.lineTo(x + w + 10, top)
    } else g.arc(x + w / 2, top, w / 2 + 6, Math.PI, 0)
    g.fill()
    const cw = w / cols
    const rh = (850 - top) / rows
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const on = night && r() < 0.68
        const wx = x + cw * (i + 0.24)
        const wy = top + 24 + rh * j
        g.fillStyle = night ? (on ? '#ffd46b' : '#141a48') : '#5d8fb0'
        g.beginPath()
        g.roundRect(wx, wy, cw * 0.52, rh * 0.56, [cw * 0.26, cw * 0.26, 3, 3])
        g.fill()
        if (!night) {
          g.fillStyle = 'rgba(255,255,255,.5)'
          g.fillRect(wx + 4, wy + rh * 0.2, 6, rh * 0.28)
        }
        g.fillStyle = night ? 'rgba(255,255,255,.16)' : '#fff'
        g.fillRect(wx - 5, wy + rh * 0.56, cw * 0.52 + 10, 7)
      }
  }
  house(-20, 190, 540, '#f7a58c', '#4a2f6e', '#c84a3a', '#2a1a52', 3, 4, 0)
  house(168, 150, 440, '#ffe0a0', '#59407c', '#5e8f7a', '#1f2458', 2, 5, 1)
  house(316, 200, 590, '#a9dccb', '#2f3f7c', '#e07b4a', '#332060', 3, 3, 2)
  house(512, 140, 480, '#f6b8c6', '#4a3a80', '#7a5a9c', '#241a50', 2, 5, 0)
  house(650, 150, 570, '#fff0d0', '#54417e', '#3f77a8', '#1f1f56', 2, 4, 1)
  g.fillStyle = night ? '#1b1b4a' : '#d9c6a8'
  g.fillRect(0, 918, W, H)
  g.fillStyle = night ? '#25245c' : '#efe0c2'
  g.fillRect(0, 918, W, 20)
  for (const x of [96, 430, 700]) {
    if (night) {
      const l = g.createRadialGradient(x, 748, 4, x, 748, 170)
      l.addColorStop(0, 'rgba(255,214,120,.75)')
      l.addColorStop(1, 'rgba(255,190,90,0)')
      g.fillStyle = l
      g.fillRect(x - 170, 578, 340, 340)
      oval(g, x, 955, 110, 20, 'rgba(255,205,110,.32)')
    }
    g.fillStyle = night ? '#0c0f30' : '#3c4a5c'
    g.fillRect(x - 5, 760, 10, 180)
    g.fillRect(x - 13, 930, 26, 12)
    disc(g, x, 748, 21, night ? '#fff0b8' : '#eef6f8')
    g.fillStyle = night ? '#0c0f30' : '#3c4a5c'
    g.fillRect(x - 17, 723, 34, 7)
  }
  // by day a kite and a cat on the wall, by night the cat has moved and an owl takes over
  g.fillStyle = night ? '#0a0c28' : '#2f2a36'
  const kx = night ? 300 : 566
  oval(g, kx, 962, 38, 27, g.fillStyle)
  disc(g, kx + 36, 934, 20, g.fillStyle)
  for (const d of [-1, 1]) {
    g.beginPath()
    g.moveTo(kx + 36 + d * 18, 932)
    g.lineTo(kx + 36 + d * 16, 902)
    g.lineTo(kx + 36 + d * 3, 918)
    g.fill()
    if (night) disc(g, kx + 36 + d * 8, 932, 4.5, '#ffe45c')
  }
  g.strokeStyle = night ? '#0a0c28' : '#2f2a36'
  g.lineWidth = 11
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(kx - 34, 972)
  g.quadraticCurveTo(kx - 86, 972, kx - 78, 922)
  g.stroke()
  g.font = '900 104px "PingFang SC", "Microsoft YaHei", sans-serif'
  g.textAlign = 'left'
  g.fillStyle = night ? '#ffd46b' : '#fff'
  g.fillText(night ? '晚安' : '早安', 52, 150)
  return c
}

/* ------------------------------------------------------------------ 3 · a lotus opening in twelve frames */
export const FRAMES = 12
function lotus() {
  const fw = 512
  const fh = 717
  const [c, g] = canvas(fw * 4, fh * 3)
  const petal = (len: number, wid: number, a: string, b: string) => {
    const l = g.createLinearGradient(0, 0, 0, -len)
    l.addColorStop(0, a)
    l.addColorStop(1, b)
    g.fillStyle = l
    g.beginPath()
    g.moveTo(0, 0)
    g.bezierCurveTo(-wid, -len * 0.3, -wid * 0.9, -len * 0.75, 0, -len)
    g.bezierCurveTo(wid * 0.9, -len * 0.75, wid, -len * 0.3, 0, 0)
    g.fill()
    g.strokeStyle = 'rgba(200,40,110,.35)'
    g.lineWidth = 1.6
    g.stroke()
    g.strokeStyle = 'rgba(255,255,255,.35)'
    for (const k of [-0.4, 0, 0.4]) {
      g.beginPath()
      g.moveTo(0, -len * 0.12)
      g.quadraticCurveTo(k * wid * 1.3, -len * 0.5, k * wid * 0.4, -len * 0.88)
      g.stroke()
    }
  }
  for (let f = 0; f < FRAMES; f++) {
    const u = f / (FRAMES - 1)
    const o = u * u * (3 - 2 * u)
    g.save()
    g.beginPath()
    g.rect((f % 4) * fw, Math.floor(f / 4) * fh, fw, fh)
    g.clip()
    g.translate((f % 4) * fw, Math.floor(f / 4) * fh)
    const mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * o)).join(',')})`
    const l = g.createLinearGradient(0, 0, 0, fh)
    l.addColorStop(0, mix([16, 48, 74], [255, 196, 150]))
    l.addColorStop(0.62, mix([26, 98, 108], [255, 226, 190]))
    l.addColorStop(0.63, mix([12, 62, 74], [94, 172, 160]))
    l.addColorStop(1, mix([6, 30, 46], [28, 106, 112]))
    g.fillStyle = l
    g.fillRect(0, 0, fw, fh)
    disc(g, 256, 440 - o * 250, 92, mix([255, 150, 90], [255, 244, 214]))
    g.fillStyle = l
    g.fillRect(0, fh * 0.63, fw, fh)
    for (let i = 0; i < 9; i++) oval(g, 256 + Math.sin(i * 2.3 + u * 3) * 22, 468 + i * 27, 74 - i * 5, 3, `rgba(255,236,200,${0.12 + 0.3 * o})`)
    // reeds
    g.strokeStyle = mix([8, 40, 50], [58, 122, 92])
    g.lineCap = 'round'
    for (let i = 0; i < 9; i++) {
      const x = i < 5 ? 16 + i * 17 : 420 + (i - 5) * 22
      g.lineWidth = 6
      g.beginPath()
      g.moveTo(x, 480)
      g.quadraticCurveTo(x, 360, x + Math.sin(i * 1.9 + u * 2.4) * 26, 250 + ((i * 53) % 90))
      g.stroke()
    }
    const pad = (x: number, y: number, a: number, t: number) => {
      oval(g, x + 5, y + 8, a, a * 0.3, 'rgba(0,30,40,.35)')
      oval(g, x, y, a, a * 0.3, mix([22, 92, 78], [62, 158, 98]))
      g.strokeStyle = 'rgba(200,255,200,.28)'
      g.lineWidth = 2
      for (let k = 0; k < 9; k++) {
        const q = (k / 9) * Math.PI * 2 + t
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + Math.cos(q) * a * 0.9, y + Math.sin(q) * a * 0.27)
        g.stroke()
      }
    }
    pad(110, 520, 96, 0.3)
    pad(420, 545, 112, 1)
    pad(250, 640, 150, 0.6)
    g.save()
    g.translate(256, 588)
    const s = 1.02 + o * 0.24
    g.scale(s, s)
    // back petals first; every ring opens later and less than the one outside it
    const ring = (n: number, spread: number, len: number, wid: number, a: string, b: string, lag: number) => {
      const p = Math.min(1, Math.max(0, (u - lag) / (1 - lag)))
      const q = p * p * (3 - 2 * p)
      const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => Math.abs(y - (n - 1) / 2) - Math.abs(x - (n - 1) / 2))
      for (const i of order) {
        const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
        g.save()
        g.rotate(t * (0.12 + spread * q))
        petal(len * (1 - Math.abs(t) * 0.12 * q), wid * (0.62 + 0.38 * q), a, b)
        g.restore()
      }
    }
    ring(9, 1.42, 206, 44, '#ffe1ea', '#ff6fa5', 0)
    ring(8, 1.1, 196, 46, '#ffeaf0', '#ff8ab6', 0.12)
    ring(7, 0.8, 176, 46, '#fff1f4', '#ff9fc4', 0.26)
    if (o > 0.35) {
      const h = (o - 0.35) / 0.65
      oval(g, 0, -62 - h * 14, 36, 17, '#e9c23f')
      for (let i = 0; i < 15; i++) {
        g.strokeStyle = '#f8df7a'
        g.lineWidth = 3
        g.beginPath()
        g.moveTo((i - 7) * 4.5, -60)
        g.lineTo((i - 7) * 7, -88 - h * 22 + Math.abs(i - 7) * 2)
        g.stroke()
        disc(g, (i - 7) * 7, -90 - h * 22 + Math.abs(i - 7) * 2, 3.6, '#fff0a8')
      }
    }
    ring(6, 1.28, 138, 47, '#fff6f8', '#ffb3d0', 0.3)
    ring(4, 1.62, 100, 45, '#ffffff', '#ffc6dc', 0.42)
    g.restore()
    // a dragonfly comes in over the last frames
    if (u > 0.4) {
      const k = (u - 0.4) / 0.6
      g.save()
      g.translate(560 - k * 236, 90 + k * 150 + Math.sin(k * 9) * 12)
      g.rotate(-0.5 + k * 0.35)
      const flap = f % 2 ? 0.45 : 0.1
      for (const d of [-1, 1]) for (const e of [0, 1]) oval(g, 6 + e * 16, d * 34, 9, 36, 'rgba(225,250,255,.72)', d * (flap + e * 0.3 - 0.15))
      g.strokeStyle = '#c2342e'
      g.lineWidth = 8
      g.beginPath()
      g.moveTo(8, 0)
      g.lineTo(84, 0)
      g.stroke()
      disc(g, 0, 0, 11, '#c2342e')
      disc(g, -9, 0, 9, '#5a1f2a')
      g.restore()
    }
    g.restore()
  }
  return c
}

export function buildArt() {
  return { layers: [sky(), planet(), moons(), cat(), front()].map(tex), flip: [street(false), street(true)].map(tex), frames: tex(lotus()) }
}
