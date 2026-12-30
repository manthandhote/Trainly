import { TRAINING_RULES, type TrainingRules } from '../config/trainingRules.ts'
import type { Prescription, WorkoutItem } from './types.ts'

/** Reps used for timing: the middle of the target range. */
export function timingReps(p: Prescription): number {
  return Math.round((p.repsMin + p.repsMax) / 2)
}

/** Seconds for one rep: lift + lower (+ bottom pause for calf raises). */
export function repSeconds(p: Prescription): number {
  return p.liftSec + p.lowerSec + p.pauseBottomSec
}

/**
 * Estimated time under tension for one set = reps x tempo.
 * Single-arm / single-leg exercises time both sides (reps are per side),
 * plus the time to switch sides.
 */
export function setSeconds(
  p: Prescription,
  unilateral: boolean,
  rules: TrainingRules = TRAINING_RULES,
): number {
  const oneSide = timingReps(p) * repSeconds(p)
  return unilateral ? oneSide * 2 + rules.sideSwitchSec : oneSide
}

export interface DurationEstimate {
  warmupSec: number
  workSec: number
  restSec: number
  totalSec: number
}

/**
 * Whole-session estimate: warm-up + all sets + rest after every set except the
 * very last one of the session.
 */
export function estimateWorkoutDuration(
  items: readonly WorkoutItem[],
  options: { includeWarmup?: boolean; rules?: TrainingRules } = {},
): DurationEstimate {
  const rules = options.rules ?? TRAINING_RULES
  const warmupSec = options.includeWarmup === false || items.length === 0 ? 0 : rules.warmupSec
  let workSec = 0
  let restSec = 0
  let totalSets = 0
  for (const it of items) totalSets += it.prescription.sets

  let done = 0
  for (const it of items) {
    const p = it.prescription
    for (let s = 0; s < p.sets; s++) {
      workSec += setSeconds(p, it.exercise.unilateral, rules)
      done++
      if (done < totalSets) restSec += p.restSec
    }
  }
  return { warmupSec, workSec, restSec, totalSec: warmupSec + workSec + restSec }
}

/** "48 min", "1 h 05 min". Rounds to the nearest minute. */
export function formatDuration(totalSec: number): string {
  const minutes = Math.round(totalSec / 60)
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h} h ${String(m).padStart(2, '0')} min`
}
