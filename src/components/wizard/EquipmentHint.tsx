import { equipmentLabel, type MuscleCoverage } from '../../domain/coverage.ts'

/** "Dumbbell (+10) or Pull-up bar (+1)" */
export function suggestionText(c: MuscleCoverage): string | null {
  if (c.suggestions.length === 0) return null
  return c.suggestions
    .map((s) => `${s.equipment.map(equipmentLabel).join(' + ')} (+${s.added})`)
    .join(' or ')
}

export type CoverageKind = 'none' | 'few' | 'ok'

/** One wording for the muscle list and the body map. */
export function coverageText(c: MuscleCoverage): { kind: CoverageKind; text: string } {
  const hint = suggestionText(c)
  if (c.count === 0) {
    return { kind: 'none', text: `No exercises for your equipment${hint ? `. Add ${hint}` : ''}` }
  }
  if (c.count === 1) return { kind: 'few', text: `Only 1 exercise${hint ? `. Add ${hint}` : ''}` }
  return { kind: 'ok', text: `${c.count} exercises` }
}
