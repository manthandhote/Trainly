/**
 * Spoken coaching through the browser's speech synthesis. Best effort: with no
 * support, or if the browser blocks it, every call quietly does nothing.
 * iOS needs the first utterance to start from a tap: `unlockVoice()` is called from the Start tap.
 */
export const voiceSupported = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'

export function unlockVoice(): void {
  if (!voiceSupported()) return
  try {
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    window.speechSynthesis.speak(u)
  } catch {
    /* ignore */
  }
}

/** Say `text`. By default it cuts off whatever is being said so counts stay in step. */
export function speak(text: string, opts: { interrupt?: boolean } = {}): void {
  if (!voiceSupported() || !text) return
  try {
    const synth = window.speechSynthesis
    if (opts.interrupt !== false) synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US'
    u.rate = 1.05
    synth.speak(u)
  } catch {
    /* ignore */
  }
}

export function stopSpeaking(): void {
  if (!voiceSupported()) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    /* ignore */
  }
}
