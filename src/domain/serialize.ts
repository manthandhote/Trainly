import { TRAINING_RULES, type TrainingRules } from '../config/trainingRules.ts'
import type { Library } from './generate.ts'
import { prescribe } from './prescribe.ts'
import type { EquipmentId, GoalId, MuscleId, Workout } from './types.ts'

/** Compact JSON form of a workout. Prescriptions are recomputed on load. */
export interface SavedWorkoutData {
  v: 1
  goal: GoalId
  equipment: EquipmentId[]
  muscles: MuscleId[]
  items: { exerciseId: string; muscle: MuscleId }[]
}

export function toSaved(workout: Workout, muscles: readonly MuscleId[]): SavedWorkoutData {
  return {
    v: 1,
    goal: workout.goal,
    equipment: [...workout.equipment],
    muscles: [...muscles],
    items: workout.items.map((i) => ({ exerciseId: i.exercise.id, muscle: i.muscle })),
  }
}

/** Returns null for malformed data; silently skips exercises no longer in the catalog. */
export function fromSaved(
  data: unknown,
  lib: Library,
  rules: TrainingRules = TRAINING_RULES,
): { workout: Workout; muscles: MuscleId[] } | null {
  const d = data as Partial<SavedWorkoutData> | null
  if (!d || d.v !== 1 || !Array.isArray(d.items) || !Array.isArray(d.equipment) || !Array.isArray(d.muscles)) return null
  if (!d.goal || !(d.goal in rules.goals)) return null
  const byId = new Map(lib.exercises.map((e) => [e.id, e]))
  const goal = d.goal
  const equipment = d.equipment
  const items = d.items.flatMap((it) => {
    const exercise = byId.get(it?.exerciseId)
    return exercise ? [{ exercise, muscle: it.muscle, prescription: prescribe(exercise, goal, equipment, rules) }] : []
  })
  const notices = goal === 'strength' && items.some((i) => i.prescription.fellBackFromStrength)
    ? ['Some exercises use the Muscle growth rep range because load cannot be added.']
    : []
  return { workout: { goal, equipment, items, notices, emptyMuscles: [] }, muscles: d.muscles }
}
