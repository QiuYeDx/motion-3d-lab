import { motion } from 'motion/react'
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { groups, type DemoMeta, type Group } from '../demos/registry'
import { entries, isTopic, passes, topicLabel, topicRows, type Entry, type Filter } from '../demos/topics'
import { nav, STAGE_VT } from '../lib/router'
import { search, type Range } from '../lib/search'
import { Peek, usePeek } from './Peek'
import { CloseIcon, Mark, SearchIcon, swatch, Thumb } from './Thumb'

/*
 * The index of the lab. A wall of thumbnails that fits a few screens, one search box, and two independent filters: how a
 * demo is made (group) and what it is about (topic). The state lives in the address, so a filtered view can be shared
 * and is still there after visiting a demo.
 */

type View = 'wall' | 'cards'
type Shown = { entry: Entry; title: Range[]; desc: Range[] }
const isGroup = (s: string | null): s is Group => groups.some((g) => g.id === s)

function readState() {
  const p = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const g = p.get('g')
  const t = p.get('t')
  return { query: p.get('q') ?? '', filter: { group: isGroup(g) ? g : 'all', topic: isTopic(t) ? t : null } as Filter }
}
const storedView = (): View => {
  try {
    return localStorage.getItem('lab-view') === 'cards' ? 'cards' : 'wall'
  } catch {
    return 'wall'
  }
}

