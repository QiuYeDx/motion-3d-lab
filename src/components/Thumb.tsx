import { useState } from 'react'
import type { DemoMeta } from '../demos/registry'
import type { Range } from '../lib/search'
import { pieces } from '../lib/search'

/** small picture of a demo; a demo without a thumbnail yet (see scripts/thumbs.mjs) falls back to its poster */
export function Thumb({ demo, eager = false }: { demo: DemoMeta; eager?: boolean }) {
  const [src, setSrc] = useState<'thumbs' | 'posters' | null>('thumbs')
  if (!src) return null
  return <img src={`${src}/${demo.id}.webp`} alt="" width={400} height={250} loading={eager ? 'eager' : 'lazy'} decoding={eager ? 'sync' : 'async'} draggable={false} onError={() => setSrc(src === 'thumbs' ? 'posters' : null)} />
}

export const swatch = (d: DemoMeta) => `radial-gradient(120% 90% at 70% 30%, ${d.swatch[1]}55, ${d.swatch[0]} 70%)`

/** text with the matched part marked */
export function Mark({ text, ranges }: { text: string; ranges: Range[] }) {
  return (
    <>
      {pieces(text, ranges).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
    </>
  )
}

export function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      <circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="m10.5 10.5 3.4 3.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
export function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <path d="m3.5 3.5 7 7m0-7-7 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
