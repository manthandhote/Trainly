import type { EquipmentId, Exercise, Prescription, WorkoutItem } from '../src/domain/types.ts'
import { EQUIPMENT } from '../src/domain/equipment.ts'

export function ex(partial: Partial<Exercise> & { id: string }): Exercise {
  return {
    name: partial.id,
    primaryMuscles: ['chest'],
    secondaryMuscles: [],
    requires: [['bodyweight']],
    mechanic: 'compound',
    unilateral: false,
    level: 'beginner',
    instructions: [],
    images: [],
    source: 'dataset',
    ...partial,
  }
}

export function rx(partial: Partial<Prescription> = {}): Prescription {
  return {
    sets: 3,
    repsMin: 8,
    repsMax: 12,
    restSec: 90,
    liftSec: 1.5,
    lowerSec: 2.5,
    pauseBottomSec: 0,
    fellBackFromStrength: false,
    ...partial,
  }
}

export function item(exercise: Exercise, prescription: Prescription): WorkoutItem {
  return { exercise, muscle: exercise.primaryMuscles[0], prescription }
}

/** All 2^8 equipment selections. */
export function allEquipmentSubsets(): EquipmentId[][] {
  const ids = EQUIPMENT.map((e) => e.id)
  const out: EquipmentId[][] = []
  for (let mask = 0; mask < 1 << ids.length; mask++) {
    out.push(ids.filter((_, i) => mask & (1 << i)))
  }
  return out
}

/** Deterministic rng for shuffle tests. */
export function seeded(seed = 1): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
