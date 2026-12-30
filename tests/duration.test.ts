import { TRAINING_RULES } from '../src/config/trainingRules.ts'
import { describe, expect, it } from 'vitest'
import { estimateWorkoutDuration, formatDuration, setSeconds, timingReps } from '../src/domain/duration.ts'
import { LIBRARY } from '../src/data/library.ts'
import { generateWorkout } from '../src/domain/generate.ts'
import { ex, item, rx } from './helpers.ts'

describe('set time = reps x tempo', () => {
  it('8-12 reps at 1.5 s up + 2.5 s down is within 30-50 s', () => {
    for (const [a, b] of [[8, 8], [10, 10], [12, 12], [8, 12]]) {
      const t = setSeconds(rx({ repsMin: a, repsMax: b }), false)
      expect(t).toBeGreaterThanOrEqual(30)
      expect(t).toBeLessThanOrEqual(50)
    }
  })
  it('uses the middle of the range', () => {
    expect(timingReps(rx({ repsMin: 8, repsMax: 12 }))).toBe(10)
    expect(setSeconds(rx({ repsMin: 8, repsMax: 12 }), false)).toBe(40)
  })
  it('times both sides for single-arm / single-leg, plus a switch', () => {
    expect(setSeconds(rx(), true)).toBe(40 * 2 + TRAINING_RULES.sideSwitchSec)
  })
  it('adds the bottom pause for calf raises', () => {
    const calf = rx({ repsMin: 10, repsMax: 14, pauseBottomSec: 2 })
    expect(setSeconds(calf, false)).toBe(12 * 6)
  })
})

describe('estimateWorkoutDuration', () => {
  const a = item(ex({ id: 'a', mechanic: 'isolation' }), rx({ restSec: 90 }))
  const b = item(ex({ id: 'b' }), rx({ restSec: 120 }))
  it('sums work, rest after every set except the last, and the warm-up', () => {
    const d = estimateWorkoutDuration([a, b])
    expect(d.workSec).toBe(6 * 40)
    expect(d.restSec).toBe(3 * 90 + 2 * 120)
    expect(d.warmupSec).toBe(300)
    expect(d.totalSec).toBe(300 + 240 + 510)
  })
  it('can exclude the warm-up and handles an empty workout', () => {
    expect(estimateWorkoutDuration([a], { includeWarmup: false }).totalSec).toBe(3 * 40 + 2 * 90)
    expect(estimateWorkoutDuration([]).totalSec).toBe(0)
  })
  it('counts unilateral exercises twice', () => {
    const uni = item(ex({ id: 'u', unilateral: true }), rx({ sets: 1 }))
    expect(estimateWorkoutDuration([uni], { includeWarmup: false }).workSec).toBe(40 * 2 + TRAINING_RULES.sideSwitchSec)
  })
  it('gives a plausible total for a default generated session', () => {
    const w = generateWorkout({ muscles: ['chest', 'biceps'], equipment: ['bodyweight', 'dumbbell'], goal: 'growth' }, LIBRARY)
    const min = estimateWorkoutDuration(w.items).totalSec / 60
    expect(min).toBeGreaterThan(20)
    expect(min).toBeLessThan(70)
  })
})

describe('formatDuration', () => {
  it('formats minutes and hours', () => {
    expect(formatDuration(29 * 60 + 40)).toBe('30 min')
    expect(formatDuration(65 * 60)).toBe('1 h 05 min')
  })
})
