import type { MuscleId } from './types.ts'

export const MUSCLES: { id: MuscleId; label: string }[] = [
  { id: 'chest', label: 'Chest' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'forearms', label: 'Forearms' },
  { id: 'abdominals', label: 'Abs' },
  { id: 'quadriceps', label: 'Quads' },
  { id: 'adductors', label: 'Inner thighs' },
  { id: 'abductors', label: 'Outer thighs' },
  { id: 'calves', label: 'Calves' },
  { id: 'traps', label: 'Traps' },
  { id: 'lats', label: 'Lats' },
  { id: 'middle back', label: 'Mid back' },
  { id: 'lower back', label: 'Lower back' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'neck', label: 'Neck' },
]

export const MUSCLE_IDS: MuscleId[] = MUSCLES.map((m) => m.id)

export function muscleLabel(id: MuscleId): string {
  return MUSCLES.find((m) => m.id === id)?.label ?? id
}
