import { motion } from 'motion/react'
import { useLayoutEffect, useState } from 'react'
import { demos } from '../demos/registry'
import { nav } from '../lib/router'
import Catalog from './Catalog'

const ease = [0.23, 1, 0.32, 1] as const

export default function Home() {
  const [returning] = useState(() => nav.lastDemo !== '')
  // runs inside the view-transition update, so the returning tile is on screen for the "new" snapshot
  useLayoutEffect(() => {
    window.scrollTo(0, nav.homeScroll)
  }, [])
  const enter = (delay: number) => ({ initial: returning ? false : { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, delay, ease } }) as const

  return (
    <main className="home">
      <header className="wrap home-hero">
        <motion.h1 {...enter(0)}>Motion 3D Lab</motion.h1>
        <motion.p className="lede" {...enter(0.06)}>
          {demos.length} 个 3D 创意小样，用 React、Three.js 和 Motion 写成。每个都可以直接拆进产品页、首页和 Landing 页，做主视觉或“配菜”。
        </motion.p>
      </header>
      <Catalog returning={returning} />
      <footer className="home-foot">
        <span className="home-keys">/ 搜索 · 方向键在小图间移动 · demo 里按 Esc 返回，Alt + ← / → 切换，⌘ / Ctrl + K 搜索</span>
        <span>motion-3d-lab</span>
      </footer>
    </main>
  )
}
