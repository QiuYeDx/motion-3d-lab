/*
 * Music-box data and sound: which pins sit where on the drum, and what a plucked steel tooth sounds like.
 * The drum has STEPS positions round it (eighth notes, 12 bars of 4/4) and one tooth per diatonic note, G4 … C7.
 */

export const STEPS = 96
export const NOTES = 18

export type TuneId = 'star' | 'joy' | 'jasmine' | 'blank'
export type Score = Uint8Array // STEPS × NOTES, 1 = pin

const at = (step: number, note: number) => step * NOTES + note

// tooth numbers: G4 = 0, A4 1, B4 2, C5 3, D5 4, E5 5, F5 6, G5 7, A5 8, B5 9, C6 10 … C7 17
const C = [3, 5, 7]
const F = [1, 3, 6]
const G = [0, 2, 4]
const Am = [1, 3, 5]

/** adds a run of quarter notes (null = rest / hold), melody only */
function quarters(s: Score, from: number, notes: (number | null)[]) {
  notes.forEach((n, i) => n !== null && (s[at(from + i * 2, n)] = 1))
}
/** a rocking broken chord under each half bar: root on the beat, the others on the off-beats */
function rock(s: Score, from: number, chords: number[][]) {
  chords.forEach((c, i) => {
    const t = from + i * 4
    s[at(t, c[0])] = 1
    s[at(t + 1, c[2])] = 1
    s[at(t + 2, c[1])] = 1
    s[at(t + 3, c[2])] = 1
  })
}

function star(): Score {
  const s = new Uint8Array(STEPS * NOTES)
  const A = [10, 10, 14, 14, 15, 15, 14, null, 13, 13, 12, 12, 11, 11, 10, null]
  const B = [14, 14, 13, 13, 12, 12, 11, null, 14, 14, 13, 13, 12, 12, 11, null]
  const hA = [C, C, F, C, F, C, G, C]
  const hB = [C, F, C, G, C, F, C, G]
  quarters(s, 0, A)
  quarters(s, 32, B)
  quarters(s, 64, A)
  rock(s, 0, hA)
  rock(s, 32, hB)
  rock(s, 64, hA)
  return s
}

function joy(): Score {
  const s = new Uint8Array(STEPS * NOTES)
  const line = (from: number, end: [number, number, number]) => {
    quarters(s, from, [12, 12, 13, 14, 14, 13, 12, 11, 10, 10, 11, 12])
    s[at(from + 24, end[0])] = 1
    s[at(from + 27, end[1])] = 1
    s[at(from + 28, end[2])] = 1
  }
  line(0, [12, 11, 11])
  // the bridge, with its running eighths
  ;(
    [
      [0, 11],
      [2, 11],
      [4, 12],
      [6, 10],
      [8, 11],
      [10, 12],
      [11, 13],
      [12, 12],
      [14, 10],
      [16, 11],
      [18, 12],
      [19, 13],
      [20, 12],
      [22, 11],
      [24, 10],
      [26, 11],
      [28, 7],
    ] as const
  ).forEach(([t, n]) => (s[at(32 + t, n)] = 1))
  line(64, [11, 10, 10])
  rock(s, 0, [C, G, C, G, C, C, C, G])
  rock(s, 32, [G, C, G, C, G, Am, F, G])
  rock(s, 64, [C, G, C, G, C, C, G, C])
  return s
}

function jasmine(): Score {
  const s = new Uint8Array(STEPS * NOTES)
  const bars: [number, number][][] = [
    [[0, 5], [2, 5], [3, 7], [4, 8], [5, 10], [6, 10], [7, 8]],
    [[0, 7], [2, 7], [3, 8], [4, 7]],
    [[0, 5], [2, 5], [3, 7], [4, 8], [5, 10], [6, 10], [7, 8]],
    [[0, 7], [2, 7], [3, 8], [4, 7]],
    [[0, 7], [2, 7], [4, 7], [6, 5], [7, 7]],
    [[0, 8], [2, 8], [4, 7]],
    [[0, 5], [2, 4], [3, 5], [4, 7], [6, 5], [7, 4]],
    [[0, 3], [2, 3], [3, 4], [4, 3]],
    [[0, 5], [1, 4], [2, 3], [3, 5], [4, 4], [7, 5]],
    [[0, 7], [2, 8], [3, 10], [4, 7]],
    [[0, 4], [2, 5], [3, 7], [4, 4], [5, 5], [6, 3], [7, 1]],
    [[0, 0]],
  ]
  bars.forEach((bar, b) => {
    for (const [t, n] of bar) s[at(b * 8 + t, n)] = 1
    // the tune sits low on this comb, so its echo answers an octave up at the end of each phrase
    const hold = bar[bar.length - 1]
    if (hold[0] === 4) {
      s[at(b * 8 + 6, hold[1] + 7)] = 1
      s[at(b * 8 + 7, hold[1] + 5)] = 1
    }
    if (b % 2 === 0) s[at(b * 8, bar[0][1] + 7)] = 1
  })
  ;[
    [90, 7],
    [91, 10],
    [92, 12],
    [94, 14],
  ].forEach(([t, n]) => (s[at(t, n)] = 1))
  return s
}

export const makeScore = (id: TuneId): Score => (id === 'star' ? star() : id === 'joy' ? joy() : id === 'jasmine' ? jasmine() : new Uint8Array(STEPS * NOTES))

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
/** G4 is 5 semitones below C5 */
export function noteFreq(i: number) {
  const d = i - 3
  const oct = Math.floor(d / 7)
  return 523.2511 * 2 ** (oct + MAJOR[d - oct * 7] / 12)
}

export type Synth = { ctx: AudioContext; pluck: (note: number, when: number, vel?: number) => void }

export function createSynth(): Synth {
  const ctx = new AudioContext()
  const out = ctx.createDynamicsCompressor()
  out.threshold.value = -16
  out.ratio.value = 3
  const master = ctx.createGain()
  master.gain.value = 0.55
  master.connect(out).connect(ctx.destination)
  // a small wooden room
  const len = Math.floor(ctx.sampleRate * 1.5)
  const ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.4
  }
  const room = ctx.createConvolver()
  room.buffer = ir
  const wet = ctx.createGain()
  wet.gain.value = 0.2
  master.connect(room).connect(wet).connect(out)

  const pluck: Synth['pluck'] = (note, when, vel = 1) => {
    const f = noteFreq(note)
    const t = Math.max(when, ctx.currentTime)
    const ring = 2.1 - note * 0.06
    // a clamped steel reed: the fundamental rings, the next modes (≈ 6.27 f, and a shimmer at 2 f) die at once
    for (const [mul, amp, dec] of [
      [1, 0.3, ring],
      [2.003, 0.055, ring * 0.45],
      [6.27, 0.035, 0.09],
    ]) {
      if (f * mul > 15000) continue
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = f * mul
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(amp * vel, t + 0.003)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec)
      o.connect(g).connect(master)
      o.start(t)
      o.stop(t + dec + 0.02)
    }
  }
  return { ctx, pluck }
}
