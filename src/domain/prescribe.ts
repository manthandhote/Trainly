import { TRAINING_RULES, type TrainingRules } from '../config/trainingRules.ts'
import { isLoadable } from './equipment.ts'
import type { EquipmentId, Exercise, GoalId, Prescription } from './types.ts'

export function isCalfExercise(ex: Exercise): boolean {
  return ex.primaryMuscles.includes('calves')
}

/**
 * Sets / reps / rest / tempo for one exercise.
 * - Calf raises always use the calf rule (10-15 reps, 60-90 s, bottom pause).
 * - Strength needs load: when the user's equipment cannot add load to this
 *   exercise the Muscle growth range is used and `fellBackFromStrength` is set.
 */
export function prescribe(
  ex: Exercise,
  goal: GoalId,
  selected: Iterable<EquipmentId>,
  rules: TrainingRules = TRAINING_RULES,
): Prescription {
  const tempo = { liftSec: rules.tempo.liftSec, lowerSec: rules.tempo.lowerSec }
  let g = rules.goals[goal]
  let fellBack = false
  if (g.requiresLoad && !isLoadable(ex, selected, rules.loadableEquipment)) {
    g = rules.goals.growth
    fellBack = true
  }

  if (isCalfExercise(ex)) {
    return {
      sets: g.sets,
      repsMin: rules.calves.repsMin,
      repsMax: rules.calves.repsMax,
      restSec: rules.calves.restSec,
      ...tempo,
      pauseBottomSec: rules.calves.pauseBottomSec,
      fellBackFromStrength: fellBack,
    }
  }

  return {
    sets: g.sets,
    repsMin: g.repsMin,
    repsMax: g.repsMax,
    restSec: ex.mechanic === 'compound' ? g.restCompoundSec : g.restIsolationSec,
    ...tempo,
    pauseBottomSec: 0,
    fellBackFromStrength: fellBack,
  }
}
