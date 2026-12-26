import { useEffect, useMemo, useRef, useState } from 'react'
import { demos, groups, type DemoMeta } from '../demos/registry'
import { entries, topicRows } from '../demos/topics'
import { nav, recent } from '../lib/router'
import { search, type Range } from '../lib/search'
import { CloseIcon, Mark, SearchIcon, swatch, Thumb } from './Thumb'

/*
 * Search from inside a demo, so jumping to another one does not need a trip home. A native modal dialog keeps the page
 * underneath still and gives the focus back afterwards.
 */

type Row = { demo: DemoMeta; title: Range[]; desc: Range[] }
const groupTitle = Object.fromEntries(groups.map((g) => [g.id, g.title]))

export default function QuickSearch({ current, onClose }: { current: DemoMeta; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)

  useEffect(() => {
    const d = dialog.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])

  const rows = useMemo<Row[]>(() => {
    if (query.trim()) return search(query).map((h) => ({ demo: h.entry.demo, title: h.title, desc: h.desc }))
    // nothing typed: where you have been, then neighbours of this demo by topic
    const seen = recent.list().filter((id) => id !== current.id)
    const mine = entries.find((e) => e.demo === current)!
    const near = entries
      .filter((e) => e.demo !== current && !seen.includes(e.demo.id))
      .map((e) => ({ e, k: e.topics.filter((t) => mine.topics.includes(t)).length + (e.demo.group === current.group ? 0.5 : 0) }))
      .sort((a, b) => b.k - a.k || Math.abs(a.e.no - mine.no) - Math.abs(b.e.no - mine.no))
      .slice(0, 6)
    return [...seen.flatMap((id) => demos.find((d) => d.id === id) ?? []).slice(0, 4), ...near.map((n) => n.e.demo)].map((demo) => ({ demo, title: [], desc: [] }))
  }, [query, current])
  const seenCount = query.trim() ? 0 : Math.min(4, recent.list().filter((id) => id !== current.id && demos.some((d) => d.id === id)).length)
  const active = Math.min(at, rows.length - 1)

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, rows])

  const open = (href: string) => {
    onClose()
    window.location.hash = href
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    // the page and the demo listen for keys on window; none of these are meant for them
    e.stopPropagation()
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (rows.length) setAt((active + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length)
    } else if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
      e.preventDefault()
      if (rows[active]) open(`/${rows[active].demo.id}`)
    } else if (e.key === 'Escape' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) {
      e.preventDefault()
      onClose()
    }
  }
  const option = (r: Row, i: number) => (
    <a
      key={r.demo.id}
      id={`qs-${i}`}
      role="option"
      aria-selected={i === active}
      tabIndex={-1}
      className="qs-row"
      href={`#/${r.demo.id}`}
      onPointerMove={() => i !== active && setAt(i)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        open(`/${r.demo.id}`)
      }}
    >
      <span className="qs-pic" style={{ background: swatch(r.demo) }}>
        <Thumb demo={r.demo} />
      </span>
      <span className="qs-text">
        <b>
          <Mark text={r.demo.title} ranges={r.title} />
          <em>{r.demo.en}</em>
        </b>
        <small>
          <Mark text={r.demo.desc} ranges={r.desc} />
        </small>
      </span>
      <span className="qs-group">{r.demo === current ? '正在看' : groupTitle[r.demo.group]}</span>
    </a>
  )

  return (
    <dialog
      ref={dialog}
      className="qs"
      aria-label="搜索 demo"
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="qs-box">
        <div className="qs-field">
          <SearchIcon />
          <input
            autoFocus
            value={query}
            placeholder="搜名字、题材，拼音也行"
            role="combobox"
            aria-expanded
            aria-controls="qs-list"
            aria-activedescendant={rows.length ? `qs-${active}` : undefined}
            aria-label="搜索 demo"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => {
              setQuery(e.target.value)
              setAt(0)
              list.current?.scrollTo(0, 0)
            }}
          />
          <button aria-label="关闭搜索" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <div ref={list} id="qs-list" className="qs-list" role="listbox" aria-label="结果">
          {rows.length ? (
            query.trim() ? (
              rows.map(option)
            ) : (
              <>
                {seenCount > 0 && <p className="qs-head">最近看过</p>}
                {rows.slice(0, seenCount).map(option)}
                <p className="qs-head">和“{current.title}”相近</p>
                {rows.slice(seenCount).map((r, i) => option(r, i + seenCount))}
              </>
            )
          ) : (
            <p className="qs-none">没有找到“{query.trim()}”，换个说法试试</p>
          )}
        </div>
        {!query.trim() && (
          <div className="qs-topics">
            {topicRows
              .flatMap((r) => r.topics)
              .map((t) => (
                <button
                  key={t.id}
                  className="cat-chip"
                  onClick={() => {
                    nav.homeScroll = 0
                    open(`/?t=${t.id}`)
                  }}
                >
                  {t.label}
                </button>
              ))}
          </div>
        )}
      </div>
    </dialog>
  )
}
