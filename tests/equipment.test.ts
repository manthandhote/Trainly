import { describe, expect, it } from 'vitest'
import { filterByEquipment, isLoadable, isSatisfied } from '../src/domain/equipment.ts'
import { TRAINING_RULES } from '../src/config/trainingRules.ts'
import { EXERCISES } from '../src/data/catalog.ts'
import { allEquipmentSubsets, ex } from './helpers.ts'

describe('isSatisfied', () => {
  it('needs every item of at least one alternative', () => {
    const r = [['dumbbell', 'bench']] as const
    expect(isSatisfied(r.map((a) => [...a]), ['dumbbell'])).toBe(false)
    expect(isSatisfied(r.map((a) => [...a]), ['dumbbell', 'bench'])).toBe(true)
  })
  it('accepts any alternative (bodyweight OR dumbbell)', () => {
    const r = [['bodyweight'], ['dumbbell']] as never
    expect(isSatisfied(r, ['dumbbell'])).toBe(true)
    expect(isSatisfied(r, ['bodyweight'])).toBe(true)
    expect(isSatisfied(r, ['barbell'])).toBe(false)
  })
  it('nothing is available with no equipment selected', () => {
    expect(isSatisfied([['bodyweight']], [])).toBe(false)
  })
})

describe('filterByEquipment', () => {
  const list = [
    ex({ id: 'pushup', requires: [['bodyweight']] }),
    ex({ id: 'bench-press', requires: [['dumbbell', 'bench']] }),
    ex({ id: 'floor-press', requires: [['dumbbell']] }),
  ]
  it('never returns an exercise needing unselected equipment', () => {
    expect(filterByEquipment(list, ['dumbbell']).map((e) => e.id)).toEqual(['floor-press'])
    expect(filterByEquipment(list, ['dumbbell', 'bench']).map((e) => e.id)).toEqual(['bench-press', 'floor-press'])
    expect(filterByEquipment(list, [])).toEqual([])
  })
})

describe('isLoadable', () => {
  const loadable = TRAINING_RULES.loadableEquipment
  it('counts dumbbell, barbell, kettlebell and plate only', () => {
    expect(isLoadable(ex({ id: 'a', requires: [['dumbbell']] }), ['dumbbell'], loadable)).toBe(true)
    expect(isLoadable(ex({ id: 'b', requires: [['band']] }), ['band'], loadable)).toBe(false)
    expect(isLoadable(ex({ id: 'c', requires: [['bodyweight']] }), ['bodyweight'], loadable)).toBe(false)
  })
  it('depends on the alternative the user can actually use', () => {
    const single = ex({ id: 's', requires: [['bodyweight'], ['dumbbell']] })
    expect(isLoadable(single, ['bodyweight'], loadable)).toBe(false)
    expect(isLoadable(single, ['bodyweight', 'dumbbell'], loadable)).toBe(true)
  })
})

describe('real catalog under every equipment selection', () => {
  const subsets = allEquipmentSubsets()
  it('only returns exercises whose requirements are covered (256 selections)', () => {
    for (const sel of subsets) {
      const have = new Set(sel)
      for (const e of filterByEquipment(EXERCISES, sel)) {
        expect(e.requires.some((alt) => alt.every((x) => have.has(x))), `${e.id} with [${sel}]`).toBe(true)
      }
    }
  })
  it('returns nothing when nothing is selected', () => {
    expect(filterByEquipment(EXERCISES, [])).toEqual([])
  })
  it('every exercise has at least one non-empty requirement alternative', () => {
    for (const e of EXERCISES) {
      expect(e.requires.length, e.id).toBeGreaterThan(0)
      for (const alt of e.requires) expect(alt.length, e.id).toBeGreaterThan(0)
    }
  })
  it('gates the special cases from the brief', () => {
    const ids = (sel: string[]) => new Set(filterByEquipment(EXERCISES, sel as never).map((e) => e.id))
    expect(ids(['bodyweight']).has('Decline_Push-Up')).toBe(false)
    expect(ids(['bodyweight', 'bench']).has('Decline_Push-Up')).toBe(true)
    expect(ids(['bodyweight', 'dumbbell']).has('Chin-Up')).toBe(false)
    expect(ids(['pullup-bar']).has('Chin-Up')).toBe(true)
    expect(ids(['dumbbell']).has('Dumbbell_Flyes')).toBe(false)
    expect(ids(['dumbbell', 'bench']).has('Dumbbell_Flyes')).toBe(true)
    expect(ids(['dumbbell']).has('custom-dumbbell-floor-fly')).toBe(true)
  })
})
