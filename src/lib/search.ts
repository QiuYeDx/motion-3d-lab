import { groups } from '../demos/registry'
import { entries, topicLabel, type Entry } from '../demos/topics'
import { findPinyin } from './pinyin'

/*
 * Search over a couple of hundred demos: plain scoring, no index. Every word of the query has to match something. Where
 * it matched decides the order: title first, then the English name, pinyin, tags and topics, and the description last.
 */

export type Range = [number, number]
export type Hit = { entry: Entry; score: number; title: Range[]; desc: Range[] }

const groupTitle = Object.fromEntries(groups.map((g) => [g.id, g.title]))
const norm = (s: string) => s.toLowerCase().normalize('NFKC')
const latin = /^[a-z0-9]+$/
/** the query starts a word: "ring" finds "Saturn Rings", not "Spring" */
const atWord = (text: string, q: string) => {
  for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + 1)) if (i === 0 || !/[a-z0-9]/.test(text[i - 1])) return true
  return false
}

type Doc = { entry: Entry; title: string; en: string; desc: string; id: string; tags: string; about: string; words: string }
const docs: Doc[] = entries.map((entry) => {
  const d = entry.demo
  return {
    entry,
    title: norm(d.title),
    en: norm(d.en),
    desc: norm(d.desc),
    id: d.id,
    tags: norm(d.tags.join(' · ')),
    about: norm([groupTitle[d.group], ...entry.topics.map((t) => topicLabel[t])].join(' · ')),
    words: norm(entry.words.join(' ')),
  }
})

export const terms = (q: string) => norm(q).split(/\s+/).filter(Boolean)

function rate(d: Doc, q: string, title: Range[], desc: Range[]): number {
  const at = d.title.indexOf(q)
  const inDesc = d.desc.indexOf(q)
  if (inDesc >= 0) desc.push([inDesc, inDesc + q.length])
  if (at >= 0) {
    title.push([at, at + q.length])
    return d.title === q ? 100 : at === 0 ? 84 : 70
  }
  // a single letter is only good for the start of something
  const word = latin.test(q)
  if (word && q.length === 1) return d.en.startsWith(q) ? 40 : 0
  if (d.en === q) return 90
  if (word ? atWord(d.en, q) : d.en.includes(q)) return 62
  if (word) {
    const py = findPinyin(d.title, q)
    if (py) {
      title.push([py.from, py.to])
      // spelled out counts for more than first letters, and the start of a title for more than its middle
      return 40 + (py.whole === py.to - py.from ? 12 : py.whole ? 5 : 0) + (py.from === 0 ? 5 : 0)
    }
  }
  if (word ? atWord(d.tags, q) : d.tags.includes(q)) return 44
  // a word of its own beats one that merely contains it: 猫 before 熊猫 and 猫头鹰
  if (` ${d.words} `.includes(` ${q} `)) return 42
  if (d.about.includes(q)) return 40
  if (word ? atWord(d.words, q) : d.words.includes(q)) return 30
  if (inDesc >= 0 && (!word || atWord(d.desc, q))) return 26
  if (word && atWord(d.id, q)) return 18
  return 0
}

export function search(query: string): Hit[] {
  const qs = terms(query)
  if (!qs.length) return []
  const out: Hit[] = []
  for (const d of docs) {
    const title: Range[] = []
    const desc: Range[] = []
    let score = 0
    for (const q of qs) {
      const s = rate(d, q, title, desc)
      if (!s) {
        score = 0
        break
      }
      score += s
    }
    if (score) out.push({ entry: d.entry, score, title, desc })
  }
  return out.sort((a, b) => b.score - a.score || a.entry.no - b.entry.no)
}

/** splits text into plain and matched pieces */
export function pieces(text: string, ranges: Range[]): { text: string; hit: boolean }[] {
  if (!ranges.length) return [{ text, hit: false }]
  const out: { text: string; hit: boolean }[] = []
  let at = 0
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) {
    if (b <= at) continue
    if (a > at) out.push({ text: text.slice(at, a), hit: false })
    out.push({ text: text.slice(Math.max(a, at), b), hit: true })
    at = b
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false })
  return out
}
