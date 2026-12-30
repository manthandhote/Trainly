import { EQUIPMENT } from './equipment.ts'
import { poolForMuscle, type Library } from './generate.ts'
import type { EquipmentId, MuscleId } from './types.ts'

export interface EquipmentSuggestion {
  /** Equipment to add (one item, or a pair when no single item helps). */
  equipment: EquipmentId[]
  /** How many more exercises it would unlock for this muscle. */
  added: number
}

export interface MuscleCoverage {
  muscle: MuscleId
  /** Exercises available with the current equipment. */
  count: number
  /** Best equipment to add, most useful first. Empty when nothing helps. */
  suggestions: EquipmentSuggestion[]
}

/**
 * How many exercises exist for a muscle with the selected equipment, and which
 * extra equipment would add options. Single items are tried first; pairs are
 * only suggested when no single item helps (e.g. bench-only exercises that
 * also need dumbbells).
 */
export function muscleCoverage(
  muscle: MuscleId,
  selected: readonly EquipmentId[],
  lib: Library,
): MuscleCoverage {
  const count = poolForMuscle(muscle, selected, lib).length
  const missing = EQUIPMENT.map((e) => e.id).filter((e) => !selected.includes(e))
  const gain = (add: EquipmentId[]) => poolForMuscle(muscle, [...selected, ...add], lib).length - count

  const singles = missing
    .map((e) => ({ equipment: [e], added: gain([e]) }))
    .filter((s) => s.added > 0)
    .sort((a, b) => b.added - a.added)
  if (singles.length > 0) return { muscle, count, suggestions: singles.slice(0, 3) }

  const pairs: EquipmentSuggestion[] = []
  for (let i = 0; i < missing.length; i++) {
    for (let j = i + 1; j < missing.length; j++) {
      const added = gain([missing[i], missing[j]])
      if (added > 0) pairs.push({ equipment: [missing[i], missing[j]], added })
    }
  }
  pairs.sort((a, b) => b.added - a.added)
  return { muscle, count, suggestions: pairs.slice(0, 2) }
}

export function equipmentLabel(id: EquipmentId): string {
  return EQUIPMENT.find((e) => e.id === id)?.label ?? id
}
