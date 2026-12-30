import type { EquipmentId, Exercise, Requirement } from './types.ts'

export const EQUIPMENT: { id: EquipmentId; label: string }[] = [
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'dumbbell', label: 'Dumbbell' },
  { id: 'barbell', label: 'Barbell' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'band', label: 'Band' },
  { id: 'plate', label: 'Plate' },
  { id: 'pullup-bar', label: 'Pull-up bar' },
  { id: 'bench', label: 'Bench' },
]

export function toSet(selected: Iterable<EquipmentId>): Set<EquipmentId> {
  return selected instanceof Set ? selected : new Set(selected)
}

/** True when at least one alternative is fully covered by the selection. */
export function isSatisfied(requires: Requirement, selected: Iterable<EquipmentId>): boolean {
  const have = toSet(selected)
  return requires.some((alt) => alt.every((e) => have.has(e)))
}

/** Never returns an exercise that needs equipment that is not selected. */
export function filterByEquipment(
  exercises: readonly Exercise[],
  selected: Iterable<EquipmentId>,
): Exercise[] {
  const have = toSet(selected)
  return exercises.filter((ex) => isSatisfied(ex.requires, have))
}

/**
 * Can load be added, given what the user actually has?
 * True when some satisfied alternative includes a loadable item.
 */
export function isLoadable(
  ex: Exercise,
  selected: Iterable<EquipmentId>,
  loadable: readonly EquipmentId[],
): boolean {
  const have = toSet(selected)
  return ex.requires.some(
    (alt) => alt.every((e) => have.has(e)) && alt.some((e) => loadable.includes(e)),
  )
}
