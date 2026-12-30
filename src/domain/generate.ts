import { TRAINING_RULES, type TrainingRules } from '../config/trainingRules.ts'
import { filterByEquipment, toSet } from './equipment.ts'
import { prescribe } from './prescribe.ts'
import type { EquipmentId, Exercise, GoalId, MuscleId, Workout, WorkoutItem } from './types.ts'

export interface Library {
  exercises: readonly Exercise[]
  /** Preferred exercise ids per muscle, highest priority first. */
  preferred: Partial<Record<MuscleId, readonly { id: string }[]>>
  /**
   * Alternative priority lists used instead of `preferred` for a muscle when
   * all listed equipment is selected (first matching variant wins).
   */
  preferredWhen?: readonly {
    equipment: readonly EquipmentId[]
    preferred: Partial<Record<MuscleId, readonly { id: string }[]>>
  }[]
}

export type Rng = () => number

const LEVEL_RANK = { beginner: 0, intermediate: 1, expert: 2 } as const

/**
 * Every exercise that trains `muscle` (primary) with the selected equipment,
 * best first: preferred exercises in priority order, then the rest
 * (beginner before harder, compound before isolation, then by name).
 */
export function poolForMuscle(
  muscle: MuscleId,
  equipment: Iterable<EquipmentId>,
  lib: Library,
): Exercise[] {
  const have = toSet(equipment)
  const available = filterByEquipment(
    lib.exercises.filter((e) => e.primaryMuscles.includes(muscle)),
    have,
  )
  const variant = lib.preferredWhen?.find(
    (v) => v.preferred[muscle] && v.equipment.every((e) => have.has(e)),
  )
  const priority = variant?.preferred[muscle] ?? lib.preferred[muscle] ?? []
  const byId = new Map(available.map((e) => [e.id, e]))
  const ordered: Exercise[] = []
  for (const { id } of priority) {
    const ex = byId.get(id)
    if (ex) {
      ordered.push(ex)
      byId.delete(id)
    }
  }
  const rest = [...byId.values()].sort(
    (a, b) =>
      LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
      Number(b.mechanic === 'compound') - Number(a.mechanic === 'compound') ||
      a.name.localeCompare(b.name),
  )
  return [...ordered, ...rest]
}

export interface GenerateInput {
  muscles: readonly MuscleId[]
  equipment: readonly EquipmentId[]
  goal: GoalId
  exercisesPerMuscle?: number
}

function makeItem(
  exercise: Exercise,
  muscle: MuscleId,
  goal: GoalId,
  equipment: readonly EquipmentId[],
  rules: TrainingRules,
): WorkoutItem {
  return { exercise, muscle, prescription: prescribe(exercise, goal, equipment, rules) }
}

/** Notices derived from the items (recomputed after every edit). */
function noticesFor(goal: GoalId, items: readonly WorkoutItem[]): string[] {
  const n = items.filter((i) => i.prescription.fellBackFromStrength).length
  if (goal !== 'strength' || n === 0) return []
  return [
    `Strength sets need load you can add (dumbbell, barbell, kettlebell or plate). ` +
      `${n} exercise${n === 1 ? ' uses' : 's use'} the Muscle growth rep range instead.`,
  ]
}

function build(
  base: Pick<Workout, 'goal' | 'equipment' | 'emptyMuscles'>,
  items: WorkoutItem[],
): Workout {
  return { ...base, items, notices: noticesFor(base.goal, items) }
}

export function generateWorkout(
  input: GenerateInput,
  lib: Library,
  rules: TrainingRules = TRAINING_RULES,
): Workout {
  const per = input.exercisesPerMuscle ?? rules.exercisesPerMuscle
  const used = new Set<string>()
  const items: WorkoutItem[] = []
  const emptyMuscles: MuscleId[] = []

  for (const muscle of input.muscles) {
    const picks = poolForMuscle(muscle, input.equipment, lib)
      .filter((e) => !used.has(e.id))
      .slice(0, per)
    if (picks.length === 0) emptyMuscles.push(muscle)
    for (const ex of picks) {
      used.add(ex.id)
      items.push(makeItem(ex, muscle, input.goal, input.equipment, rules))
    }
  }
  return build({ goal: input.goal, equipment: [...input.equipment], emptyMuscles }, items)
}

// ---- Editing helpers (all immutable) ----

const base = (w: Workout) => ({ goal: w.goal, equipment: w.equipment, emptyMuscles: w.emptyMuscles })

/** Exercises that could replace/add for a muscle: not already in the workout. */
export function candidatesFor(
  workout: Workout,
  muscle: MuscleId,
  lib: Library,
  keepId?: string,
): Exercise[] {
  const inWorkout = new Set(workout.items.map((i) => i.exercise.id))
  return poolForMuscle(muscle, workout.equipment, lib).filter(
    (e) => e.id === keepId || !inWorkout.has(e.id),
  )
}

/** Swap an exercise for a random different one that trains the same muscle. */
export function shuffleItem(
  workout: Workout,
  index: number,
  lib: Library,
  rng: Rng = Math.random,
  rules: TrainingRules = TRAINING_RULES,
): Workout {
  const item = workout.items[index]
  if (!item) return workout
  const options = candidatesFor(workout, item.muscle, lib).filter((e) => e.id !== item.exercise.id)
  if (options.length === 0) return workout
  const next = options[Math.floor(rng() * options.length)]
  return replaceItem(workout, index, next, rules)
}

/** "Pick": replace with a chosen exercise. */
export function replaceItem(
  workout: Workout,
  index: number,
  exercise: Exercise,
  rules: TrainingRules = TRAINING_RULES,
): Workout {
  const item = workout.items[index]
  if (!item) return workout
  const items = workout.items.slice()
  items[index] = makeItem(exercise, item.muscle, workout.goal, workout.equipment, rules)
  return build(base(workout), items)
}

export function addItem(
  workout: Workout,
  muscle: MuscleId,
  exercise: Exercise,
  rules: TrainingRules = TRAINING_RULES,
): Workout {
  if (workout.items.some((i) => i.exercise.id === exercise.id)) return workout
  const items = [...workout.items, makeItem(exercise, muscle, workout.goal, workout.equipment, rules)]
  return build(base(workout), items)
}

export function removeItem(workout: Workout, index: number): Workout {
  return build(
    base(workout),
    workout.items.filter((_, i) => i !== index),
  )
}

export function moveItem(workout: Workout, from: number, to: number): Workout {
  const n = workout.items.length
  if (from === to || from < 0 || to < 0 || from >= n || to >= n) return workout
  const items = workout.items.slice()
  const [moved] = items.splice(from, 1)
  items.splice(to, 0, moved)
  return build(base(workout), items)
}

/** Re-prescribe every exercise (e.g. the user changed the goal). */
export function changeGoal(
  workout: Workout,
  goal: GoalId,
  rules: TrainingRules = TRAINING_RULES,
): Workout {
  const items = workout.items.map((i) => makeItem(i.exercise, i.muscle, goal, workout.equipment, rules))
  return build({ ...base(workout), goal }, items)
}
