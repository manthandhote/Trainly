/**
 * Countdown cues via Web Audio.
 *
 * - `unlockAudio()` must be called from a user gesture (the Start tap): iOS
 *   Safari only lets an AudioContext make sound after that.
 * - Cues are scheduled on the audio clock ahead of time, so they are not
 *   delayed by throttled JS timers when the tab is in the background.
 * - Everything is best effort: no audio support just means no sound.
 */
type Ctor = typeof AudioContext

let ctx: AudioContext | null = null

function getContext(): AudioContext | null {
  if (ctx) return ctx
  const C: Ctor | undefined =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext)
  if (!C) return null
  try {
    ctx = new C()
  } catch {
    ctx = null
  }
  return ctx
}

/** Create / resume the audio context and play a silent tick. Safe to call repeatedly. */
export function unlockAudio(): void {
  const c = getContext()
  if (!c) return
  try {
    void c.resume().catch(() => {})
    const buf = c.createBuffer(1, 1, 22050)
    const src = c.createBufferSource()
    src.buffer = buf
    src.connect(c.destination)
    src.start(0)
  } catch {
    /* ignore */
  }
}

/** Try to resume a suspended context (call from the page-visible handler). */
export function resumeAudio(): void {
  try {
    void ctx?.resume().catch(() => {})
  } catch {
    /* ignore */
  }
}

export const audioReady = (): boolean => ctx?.state === 'running'

interface Cue {
  /** Seconds from now. */
  at: number
  freq: number
  len: number
}

function play(c: AudioContext, cue: Cue): OscillatorNode {
  const osc = c.createOscillator()
  const gain = c.createGain()
  const t0 = c.currentTime + cue.at
  osc.type = 'sine'
  osc.frequency.value = cue.freq
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + cue.len)
  osc.connect(gain).connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + cue.len + 0.05)
  return osc
}

/** Short beep now (used for previews / tests of the toggle). */
export function beepNow(): void {
  const c = ctx
  if (!c || c.state !== 'running') return
  try {
    play(c, { at: 0, freq: 880, len: 0.15 })
  } catch {
    /* ignore */
  }
}

/**
 * Schedule a warning beep `warnSec` before `endsAt` and a double tone at `endsAt`.
 * Returns a function that cancels whatever has not played yet.
 * Cues already in the past are skipped, never played late.
 */
export function scheduleCues(endsAt: number, now: number, warnSec: number): () => void {
  const c = ctx
  if (!c || c.state !== 'running') return () => {}
  const nodes: OscillatorNode[] = []
  const secsToEnd = (endsAt - now) / 1000
  try {
    const warnAt = secsToEnd - warnSec
    if (warnSec > 0 && warnAt > 0.05) nodes.push(play(c, { at: warnAt, freq: 880, len: 0.18 }))
    if (secsToEnd > 0.05) {
      nodes.push(play(c, { at: secsToEnd, freq: 1175, len: 0.18 }))
      nodes.push(play(c, { at: secsToEnd + 0.26, freq: 1175, len: 0.3 }))
    }
  } catch {
    /* ignore */
  }
  return () => {
    for (const n of nodes) {
      try {
        n.stop()
      } catch {
        /* already stopped */
      }
    }
  }
}
