import { describe, expect, it } from 'vitest'
import { distinctTrainingDays, weeklySetsByMuscle, weeklySummary } from '../src/domain/volume.ts'
import { suggestProgression } from '../src/domain/progression.ts'
import type { CompletedSet } from '../src/domain/types.ts'

const noon = (d: number) => new Date(2026, 11, d, 12).getTime()
const set = (day: number, muscle: 'chest' | 'biceps' = 'chest'): CompletedSet => ({
  exerciseId: 'x', primaryMuscles: [muscle], completedAt: noon(day),
})
const now = noon(22)

describe('weekly volume (completed sets only)', () => {
  const sets = [set(22), set(22), set(20), set(20, 'biceps'), set(10)] // day 10 is outside the 7-day window
  it('counts sets per muscle in the last 7 days', () => {
    expect(weeklySetsByMuscle(sets, now)).toEqual({ chest: 3, biceps: 1 })
  })
  it('counts distinct training days', () => {
    expect(distinctTrainingDays(sets, now)).toBe(2)
    expect(distinctTrainingDays([], now)).toBe(0)
  })
  it('ignores sets in the future', () => {
    expect(weeklySetsByMuscle([set(25)], now)).toEqual({})
  })
  it('compares with the target of 10 sets and 2 days; beginners start lower', () => {
    const s = weeklySummary(sets, ['chest'], now)
    expect(s.muscles[0]).toMatchObject({ sets: 3, target: 10, remaining: 7, met: false })
    expect(s.daysMet).toBe(true)
    expect(weeklySummary(sets, ['chest'], now, { beginner: true }).muscles[0].target).toBeLessThan(10)
    expect(weeklySummary([set(22)], ['chest'], now).daysMet).toBe(false)
  })
})

describe('progression', () => {
  const base = { plannedSets: 3, repsMax: 12 }
  it('suggests load when every set hit the top of the range', () => {
    expect(suggestProgression({ ...base, completedReps: [12, 12, 12], loadable: true })?.kind).toBe('increase-load')
  })
  it('suggests a harder variation for non-loadable exercises', () => {
    expect(suggestProgression({ ...base, completedReps: [12, 13, 12], loadable: false })?.kind).toBe('harder-variation')
  })
  it('suggests nothing otherwise', () => {
    expect(suggestProgression({ ...base, completedReps: [12, 11, 12], loadable: true })).toBeNull()
    expect(suggestProgression({ ...base, completedReps: [12, 12], loadable: true })).toBeNull()
  })
})

describe('weekly volume with multiple primary muscles (real catalog)', () => {
  it('a completed chin-up set counts for biceps AND lats', async () => {
    const { EXERCISES } = await import('../src/data/catalog.ts')
    const chin = EXERCISES.find((e) => e.id === 'Chin-Up')!
    const sets: CompletedSet[] = [1, 2, 3].map(() => ({
      exerciseId: chin.id, primaryMuscles: chin.primaryMuscles, completedAt: noon(22),
    }))
    expect(weeklySetsByMuscle(sets, now)).toEqual({ biceps: 3, lats: 3 })
    const s = weeklySummary(sets, ['biceps', 'lats', 'chest'], now)
    expect(s.muscles.map((m) => m.sets)).toEqual([3, 3, 0])
    expect(s.days).toBe(1)
  })
})
