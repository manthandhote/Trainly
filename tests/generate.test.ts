import { describe, expect, it } from 'vitest'
import { LIBRARY } from '../src/data/library.ts'
import {
  addItem, candidatesFor, changeGoal, generateWorkout, moveItem, poolForMuscle, removeItem, shuffleItem,
} from '../src/domain/generate.ts'
import { isSatisfied } from '../src/domain/equipment.ts'
import type { EquipmentId, MuscleId } from '../src/domain/types.ts'
import { MUSCLE_IDS } from '../src/domain/muscles.ts'
import { allEquipmentSubsets, seeded } from './helpers.ts'

const gen = (muscles: MuscleId[], equipment: EquipmentId[], goal: 'growth' | 'strength' | 'endurance' = 'growth') =>
  generateWorkout({ muscles, equipment, goal }, LIBRARY)
const names = (w: ReturnType<typeof gen>) => w.items.map((i) => i.exercise.id)

describe('generateWorkout: preferred order', () => {
  it('chest, bodyweight only: push-up first, never needs unselected gear', () => {
    const w = gen(['chest'], ['bodyweight'])
    expect(names(w)[0]).toBe('Pushups')
    expect(w.items).toHaveLength(2)
    expect(names(w)).not.toContain('Decline_Push-Up')
  })
  it('chest, dumbbell + bodyweight: push-up, then floor press', () => {
    expect(names(gen(['chest'], ['bodyweight', 'dumbbell']))).toEqual(['Pushups', 'Dumbbell_Floor_Press'])
  })
  it('chest, dumbbell only: floor press, then custom floor fly', () => {
    expect(names(gen(['chest'], ['dumbbell']))).toEqual(['Dumbbell_Floor_Press', 'custom-dumbbell-floor-fly'])
  })
  it('biceps: chin-up only with a pull-up bar', () => {
    expect(names(gen(['biceps'], ['dumbbell', 'pullup-bar']))).toEqual(['Chin-Up', 'Concentration_Curls'])
    expect(names(gen(['biceps'], ['dumbbell']))).toEqual(['Concentration_Curls', 'Dumbbell_Bicep_Curl'])
  })
  it('calves: standing before seated', () => {
    expect(names(gen(['calves'], ['bodyweight']))).toEqual([
      'custom-single-leg-standing-calf-raise',
      'custom-standing-calf-raise-bodyweight',
    ])
    const pool = poolForMuscle('calves', ['bodyweight', 'dumbbell'], LIBRARY).map((e) => e.id)
    expect(pool.indexOf('Dumbbell_Seated_One-Leg_Calf_Raise')).toBeGreaterThan(pool.indexOf('Standing_Dumbbell_Calf_Raise'))
    expect(pool.indexOf('Dumbbell_Seated_One-Leg_Calf_Raise')).toBeGreaterThan(pool.indexOf('custom-single-leg-standing-calf-raise'))
  })
  it('seated dumbbell calf raise needs only a dumbbell (any sturdy chair), no bench', () => {
    expect(poolForMuscle('calves', ['dumbbell'], LIBRARY).map((e) => e.id)).toContain('Dumbbell_Seated_One-Leg_Calf_Raise')
    expect(poolForMuscle('calves', ['bodyweight'], LIBRARY).map((e) => e.id)).not.toContain('Dumbbell_Seated_One-Leg_Calf_Raise')
  })
  it('calves use 10-15 reps, 60-90 s rest and a bottom pause', () => {
    const p = gen(['calves'], ['bodyweight']).items[0].prescription
    expect([p.repsMin, p.repsMax]).toEqual([10, 15])
    expect(p.restSec).toBeGreaterThanOrEqual(60)
    expect(p.restSec).toBeLessThanOrEqual(90)
    expect(p.pauseBottomSec).toBeGreaterThan(0)
  })
  it('falls back to dataset filtering for other muscles', () => {
    const w = gen(['quadriceps'], ['bodyweight'])
    expect(w.items).toHaveLength(2)
    expect(w.items.every((i) => i.exercise.primaryMuscles.includes('quadriceps'))).toBe(true)
  })
})

