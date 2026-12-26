import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

const read = () => window.location.hash.replace(/^#\/?/, '').split('?')[0]

/** shared-element name used by the clicked gallery card and the demo page */
export const STAGE_VT = 'demo-stage'

/** the demo the visitor came back from — Home names that card so the page shrinks into it — and how the index was left */
export const nav = { lastDemo: '', homeScroll: 0, homeQuery: '' }

/** ids of the last few demos opened, newest first */
export const recent = {
  list(): string[] {
    try {
      const v = JSON.parse(localStorage.getItem('lab-recent') ?? '[]')
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
    } catch {
      return []
    }
  },
  add(id: string) {
    try {
      localStorage.setItem('lab-recent', JSON.stringify([id, ...recent.list().filter((x) => x !== id)].slice(0, 8)))
    } catch {
      /* storage may be blocked; the list is only a convenience */
    }
  },
}

type VTDocument = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }

export const canMorph = () =>
  typeof document !== 'undefined' &&
  'startViewTransition' in document &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
  !location.search.includes('poster')

export function useHashRoute() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    let current = read()
    const on = () => {
      const next = read()
      if (next === current) return
      if (!current) nav.homeScroll = window.scrollY
      if (current) nav.lastDemo = current
      current = next
      const doc = document as VTDocument
      if (canMorph()) {
        document.documentElement.dataset.vt = next ? 'enter' : 'leave'
        const t = doc.startViewTransition!(() => flushSync(() => setRoute(next)))
        t.finished.finally(() => {
          delete document.documentElement.dataset.vt
          // names are only meaningful during the transition
          document.querySelectorAll<HTMLElement>('.card-media').forEach((el) => (el.style.viewTransitionName = ''))
        })
      } else {
        setRoute(next)
      }
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export const go = (id: string) => {
  window.location.hash = id ? `/${id}` : `/${nav.homeQuery}`
}
