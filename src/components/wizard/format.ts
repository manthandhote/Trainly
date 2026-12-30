import type { Prescription } from '../../domain/types.ts'

export function mmss(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export function prescriptionText(p: Prescription, unilateral: boolean): string {
  return `${p.sets} × ${p.repsMin}–${p.repsMax} reps${unilateral ? ' each side' : ''} · rest ${mmss(p.restSec)}`
}

/** m:ss from whole seconds (no rounding surprises such as 0:60). */
export function clock(totalSec: number): string {
  const t = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

/** Countdown text: rounds up, so 0:00 is shown only when the time is really over. */
export const countdownText = (ms: number): string => clock(Math.ceil(ms / 1000))
