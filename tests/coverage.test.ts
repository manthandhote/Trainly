import { describe, expect, it } from 'vitest'
import { LIBRARY } from '../src/data/library.ts'
import { muscleCoverage } from '../src/domain/coverage.ts'
import { EQUIPMENT } from '../src/domain/equipment.ts'
import { MUSCLE_IDS } from '../src/domain/muscles.ts'
import { fromSaved, toSaved } from '../src/domain/serialize.ts'
import type { EquipmentId } from '../src/domain/types.ts'
import { generateWorkout } from '../src/domain/generate.ts'

describe('muscleCoverage', () => {
  it('reports zero options and suggests what would help', () => {
    const c = muscleCoverage('biceps', ['bodyweight'], LIBRARY)
    expect(c.count).toBe(0)
    const ids = c.suggestions.flatMap((s) => s.equipment)
    expect(ids[0]).toBe('dumbbell')
    expect(c.suggestions.length).toBeLessThanOrEqual(3)
    expect(c.suggestions[0].added).toBeGreaterThanOrEqual(c.suggestions.at(-1)!.added)
  })
  it('suggestions only contain unselected equipment and always add options', () => {
    const sel: EquipmentId[] = ['dumbbell', 'bodyweight']
    for (const m of MUSCLE_IDS) {
      const c = muscleCoverage(m, sel, LIBRARY)
      for (const s of c.suggestions) {
        expect(s.added, m).toBeGreaterThan(0)
        for (const e of s.equipment) expect(sel.includes(e), `${m}:${e}`).toBe(false)
      }
    }
  })
  it('suggests a pair when no single item helps (bench-only content needs dumbbells too)', () => {
    // Every selectable equipment id exists
    expect(EQUIPMENT).toHaveLength(8)
    const c = muscleCoverage('forearms', ['bodyweight'], LIBRARY)
    expect(c.count).toBe(0)
    expect(c.suggestions.length).toBeGreaterThan(0)
  })
  it('nothing to suggest when everything is selected', () => {
    const all = EQUIPMENT.map((e) => e.id)
    expect(muscleCoverage('chest', all, LIBRARY).suggestions).toEqual([])
  })
})

describe('saved workout serialization', () => {
  const w = generateWorkout({ muscles: ['chest', 'biceps'], equipment: ['bodyweight', 'dumbbell'], goal: 'strength' }, LIBRARY)
  it('round-trips through JSON', () => {
    const back = fromSaved(JSON.parse(JSON.stringify(toSaved(w, ['chest', 'biceps']))), LIBRARY)!
    expect(back.muscles).toEqual(['chest', 'biceps'])
    expect(back.workout.items.map((i) => i.exercise.id)).toEqual(w.items.map((i) => i.exercise.id))
    expect(back.workout.items.map((i) => i.prescription)).toEqual(w.items.map((i) => i.prescription))
  })
  it('rejects malformed data and skips removed exercises', () => {
    expect(fromSaved(null, LIBRARY)).toBeNull()
    expect(fromSaved({ v: 2 }, LIBRARY)).toBeNull()
    const data = toSaved(w, ['chest'])
    data.items.push({ exerciseId: 'gone', muscle: 'chest' })
    expect(fromSaved(data, LIBRARY)!.workout.items).toHaveLength(w.items.length)
  })
})