export default function Catalog({ returning }: { returning: boolean }) {
  const [state, setState] = useState(readState)
  const [view, setView] = useState<View>(storedView)
  const { query, filter } = state
  const input = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const peek = usePeek()

  useEffect(() => {
    const p = new URLSearchParams()
    if (query.trim()) p.set('q', query.trim())
    if (filter.group !== 'all') p.set('g', filter.group)
    if (filter.topic) p.set('t', filter.topic)
    nav.homeQuery = [...p].length ? `?${p}` : ''
    // not on every keystroke: Safari refuses more than a hundred of these in half a minute
    const t = setTimeout(() => window.history.replaceState(window.history.state, '', `#/${nav.homeQuery}`), 250)
    return () => clearTimeout(t)
  }, [query, filter])
  useEffect(() => {
    // an address typed or followed while already here
    const on = () => /^#?\/?(\?|$)/.test(window.location.hash) && setState(readState())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  /** new results start at their beginning, but only if the reader has scrolled past it */
  const change = (next: Partial<typeof state>) => {
    peek.hide()
    setState((s) => ({ ...s, ...next }))
    const t = top.current!.getBoundingClientRect().top
    if (t < 0) window.scrollTo({ top: window.scrollY + t })
  }
  const setFilter = (f: Partial<Filter>) => change({ filter: { ...filter, ...f } })

  const deferred = useDeferredValue(query)
  const found = useMemo<Shown[] | null>(() => (deferred.trim() ? search(deferred) : null), [deferred])
  const pool = useMemo<Shown[]>(() => found ?? entries.map((entry) => ({ entry, title: [], desc: [] })), [found])
  const shown = useMemo(() => pool.filter((s) => passes(s.entry, filter)), [pool, filter])
  // what each choice would leave, given everything else that is chosen
  const counts = useMemo(() => {
    const g: Record<string, number> = { all: 0 }
    const t: Record<string, number> = {}
    for (const { entry: e } of pool) {
      if (passes(e, { group: 'all', topic: filter.topic })) {
        g.all++
        g[e.demo.group] = (g[e.demo.group] ?? 0) + 1
      }
      if (passes(e, { group: filter.group, topic: null })) for (const x of e.topics) t[x] = (t[x] ?? 0) + 1
    }
    return { g, t }
  }, [pool, filter])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.('input, textarea')
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        input.current!.focus()
        input.current!.select()
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  // after paging through demos the last one may be far from where the visit started: bring it into view
  useLayoutEffect(() => {
    if (!returning) return
    const el = results.current!.querySelector<HTMLElement>(`[data-demo="${nav.lastDemo}"]`)
    const r = el?.getBoundingClientRect()
    if (r && (r.top < 60 || r.bottom > window.innerHeight)) el!.scrollIntoView({ block: 'center' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const links = () => [...results.current!.querySelectorAll<HTMLAnchorElement>('a[data-demo]')]
  const move = useCallback((e: React.KeyboardEvent) => {
    if (!e.key.startsWith('Arrow') || e.altKey || e.metaKey || e.ctrlKey) return
    const all = links()
    const from = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-demo]')
    const i = from ? all.indexOf(from) : -1
    if (i < 0) return
    e.preventDefault()
    let to: HTMLElement | null = null
    if (e.key === 'ArrowLeft') to = all[i - 1]
    else if (e.key === 'ArrowRight') to = all[i + 1]
    else {
      // nearest tile in the next row up or down
      const dir = e.key === 'ArrowDown' ? 1 : -1
      const a = from!.getBoundingClientRect()
      let row: number | null = null
      let best = Infinity
      for (let k = i + dir; all[k]; k += dir) {
        const b = all[k].getBoundingClientRect()
        if (Math.abs(b.top - a.top) < 4) continue
        row ??= b.top
        if (Math.abs(b.top - row) > 4) break
        const d = Math.abs(b.left + b.width / 2 - a.left - a.width / 2)
        if (d < best) {
          best = d
          to = all[k]
        }
      }
      if (!to && dir < 0) to = input.current
    }
    to?.focus()
  }, [])
  const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      links()[0]?.focus()
    } else if (e.key === 'Enter' && query.trim()) {
      // the list may still be a keystroke behind
      const first = search(query).find((h) => passes(h.entry, filter))
      if (first) links().find((a) => a.dataset.demo === first.entry.demo.id)?.click()
    } else if (e.key === 'Escape') {
      if (query) change({ query: '' })
      else input.current!.blur()
    }
  }

  const filtered = filter.group !== 'all' || !!filter.topic
  const name = [filter.group !== 'all' && groups.find((g) => g.id === filter.group)!.title, filter.topic && topicLabel[filter.topic]].filter(Boolean).join(' · ')
  const lucky = () => links()[Math.floor(Math.random() * links().length)]?.click()
  const changeView = (v: View) => {
    peek.hide()
    setView(v)
    try {
      localStorage.setItem('lab-view', v)
    } catch {
      /* private mode: it just will not be remembered */
    }
  }

  const list = (items: Shown[]) =>
    view === 'wall' ? (
      <div className="wall">
        {items.map((s) => (
          <Tile key={s.entry.demo.id} s={s} returning={returning} onShow={peek.show} onLeave={peek.leave} />
        ))}
      </div>
    ) : (
      <div className="grid">
        {items.map((s, i) => (
          <Card key={s.entry.demo.id} s={s} span={spanFor(i, items.length)} returning={returning} />
        ))}
      </div>
    )

  return (
    <>
      <div ref={top} />
      <div className="cat-bar">
        <div className="wrap cat-bar-in">
          <div className="cat-search">
            <SearchIcon />
            <input
              ref={input}
              type="search"
              value={query}
              placeholder="搜名字、题材，拼音也行"
              aria-label="搜索 demo"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              onChange={(e) => change({ query: e.target.value })}
              onKeyDown={onInputKey}
            />
            {query ? (
              <button
                className="cat-clear"
                aria-label="清空搜索"
                onClick={() => {
                  change({ query: '' })
                  input.current!.focus()
                }}
              >
                <CloseIcon />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </div>
          <div className="cat-groups" role="group" aria-label="按做法分类">
            {filter.topic && (
              <button className="cat-on" aria-label={`取消题材：${topicLabel[filter.topic]}`} onClick={() => setFilter({ topic: null })}>
                {topicLabel[filter.topic]}
                <CloseIcon />
              </button>
            )}
            {[{ id: 'all' as const, title: '全部' }, ...groups].map((g) => (
              <button key={g.id} className="cat-group" aria-pressed={filter.group === g.id} disabled={!counts.g[g.id] && filter.group !== g.id} onClick={() => setFilter({ group: g.id })}>
                {filter.group === g.id && <motion.i layoutId="cat-group" transition={{ type: 'spring', stiffness: 520, damping: 42 }} />}
                <span>
                  {g.title} <em>{counts.g[g.id] || ''}</em>
                </span>
              </button>
            ))}
          </div>
          <div className="cat-view" role="group" aria-label="显示方式">
            <button aria-pressed={view === 'wall'} aria-label="总览，小图" title="总览" onClick={() => changeView('wall')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                {[1.5, 6.5, 11.5].flatMap((x) => [1.5, 6.5, 11.5].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="3" height="3" rx=".8" fill="currentColor" />))}
              </svg>
            </button>
            <button aria-pressed={view === 'cards'} aria-label="大图和说明" title="大图和说明" onClick={() => changeView('cards')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                {[1.5, 9].flatMap((x) => [1.5, 9].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="5.5" height="5.5" rx="1.2" fill="currentColor" />))}
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div className="wrap">
        <div className="cat-topics">
          {topicRows.map((r) => (
            <div key={r.label} className="cat-row" role="group" aria-label={r.label}>
              <span>{r.label}</span>
              <div>
                {r.topics.map((t) => (
                  <Chip key={t.id} label={t.label} n={counts.t[t.id] ?? 0} on={filter.topic === t.id} onClick={() => setFilter({ topic: filter.topic === t.id ? null : t.id })} />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="cat-sum" hidden={!shown.length}>
          <p aria-live="polite">
            {found ? (
              <>
                “{deferred.trim()}”{name && <> 在{name}里</>}找到 <b>{shown.length}</b> 个
              </>
            ) : (
              <>
                {name || '全部'} <b>{shown.length}</b> 个
              </>
            )}
          </p>
          {(filtered || found) && (
            <button onClick={() => change({ query: '', filter: { group: 'all', topic: null } })}>
              清除条件
            </button>
          )}
          {shown.length > 1 && (
            <button className="cat-lucky" onClick={lucky}>
              随便看一个
            </button>
          )}
        </div>

        <div ref={results} className="cat-results" onKeyDown={move}>
          {!shown.length ? (
            <div className="cat-none">
              <h2>没有找到</h2>
              {pool.length > 0 ? (
                <>
                  <p>
                    “{deferred.trim()}”不在{name}里，别的分类里有 {pool.length} 个。
                  </p>
                  <button className="cat-btn" onClick={() => setFilter({ group: 'all', topic: null })}>
                    看这 {pool.length} 个
                  </button>
                </>
              ) : (
                <p>没有和“{deferred.trim()}”有关的 demo。换个说法试试，比如“海”“齿轮”“猫”。</p>
              )}
            </div>
          ) : found || filter.topic ? (
            // a search is ranked, and a topic cuts across the groups: headings would only scatter a short list
            list(shown)
          ) : (
            groups.map((g) => {
              const items = shown.filter((s) => s.entry.demo.group === g.id)
              return items.length ? (
                <section key={g.id} className="cat-group-sec">
                  <header>
                    <h2>
                      {g.title} <em>{g.en}</em>
                    </h2>
                    <p>{g.desc}</p>
                  </header>
                  {list(items)}
                </section>
              ) : null
            })
          )}
        </div>
      </div>
      <Peek spot={peek.spot} />
    </>
  )
}

function Chip({ label, n, on, onClick }: { label: string; n: number; on: boolean; onClick: () => void }) {
  return (
    <button className="cat-chip" aria-pressed={on} disabled={!n && !on} onClick={onClick}>
      {label}
      <em>{n || ''}</em>
    </button>
  )
}

/** the clicked picture grows into the page (see router.ts) */
const lend = (e: React.MouseEvent<HTMLElement>) => {
  const media = e.currentTarget.querySelector<HTMLElement>('.card-media')
  if (media) media.style.viewTransitionName = STAGE_VT
}
const mediaStyle = (d: DemoMeta) => ({ viewTransitionName: nav.lastDemo === d.id ? STAGE_VT : undefined, background: swatch(d) })

function Tile({ s, returning, onShow, onLeave }: { s: Shown; returning: boolean; onShow: (d: DemoMeta, el: HTMLElement, now?: boolean) => void; onLeave: () => void }) {
  const d = s.entry.demo
  return (
    <a
      href={`#/${d.id}`}
      className="tile"
      data-demo={d.id}
      onClick={lend}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onShow(d, e.currentTarget)}
      onPointerLeave={onLeave}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onShow(d, e.currentTarget)}
      onBlur={onLeave}
    >
      <div className="card-media" style={mediaStyle(d)}>
        <Thumb demo={d} eager={returning && nav.lastDemo === d.id} />
      </div>
      <span className="tile-name">
        <Mark text={d.title} ranges={s.title} />
      </span>
      <span className="sr">{d.en}</span>
    </a>
  )
}

/** 6-column grid: rows of thirds; leftovers become leading half-width rows so no row is ragged */
function spanFor(i: number, n: number) {
  if (n < 3) return 2
  const halves = n % 3 === 1 ? 4 : n % 3 === 2 ? 2 : 0
  return i < halves ? 3 : 2
}

function Card({ s, span, returning }: { s: Shown; span: number; returning: boolean }) {
  const [poster, setPoster] = useState(true)
  const d = s.entry.demo
  return (
    <a href={`#/${d.id}`} className="card" data-span={span} data-demo={d.id} onClick={lend}>
      <div className="card-media" style={mediaStyle(d)}>
        {poster && <img src={`posters/${d.id}.webp`} alt="" loading={returning && nav.lastDemo === d.id ? 'eager' : 'lazy'} onError={() => setPoster(false)} />}
      </div>
      {/* outside the media box so it doesn't get scaled up by the morph */}
      <span className={`card-no theme-${d.theme}`}>{String(s.entry.no).padStart(2, '0')}</span>
      <div className="card-body">
        <h3>
          <Mark text={d.title} ranges={s.title} />
          <em>{d.en}</em>
        </h3>
        <p>
          <Mark text={d.desc} ranges={s.desc} />
        </p>
        <ul className="tags">
          {d.tags.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    </a>
  )
}
