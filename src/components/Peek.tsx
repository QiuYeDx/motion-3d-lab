import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { DemoMeta } from '../demos/registry'
import { swatch } from './Thumb'

/*
 * The card that appears beside a thumbnail when the pointer rests on it: bigger picture, what it does, tags. One card
 * serves the whole wall and moves from tile to tile.
 */

const W = 320
const H = 372
type Spot = { demo: DemoMeta; x: number; y: number; left: boolean }

export function usePeek() {
  const [spot, setSpot] = useState<Spot | null>(null)
  const timer = useRef(0)
  const open = useRef(false)
  open.current = !!spot

  const hide = useCallback(() => {
    clearTimeout(timer.current)
    setSpot(null)
  }, [])
  const show = useCallback((demo: DemoMeta, el: HTMLElement, now = false) => {
    clearTimeout(timer.current)
    const place = () => {
      const r = el.getBoundingClientRect()
      const left = r.right + 12 + W > window.innerWidth - 12
      const x = left ? r.left - 12 - W : r.right + 12
      // no room on either side (narrow window): do without
      if (x < 8) return setSpot(null)
      setSpot({ demo, x, y: Math.max(12, Math.min(window.innerHeight - H - 12, r.top - 24)), left })
    }
    // the first one waits for the pointer to rest; after that it follows quickly
    timer.current = window.setTimeout(place, now ? 0 : open.current ? 60 : 380)
  }, [])
  const leave = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setSpot(null), 90)
  }, [])
  useEffect(() => {
    window.addEventListener('scroll', hide, { passive: true })
    return () => {
      window.removeEventListener('scroll', hide)
      clearTimeout(timer.current)
    }
  }, [hide])
  return { spot, show, leave, hide }
}

export function Peek({ spot }: { spot: Spot | null }) {
  return (
    <AnimatePresence>
      {spot && (
        <motion.div
          className="peek"
          role="tooltip"
          id="peek"
          style={{ width: W, transformOrigin: spot.left ? '100% 30%' : '0% 30%' }}
          initial={{ opacity: 0, scale: 0.97, x: spot.x, y: spot.y }}
          animate={{ opacity: 1, scale: 1, x: spot.x, y: spot.y }}
          exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
          transition={{ type: 'spring', stiffness: 620, damping: 46 }}
        >
          <div className="peek-media" style={{ background: swatch(spot.demo) }}>
            <img key={spot.demo.id} src={`posters/${spot.demo.id}.webp`} alt="" />
          </div>
          <div className="peek-body">
            <h3>
              {spot.demo.title}
              <em>{spot.demo.en}</em>
            </h3>
            <p>{spot.demo.desc}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
