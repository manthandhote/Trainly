import { describe, expect, it } from 'vitest'
import { CATALOG, EXERCISES } from '../src/data/catalog.ts'
import { PREFERRED } from '../src/data/preferred.ts'
import { CUSTOM_EXERCISES } from '../src/data/customExercises.ts'
import { buildCatalog, type RawExercise } from '../src/domain/buildCatalog.ts'

const byId = new Map(EXERCISES.map((e) => [e.id, e]))

describe('catalog', () => {
  it('every preferred id exists in the catalog', () => {
    for (const list of Object.values(PREFERRED)) for (const p of list!) expect(byId.has(p.id), p.id).toBe(true)
  })
  it('every override id exists in the dataset', () => {
    expect(CATALOG.unknownOverrideIds).toEqual([])
  })
  it('overrides correct the primary muscle', () => {
    expect(byId.get('Dumbbell_Floor_Press')!.primaryMuscles).toEqual(['chest', 'triceps'])
    expect(byId.get('Chin-Up')!.primaryMuscles).toEqual(['biceps', 'lats'])
  })
  it('custom exercises are marked custom and have no image', () => {
    expect(CUSTOM_EXERCISES).toHaveLength(3)
    for (const c of CUSTOM_EXERCISES) {
      expect(byId.get(c.id)!.source).toBe('custom')
      expect(c.images).toEqual([])
      expect(c.instructions.length).toBeGreaterThan(0)
    }
  })
  it('exercise ids are unique', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length)
  })
})

describe('rack / spotter safety note', () => {
  it('is set on heavy barbell lifts only', () => {
    expect(byId.get('Barbell_Bench_Press_-_Medium_Grip')!.safetyNote).toMatch(/rack|spotter/i)
    expect(byId.get('Pushups')!.safetyNote).toBeUndefined()
    expect(byId.get('Dumbbell_Bench_Press')!.safetyNote).toBeUndefined()
    for (const e of EXERCISES) if (e.safetyNote) expect(e.requires.some((a) => a.includes('barbell')), e.id).toBe(true)
  })
})

describe('buildCatalog rules', () => {
  const raw = (p: Partial<RawExercise> & { id: string }): RawExercise => ({
    name: p.id, level: 'beginner', mechanic: 'compound', equipment: 'dumbbell', category: 'strength',
    primaryMuscles: ['chest'], secondaryMuscles: [], instructions: ['Lift.'], images: [], ...p,
  })
  const build = (list: RawExercise[]) => buildCatalog(list, {}, [])

  it('maps dataset equipment to cards', () => {
    const c = build([raw({ id: 'a', equipment: 'body only' }), raw({ id: 'b', equipment: 'kettlebells' })])
    expect(c.exercises.map((e) => e.requires)).toEqual([[['bodyweight']], [['kettlebell']]])
  })
  it('adds bench when the name or instructions mention one', () => {
    const c = build([raw({ id: 'Incline Curl', name: 'Incline Curl' }), raw({ id: 'x', instructions: ['Lie on a flat bench.'] })])
    expect(c.exercises.every((e) => e.requires[0].includes('bench'))).toBe(true)
  })
  it('excludes "other" equipment and unselectable surfaces as ambiguous', () => {
    const c = build([
      raw({ id: 'o', equipment: 'other' }),
      raw({ id: 'box', equipment: 'body only', instructions: ['Put your feet on a box.'] }),
    ])
    expect(c.exercises).toEqual([])
    expect(c.exclusions.map((e) => e.kind)).toEqual(['ambiguous', 'ambiguous'])
  })
  it('excludes machines, stretching and expert level', () => {
    const c = build([
      raw({ id: 'm', equipment: 'machine' }),
      raw({ id: 's', category: 'stretching' }),
      raw({ id: 'e', level: 'expert' }),
    ])
    expect(c.exercises).toEqual([])
  })
})
