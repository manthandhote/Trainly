import { TRAINING_RULES, type TrainingRules } from '../config/trainingRules.ts'
import type { CompletedSet, MuscleId } from './types.ts'

const DAY_MS = 24 * 60 * 60 * 1000

/** Only sets actually completed in the player count; saved workouts do not. */
function inWindow(sets: readonly CompletedSet[], now: number, windowDays: number): CompletedSet[] {
  const from = now - windowDays * DAY_MS
  return sets.filter((s) => s.completedAt > from && s.completedAt <= now)
}

/** Completed sets per muscle in the window. Each set counts for its primary muscles. */
export function weeklySetsByMuscle(
  sets: readonly CompletedSet[],
  now: number,
  rules: TrainingRules = TRAINING_RULES,
): Partial<Record<MuscleId, number>> {
  const out: Partial<Record<MuscleId, number>> = {}
  for (const s of inWindow(sets, now, rules.weekly.windowDays)) {
    for (const m of s.primaryMuscles) out[m] = (out[m] ?? 0) + 1
  }
  return out
}

/** Distinct local calendar days with at least one completed set in the window. */
export function distinctTrainingDays(
  sets: readonly CompletedSet[],
  now: number,
  rules: TrainingRules = TRAINING_RULES,
): number {
  const days = new Set<string>()
  for (const s of inWindow(sets, now, rules.weekly.windowDays)) {
    const d = new Date(s.completedAt)
    days.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`)
  }
  return days.size
}

export interface MuscleVolume {
  muscle: MuscleId
  sets: number
  target: number
  remaining: number
  met: boolean
}

export interface WeeklySummary {
  muscles: MuscleVolume[]
  days: number
  minDays: number
  daysMet: boolean
}

/**
 * Weekly volume for the given muscles against the target
 * (about 10 sets; beginners may start lower) and the minimum training days.
 */
export function weeklySummary(
  sets: readonly CompletedSet[],
  muscles: readonly MuscleId[],
  now: number,
  options: { beginner?: boolean; rules?: TrainingRules } = {},
): WeeklySummary {
  const rules = options.rules ?? TRAINING_RULES
  const target = options.beginner
    ? rules.weekly.beginnerTargetSetsPerMuscle
    : rules.weekly.targetSetsPerMuscle
  const counts = weeklySetsByMuscle(sets, now, rules)
  const days = distinctTrainingDays(sets, now, rules)
  return {
    muscles: muscles.map((muscle) => {
      const n = counts[muscle] ?? 0
      return { muscle, sets: n, target, remaining: Math.max(0, target - n), met: n >= target }
    }),
    days,
    minDays: rules.weekly.minTrainingDays,
    daysMet: days >= rules.weekly.minTrainingDays,
  }
}
