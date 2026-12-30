/**
 * Hand-checked corrections to the dataset, keyed by dataset id.
 * The dataset has no Plate / Pull-up bar / Bench equipment values and some
 * exercises are mislabelled, so anything that matters is fixed here.
 * Every entry is listed in GAP_REPORT.md (npm run report) for review.
 */
import type { MuscleId, Requirement } from '../domain/types.ts'

export interface Override {
  requires?: Requirement
  primaryMuscles?: MuscleId[]
  secondaryMuscles?: MuscleId[]
  mechanic?: 'compound' | 'isolation'
  unilateral?: boolean
  /** More than one primary muscle is allowed (e.g. chin-up: biceps AND lats). */
  /** Never offer this exercise. */
  exclude?: boolean
  reason: string
}

const BAR: Requirement = [['pullup-bar']]
const DB: Requirement = [['dumbbell']]
const DB_BENCH: Requirement = [['dumbbell', 'bench']]
const PLATE: Requirement = [['plate']]
const BW_BENCH: Requirement = [['bodyweight', 'bench']]

export const OVERRIDES: Record<string, Override> = {
  // --- Chest ---
  Pushups: { requires: [['bodyweight']], reason: 'Explicit: bodyweight only.' },
  Dumbbell_Floor_Press: {
    requires: DB,
    primaryMuscles: ['chest', 'triceps'],
    secondaryMuscles: ['shoulders'],
    reason: 'Dataset lists only triceps; it trains chest and triceps equally, so both are primary.',
  },
  'Decline_Push-Up': {
    requires: BW_BENCH,
    reason: 'Feet go on a box or bench; shown only when Bench is selected.',
  },
  Dumbbell_Bench_Press: { requires: DB_BENCH, reason: 'Needs a bench.' },
  Incline_Dumbbell_Press: { requires: DB_BENCH, reason: 'Needs an (incline) bench.' },
  Dumbbell_Flyes: { requires: DB_BENCH, reason: 'Flat-bench fly; only when Bench is selected.' },

  // --- Biceps ---
  'Chin-Up': {
    requires: BAR,
    primaryMuscles: ['biceps', 'lats'],
    secondaryMuscles: ['forearms', 'middle back'],
    reason: 'Dataset: "body only", primary lats only. Needs a pull-up bar; biceps and lats are both primary.',
  },
  Concentration_Curls: {
    requires: DB,
    unilateral: true,
    reason: 'Dataset says "flat bench"; any stable seat works, so Bench is not required. One arm at a time.',
  },
  Standing_Concentration_Curl: { requires: DB, unilateral: true, reason: 'One arm at a time.' },
  Dumbbell_Bicep_Curl: { requires: DB, reason: 'Explicit: dumbbell only.' },
  Hammer_Curls: { requires: DB, reason: 'Explicit: dumbbell only.' },

  // --- Calves ---
  Standing_Dumbbell_Calf_Raise: {
    requires: DB,
    reason: 'Dataset suggests a 2-3 in board; optional (floor works with a smaller range), so no extra equipment required.',
  },
  'Dumbbell_Seated_One-Leg_Calf_Raise': {
    requires: DB,
    unilateral: true,
    reason: 'Dataset says "flat bench"; any sturdy chair works, so only Dumbbell is required (as with Concentration Curls). A block under the foot is optional.',
  },
  Barbell_Seated_Calf_Raise: {
    exclude: true,
    reason: 'Instructions need a second person to place the barbell.',
  },

  // --- Pull-up bar (dataset: "body only" / "other") ---
  Pullups: { requires: BAR, reason: 'Needs a pull-up bar (dataset: "body only").' },
  'V-Bar_Pullup': { requires: BAR, reason: 'Needs a pull-up bar (dataset: "body only").' },
  'Wide-Grip_Rear_Pull-Up': { requires: BAR, reason: 'Needs a pull-up bar (dataset: "body only").' },
  'Scapular_Pull-Up': { requires: BAR, reason: 'Needs a pull-up bar (dataset: "body only").' },

  // --- Plate (dataset: "other") ---
  Front_Plate_Raise: { requires: PLATE, reason: 'Plate (dataset: "other").' },
  Plate_Twist: { requires: PLATE, reason: 'Plate (dataset: "other").' },
  Reverse_Plate_Curls: { requires: PLATE, reason: 'Plate (dataset: "other").' },
  Plate_Pinch: { requires: PLATE, reason: 'Plate (dataset: "other").' },
  Standing_Olympic_Plate_Hand_Squeeze: { requires: PLATE, reason: 'Plate (dataset: "other").' },

  // --- Bench ---
  Bench_Dips: { requires: BW_BENCH, reason: 'Needs a bench (dataset: "body only").' },
}
