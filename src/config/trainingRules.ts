/**
 * Editable training rules. Everything the generator, duration estimate,
 * progression hint and weekly-volume panel use lives here.
 */
import type { EquipmentId, GoalId } from '../domain/types.ts'

export interface GoalRule {
  label: string
  sets: number
  repsMin: number
  repsMax: number
  restCompoundSec: number
  restIsolationSec: number
  /** Only prescribe this goal for exercises where load can be added. */
  requiresLoad: boolean
}

export const TRAINING_RULES = {
  defaultGoal: 'growth' as GoalId,

  goals: {
    growth: {
      label: 'Muscle growth',
      sets: 3,
      repsMin: 8,
      repsMax: 12,
      restCompoundSec: 120,
      restIsolationSec: 90,
      requiresLoad: false,
    },
    strength: {
      label: 'Strength',
      sets: 3,
      repsMin: 4,
      repsMax: 6,
      restCompoundSec: 180,
      restIsolationSec: 180,
      requiresLoad: true,
    },
    endurance: {
      label: 'Endurance',
      sets: 3, // rule is 2-3; edit to 2 for shorter sessions
      repsMin: 15,
      repsMax: 20,
      restCompoundSec: 60,
      restIsolationSec: 45, // rule is 45-60 s
      requiresLoad: false,
    },
  } satisfies Record<GoalId, GoalRule>,

  /** Calf raises override the goal's reps and rest. */
  calves: {
    repsMin: 10,
    repsMax: 15,
    restSec: 75, // rule is 60-90 s
    pauseBottomSec: 2, // pause in the bottom stretch
  },

  /** Equipment counted as "load can be added" (for Strength and progression). */
  loadableEquipment: ['dumbbell', 'barbell', 'kettlebell', 'plate'] as EquipmentId[],

  /** Rules are about 1-2 s lifting and 2-3 s lowering => ~4 s per rep. */
  tempo: { liftSec: 1.5, lowerSec: 2.5 },

  /** Time to switch sides on single-arm / single-leg exercises (estimate and player). */
  sideSwitchSec: 10,

  /** Workout player behaviour. */
  player: {
    /** Seconds added or removed by the +/- buttons on a countdown. */
    adjustSec: 15,
    /** A warning beep this many seconds before a countdown ends. */
    warnSec: 3,
    /** "Get ready" countdown before a counted or timed set starts. */
    readySec: 3,
    /** Default length of a timed set (holds such as planks) and the +/- step. */
    timedSetSec: 30,
    timedStepSec: 5,
    /** Exercises whose name matches start in Timed mode (can be switched per exercise). */
    timedNamePattern: /\b(plank|hold|wall sit|isometric|hang)\b/i,
  },

  /** Stop each set with 1-3 reps in reserve. */
  repsInReserve: { min: 1, max: 3 },

  /** Default session: exercises per selected muscle. */
  exercisesPerMuscle: 2,

  warmupSec: 5 * 60,

  /** Exercises above this level are never auto-selected or offered. */
  maxLevel: 'intermediate' as 'beginner' | 'intermediate' | 'expert',

  /** Dataset categories considered strength work. */
  allowedCategories: ['strength', 'powerlifting'],

  weekly: {
    targetSetsPerMuscle: 10,
    beginnerTargetSetsPerMuscle: 6,
    minTrainingDays: 2,
    windowDays: 7,
  },

  /** Suggest progression once every set reaches the top of the rep range. */
  progression: {
    trigger: 'all-sets-at-top-of-range' as const,
    /** Suggested weight step when load can be added (rounded up from the last weight). */
    loadIncrementKg: 2.5,
  },
}

export type TrainingRules = typeof TRAINING_RULES
