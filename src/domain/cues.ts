/**
 * What the voice coach says. Pure functions of the session and the clock, so
 * the wording and the "say it once" logic are testable without speech.
 */
import { TRAINING_RULES } from '../config/trainingRules.ts'
import {
  modeOf, remainingMs, runElapsedMs, runReps, SIDE_LABEL, timedRemainingMs, timedSecOf, upNext,
  type PlayerSession,
} from './player.ts'

/** Changes whenever the screen changes to a new step (phase, exercise, set or side). */
export const stepKey = (s: PlayerSession): string => `${s.phase}|${s.itemIndex}|${s.setIndex}|${s.side}`

export function introText(s: PlayerSession): string {
  const it = s.items[s.itemIndex]
  switch (s.phase) {
    case 'warmup':
      return `Warm-up. ${Math.round(TRAINING_RULES.warmupSec / 60)} minutes. Move gently.`
    case 'switch':
      return `Switch sides. ${SIDE_LABEL[1]} side next.`
    case 'rest': {
      const n = upNext(s)
      const sec = Math.round((s.timer?.totalMs ?? 0) / 1000)
      return n ? `Rest ${sec} seconds. Next: ${s.items[n.itemIndex].name}, set ${n.setIndex + 1}.` : 'Rest.'
    }
    case 'work': {
      const side = it.unilateral ? ` ${SIDE_LABEL[s.side]} side.` : ''
      const target = modeOf(it) === 'timed' ? `${timedSecOf(it)} seconds.` : `${it.prescription.repsMin} to ${it.prescription.repsMax} reps.`
      return `${it.name}. Set ${s.setIndex + 1} of ${it.prescription.sets}.${side} ${target} Press start when you are ready.`
    }
    case 'summary':
      return s.endedEarly ? 'Workout ended. Your finished sets were saved.' : 'Workout complete. Well done.'
  }
}

/** Mutable "what was already said" memory kept by the caller between ticks. */
export interface CueMemory {
  key: string
  started: boolean
  ready: number | null
  rep: number
  sec: number | null
}

/**
 * Memory for a screen that is just appearing (first mount or after a reload):
 * whatever has already happened is treated as said, so nothing is replayed.
 */
export function freshMemory(s: PlayerSession, now: number = Date.now()): CueMemory {
  const mem: CueMemory = { key: stepKey(s), started: !!s.run, ready: null, rep: 0, sec: null }
  if (s.run && !s.paused) {
    if (runElapsedMs(s, now) >= 0) mem.ready = 0
    if (modeOf(s.items[s.itemIndex]) === 'reps') mem.rep = runReps(s, now)
  }
  return mem
}

/**
 * Cues due at `now`. Each cue is returned once: the memory is updated in place.
 * Step changes return the intro text; during a step they return counts and countdown numbers.
 */
export function dueCues(s: PlayerSession, now: number, mem: CueMemory): string[] {
  const out: string[] = []
  const key = stepKey(s)
  if (mem.key !== key) {
    Object.assign(mem, { key, started: !!s.run, ready: null, rep: 0, sec: null })
    return [introText(s)]
  }
  if (s.paused) return out
  const it = s.items[s.itemIndex]

  if (s.phase === 'work') {
    if (!s.run) { mem.started = false; mem.ready = null; mem.rep = 0; mem.sec = null; return out }
    if (!mem.started) { mem.started = true; out.push('Get ready.') }
    const elapsed = runElapsedMs(s, now)
    if (elapsed < 0) {
      const r = Math.ceil(-elapsed / 1000)
      if (mem.ready === null || r < mem.ready) { mem.ready = r; out.push(String(r)) } // counts only go down
      return out
    }
    if (mem.ready !== 0) { mem.ready = 0; out.push('Go.') }
    if (modeOf(it) === 'reps') {
      const reps = runReps(s, now)
      if (reps > mem.rep) {
        out.push(reps >= it.prescription.repsMax ? `${reps}. Top of the range. Finish the set.` : String(reps))
      }
      mem.rep = reps
    } else {
      const left = Math.ceil(timedRemainingMs(s, now) / 1000)
      if (mem.sec === null || left < mem.sec) {
        mem.sec = left
        if (left === 10 && timedSecOf(it) > 15) out.push('10 seconds.')
        else if (left >= 1 && left <= TRAINING_RULES.player.warnSec) out.push(String(left))
      }
    }
    return out
  }

  if (s.timer && s.timer.endsAt !== null) {
    const left = Math.ceil(remainingMs(s, now) / 1000)
    // Only ever counts down: +15 s moves the end later, and numbers already said are not repeated.
    if (mem.sec === null || left < mem.sec || left > mem.sec + 3) {
      mem.sec = left
      if (left === 10 && s.timer.totalMs > 20_000) out.push('10 seconds.')
      else if (left >= 1 && left <= TRAINING_RULES.player.warnSec) out.push(String(left))
    }
  }
  return out
}
