export type EquipmentId =
  | 'bodyweight'
  | 'dumbbell'
  | 'barbell'
  | 'kettlebell'
  | 'band'
  | 'plate'
  | 'pullup-bar'
  | 'bench'

/** Muscle ids are the dataset's own primary-muscle strings. */
export type MuscleId =
  | 'abdominals'
  | 'abductors'
  | 'adductors'
  | 'biceps'
  | 'calves'
  | 'chest'
  | 'forearms'
  | 'glutes'
  | 'hamstrings'
  | 'lats'
  | 'lower back'
  | 'middle back'
  | 'neck'
  | 'quadriceps'
  | 'shoulders'
  | 'traps'
  | 'triceps'

export type GoalId = 'growth' | 'strength' | 'endurance'

/**
 * Equipment requirement in disjunctive normal form: the exercise is available
 * when ANY alternative is fully covered by the selected equipment
 * (each alternative lists equipment that must ALL be selected).
 * e.g. [['dumbbell','bench']] or [['bodyweight'],['dumbbell']].
 */
export type Requirement = EquipmentId[][]

export interface Exercise {
  id: string
  name: string
  primaryMuscles: MuscleId[]
  secondaryMuscles: MuscleId[]
  requires: Requirement
  mechanic: 'compound' | 'isolation'
  /** One side at a time: both sides are timed. */
  unilateral: boolean
  level: 'beginner' | 'intermediate' | 'expert'
  instructions: string[]
  /** Dataset image paths ("Pushups/0.jpg"); empty for custom exercises. */
  images: string[]
  source: 'dataset' | 'custom'
  /** Shown on the exercise row, e.g. rack or spotter advice for heavy barbell lifts. */
  safetyNote?: string
}

export interface Prescription {
  sets: number
  repsMin: number
  repsMax: number
  restSec: number
  liftSec: number
  lowerSec: number
  /** Pause at the bottom of each rep (calf raises). */
  pauseBottomSec: number
  /** Strength was requested but the exercise cannot be loaded: growth range used. */
  fellBackFromStrength: boolean
}

export interface WorkoutItem {
  /** Unique within the workout (the same exercise is never added twice). */
  exercise: Exercise
  /** Muscle this slot was generated for. */
  muscle: MuscleId
  prescription: Prescription
}

export interface Workout {
  goal: GoalId
  equipment: EquipmentId[]
  items: WorkoutItem[]
  notices: string[]
  /** Selected muscles for which no exercise is available with this equipment. */
  emptyMuscles: MuscleId[]
}

/** One set actually completed in the player (used for weekly volume). */
export interface CompletedSet {
  /** `<sessionId>:<item>:<set>`: the same set can never be stored twice. */
  id?: string
  sessionId?: string
  exerciseId: string
  primaryMuscles: MuscleId[]
  completedAt: number
  /** 1-based set number within the exercise. */
  setNumber?: number
  /** Reps logged (per side for single-arm / single-leg exercises). */
  reps?: number
  weightKg?: number
  /** Seconds held, for timed sets. */
  durationSec?: number
}
