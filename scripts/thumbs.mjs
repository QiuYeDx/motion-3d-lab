/**
 * Makes the small pictures of the overview (public/thumbs, 400 × 250) from the posters (public/posters, 1280 × 800).
 * The full posters would be 15 MB for one look at the home page. Uses the locally installed Chrome, headless, so there
 * is nothing to install.
 *
 *   pnpm thumbs           posters that have no thumbnail yet, or are newer than it
 *   pnpm thumbs --all     every poster
 *   CHROME=/path/to/chrome pnpm thumbs
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const from = join(root, 'public/posters')
const to = join(root, 'public/thumbs')
mkdirSync(to, { recursive: true })
const all = process.argv.includes('--all')
const names = readdirSync(from).filter((f) => f.endsWith('.webp'))
const todo = names.filter((f) => all || !existsSync(join(to, f)) || statSync(join(from, f)).mtimeMs > statSync(join(to, f)).mtimeMs)
if (!todo.length) {
  console.log(`thumbs: all ${names.length} up to date`)
  process.exit(0)
}

const chrome = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p))
if (!chrome) throw new Error('Chrome not found. Set CHROME to its path.')

const profile = mkdtempSync(join(tmpdir(), 'lab-thumbs-'))
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' })
const gone = new Promise((r) => proc.once('exit', r))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  const portFile = join(profile, 'DevToolsActivePort')
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await wait(100)
  await wait(100)
  const port = readFileSync(portFile, 'utf8').split('\n')[0]
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)))
  let id = 0
  const open = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    open.get(m.id)?.(m)
    open.delete(m.id)
  }
  const run = (expression) =>
    new Promise((ok, no) => {
      open.set(++id, (m) => (m.error || m.result.exceptionDetails ? no(new Error(JSON.stringify(m.error ?? m.result.exceptionDetails))) : ok(m.result.result.value)))
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
    })
  let bytes = 0
  for (const f of todo) {
    const src = `data:image/webp;base64,${readFileSync(join(from, f)).toString('base64')}`
    const out = await run(`(async () => {
      const im = new Image(); im.src = ${JSON.stringify(src)}; await im.decode()
      const half = new OffscreenCanvas(800, 500), g = half.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 800, 500)
      const c = document.createElement('canvas'); c.width = 400; c.height = 250
      const h = c.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(half, 0, 0, 400, 250)
      return c.toDataURL('image/webp', 0.8)
    })()`)
    const data = Buffer.from(out.split(',')[1], 'base64')
    bytes += data.length
    writeFileSync(join(to, f), data)
  }
  ws.close()
  console.log(`thumbs: ${todo.length} written, ${Math.round(bytes / 1024)} KB`)
} finally {
  proc.kill()
  await gone
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