describe('generateWorkout: rules', () => {
  it('defaults to 2 exercises per muscle with no duplicates across muscles', () => {
    const w = gen(['chest', 'biceps', 'calves'], ['bodyweight', 'dumbbell', 'pullup-bar'])
    expect(w.items).toHaveLength(6)
    expect(new Set(names(w)).size).toBe(6)
  })
  it('reports muscles with no exercise for the equipment', () => {
    const w = gen(['biceps'], ['plate'])
    expect(w.items.every((i) => i.muscle === 'biceps')).toBe(true)
    // 'Reverse Plate Curls' is the only plate/biceps exercise
    expect(w.items.length).toBeLessThanOrEqual(2)
    const none = gen(['neck'], ['band'])
    expect(none.emptyMuscles).toEqual(['neck'])
  })
  it('growth: 3 x 8-12; rest 120 compound / 90 isolation', () => {
    const w = gen(['chest'], ['bodyweight', 'dumbbell'])
    const [push, fly] = [w.items[0], gen(['chest'], ['dumbbell']).items[1]]
    expect(push.prescription).toMatchObject({ sets: 3, repsMin: 8, repsMax: 12, restSec: 120 })
    expect(fly.prescription.restSec).toBe(90)
  })
  it('strength with load: 3 x 4-6, 180 s', () => {
    const w = gen(['biceps'], ['dumbbell'], 'strength')
    expect(w.items[0].prescription).toMatchObject({ sets: 3, repsMin: 4, repsMax: 6, restSec: 180, fellBackFromStrength: false })
    expect(w.notices).toEqual([])
  })
  it('strength without load falls back to growth range and shows a notice', () => {
    const w = gen(['chest'], ['bodyweight'], 'strength')
    expect(w.items[0].prescription).toMatchObject({ repsMin: 8, repsMax: 12, fellBackFromStrength: true })
    expect(w.notices).toHaveLength(1)
  })
  it('endurance: 15-20 reps, short rest', () => {
    const p = gen(['chest'], ['bodyweight'], 'endurance').items[0].prescription
    expect([p.repsMin, p.repsMax]).toEqual([15, 20])
    expect(p.restSec).toBeLessThanOrEqual(60)
  })
  it('never selects unselected equipment, for every selection and muscle', () => {
    for (const sel of allEquipmentSubsets()) {
      for (const muscle of MUSCLE_IDS) {
        const w = gen([muscle], sel)
        for (const i of w.items) expect(isSatisfied(i.exercise.requires, sel), `${i.exercise.id} [${sel}]`).toBe(true)
      }
    }
  })
})

describe('editing', () => {
  const base = () => gen(['chest', 'biceps'], ['bodyweight', 'dumbbell', 'pullup-bar', 'bench'])
  it('shuffle swaps to another exercise for the same muscle without duplicates', () => {
    const w = base()
    const s = shuffleItem(w, 0, LIBRARY, seeded(7))
    expect(s.items[0].exercise.id).not.toBe(w.items[0].exercise.id)
    expect(s.items[0].muscle).toBe(w.items[0].muscle)
    expect(new Set(names(s)).size).toBe(s.items.length)
    expect(isSatisfied(s.items[0].exercise.requires, w.equipment)).toBe(true)
  })
  it('shuffle is a no-op when there is no alternative', () => {
    const w = gen(['neck'], ['bodyweight'])
    expect(shuffleItem(w, 0, LIBRARY)).toBe(w)
  })
  it('remove, move and add', () => {
    const w = base()
    expect(removeItem(w, 0).items).toHaveLength(w.items.length - 1)
    const moved = moveItem(w, 0, 2)
    expect(moved.items[2].exercise.id).toBe(w.items[0].exercise.id)
    const extra = candidatesFor(w, 'chest', LIBRARY)[0]
    const added = addItem(w, 'chest', extra)
    expect(added.items).toHaveLength(w.items.length + 1)
    expect(addItem(added, 'chest', extra)).toBe(added)
  })
  it('changing goal re-prescribes', () => {
    const w = changeGoal(base(), 'endurance')
    expect(w.items.every((i) => i.prescription.repsMin === 15 || i.exercise.primaryMuscles.includes('calves'))).toBe(true)
  })
})

describe('chest order depends on Bench', () => {
  it('Bench selected: dumbbell bench press, incline press, push-up, floor press', () => {
    const pool = poolForMuscle('chest', ['bodyweight', 'dumbbell', 'bench'], LIBRARY).map((e) => e.id)
    expect(pool.slice(0, 4)).toEqual(['Dumbbell_Bench_Press', 'Incline_Dumbbell_Press', 'Pushups', 'Dumbbell_Floor_Press'])
    expect(names(gen(['chest'], ['bodyweight', 'dumbbell', 'bench']))).toEqual(['Dumbbell_Bench_Press', 'Incline_Dumbbell_Press'])
  })
  it('Bench without dumbbells: unavailable items are skipped', () => {
    expect(names(gen(['chest'], ['bodyweight', 'bench']))).toEqual(['Pushups', 'Decline_Push-Up'])
  })
  it('without Bench the order is unchanged', () => {
    expect(names(gen(['chest'], ['bodyweight', 'dumbbell']))).toEqual(['Pushups', 'Dumbbell_Floor_Press'])
  })
})

describe('multiple primary muscles', () => {
  it('chin-up is offered for both biceps and lats', () => {
    const sel: EquipmentId[] = ['pullup-bar']
    expect(poolForMuscle('biceps', sel, LIBRARY).map((e) => e.id)).toContain('Chin-Up')
    expect(poolForMuscle('lats', sel, LIBRARY).map((e) => e.id)).toContain('Chin-Up')
  })
  it('floor press is offered for both chest and triceps', () => {
    expect(poolForMuscle('chest', ['dumbbell'], LIBRARY).map((e) => e.id)).toContain('Dumbbell_Floor_Press')
    expect(poolForMuscle('triceps', ['dumbbell'], LIBRARY).map((e) => e.id)).toContain('Dumbbell_Floor_Press')
  })
  it('an exercise is never added twice when two selected muscles share it', () => {
    const w = gen(['biceps', 'lats'], ['pullup-bar', 'dumbbell'])
    expect(names(w).filter((id) => id === 'Chin-Up')).toHaveLength(1)
    expect(new Set(names(w)).size).toBe(w.items.length)
  })
})
