import { describe, expect, it } from 'vitest'
import {
  adjustCountdown, completeSet, completedSetsOf, currentItem, elapsedMs, endWorkout, goBack, isExpired, isSession,
  lastPerformance, mergeCompletedSets, pause, plannedSets, playerItemFrom, prefillFor, recordSet, remainingMs, resume,
  skipCountdown, skipExercise, startSession, summarize, tick, upNext, type PlayerItem, type PlayerSession,
  adjustReps, adjustTimedSec, runReps, setMode, startRun, timedRemainingMs,
} from '../src/domain/player.ts'
import { dueCues, freshMemory, introText } from '../src/domain/cues.ts'
import { suggestProgression } from '../src/domain/progression.ts'
import { weeklySetsByMuscle, weeklySummary } from '../src/domain/volume.ts'
import { TRAINING_RULES } from '../src/config/trainingRules.ts'
import type { CompletedSet } from '../src/domain/types.ts'
import { ex, item, rx } from './helpers.ts'

const SEC = 1000
const T0 = new Date(2026, 11, 22, 10, 0, 0).getTime()
const bench = playerItemFrom(item(ex({ id: 'bench', name: 'Bench', primaryMuscles: ['chest'] }), rx({ sets: 3, restSec: 90 })), true)
const curl = playerItemFrom(item(ex({ id: 'curl', name: 'Curl', primaryMuscles: ['biceps'], mechanic: 'isolation' }), rx({ sets: 2, restSec: 60 })), true)
const lunge = playerItemFrom(item(ex({ id: 'lunge', name: 'Single-leg raise', primaryMuscles: ['calves'], unilateral: true }), rx({ sets: 2, restSec: 75 })), false)
const chin = playerItemFrom(item(ex({ id: 'chin', name: 'Chin-up', primaryMuscles: ['biceps', 'lats'] }), rx({ sets: 1, restSec: 60 })), false)

/** What a page reload does to the session: it goes through JSON and nothing else survives. */
const reload = (s: PlayerSession): PlayerSession => JSON.parse(JSON.stringify(s))

/** Start and skip the warm-up so tests begin on the first working set. */
function begin(items: PlayerItem[], at = T0): PlayerSession {
  return skipCountdown(startSession(items, at, 'sess-1'), at)
}

describe('countdown maths (stored end time, not a counter)', () => {
  it('starts a 5-minute warm-up that ends at a fixed timestamp', () => {
    const s = startSession([bench], T0, 'a')
    expect(s.phase).toBe('warmup')
    expect(s.timer?.endsAt).toBe(T0 + 300 * SEC)
    expect(remainingMs(s, T0)).toBe(300 * SEC)
    expect(remainingMs(s, T0 + 45 * SEC)).toBe(255 * SEC)
  })

  it('gives the exact remaining time after a reload, however long the page was gone', () => {
    const s = startSession([bench], T0, 'a')
    const back = reload(s)
    expect(remainingMs(back, T0 + 120 * SEC)).toBe(180 * SEC)
    // Reading the clock many times changes nothing: there is no counter to drift.
    for (let i = 0; i < 1000; i++) tick(back, T0 + 120 * SEC)
    expect(remainingMs(back, T0 + 120 * SEC)).toBe(180 * SEC)
    expect(back.timer?.endsAt).toBe(s.timer?.endsAt)
  })

  it('a rest that ended while the phone was locked is over when the page returns', () => {
    let s = begin([bench])
    s = completeSet(s, T0 + 40 * SEC)
    expect(s.phase).toBe('rest')
    expect(remainingMs(s, T0 + 40 * SEC)).toBe(90 * SEC)
    const restored = reload(s)
    expect(isExpired(restored, T0 + 100 * SEC)).toBe(false)
    expect(restored.phase).toBe('rest')
    const later = tick(restored, T0 + 400 * SEC) // five minutes later
    expect(later.phase).toBe('work')
    expect([later.itemIndex, later.setIndex]).toEqual([0, 1])
  })

  it('does not advance before the end time and returns the same object', () => {
    const s = startSession([bench], T0, 'a')
    expect(tick(s, T0 + 299_999)).toBe(s)
    expect(tick(s, T0 + 300 * SEC).phase).toBe('work')
  })

  it('pause freezes the remaining time and resume continues from it, also across a reload', () => {
    let s = begin([bench])
    s = completeSet(s, T0) // rest 90 s
    s = pause(s, T0 + 30 * SEC) // 60 s left
    expect(s.timer).toMatchObject({ endsAt: null, remainingMs: 60 * SEC })
    s = reload(s)
    expect(remainingMs(s, T0 + 10 * 60 * SEC)).toBe(60 * SEC) // ten minutes later, still 60 s
    expect(tick(s, T0 + 10 * 60 * SEC)).toBe(s) // a paused rest never expires
    const resumed = resume(s, T0 + 10 * 60 * SEC)
    expect(remainingMs(resumed, T0 + 10 * 60 * SEC)).toBe(60 * SEC)
    expect(remainingMs(resumed, T0 + 10 * 60 * SEC + 20 * SEC)).toBe(40 * SEC)
  })

  it('workout time excludes paused time', () => {
    let s = begin([bench])
    s = pause(s, T0 + 60 * SEC)
    expect(elapsedMs(s, T0 + 500 * SEC)).toBe(60 * SEC) // frozen while paused
    s = resume(reload(s), T0 + 160 * SEC) // paused for 100 s
    expect(elapsedMs(s, T0 + 220 * SEC)).toBe(120 * SEC)
  })

  it('+15 s and -15 s move the end time; going below zero ends the countdown', () => {
    let s = begin([bench])
    s = completeSet(s, T0) // 90 s
    s = adjustCountdown(s, 15 * SEC, T0 + 10 * SEC)
    expect(remainingMs(s, T0 + 10 * SEC)).toBe(95 * SEC)
    expect(s.timer?.totalMs).toBe(95 * SEC)
    s = adjustCountdown(s, -15 * SEC, T0 + 10 * SEC)
    expect(remainingMs(s, T0 + 10 * SEC)).toBe(80 * SEC)
    const nearEnd = adjustCountdown(s, -15 * SEC, T0 + 85 * SEC) // 5 s left, minus 15
    expect(remainingMs(nearEnd, T0 + 85 * SEC)).toBe(0)
    expect(tick(nearEnd, T0 + 85 * SEC).phase).toBe('work')
  })

  it('adjusting while paused changes the frozen time', () => {
    let s = pause(completeSet(begin([bench]), T0), T0 + 30 * SEC) // 60 s left
    s = adjustCountdown(s, 15 * SEC, T0 + 99 * SEC)
    expect(remainingMs(s, T0 + 99 * SEC)).toBe(75 * SEC)
  })
})

describe('flow', () => {
  it('goes warm-up -> work -> rest -> next set -> next exercise -> summary', () => {
    let s = startSession([bench, curl], T0, 'a')
    expect(s.phase).toBe('warmup')
    s = tick(s, T0 + 300 * SEC)
    expect(s).toMatchObject({ phase: 'work', itemIndex: 0, setIndex: 0 })
    let t = T0 + 300 * SEC
    const seen: string[] = []
    while (s.phase !== 'summary') {
      if (s.phase === 'work') { seen.push(`${s.itemIndex}.${s.setIndex}`); t += 40 * SEC; s = completeSet(s, t) }
      else { t += 200 * SEC; s = tick(s, t) }
    }
    expect(seen).toEqual(['0.0', '0.1', '0.2', '1.0', '1.1'])
    expect(s.log).toHaveLength(5)
    expect(s.endedEarly).toBe(false)
  })

  it('no rest after the very last set', () => {
    let s = begin([curl])
    s = tick(completeSet(s, T0 + 30 * SEC), T0 + 200 * SEC)
    s = completeSet(s, T0 + 240 * SEC)
    expect(s.phase).toBe('summary')
  })

  it('uses the prescription rest time', () => {
    const s = completeSet(begin([curl]), T0)
    expect(s.timer?.totalMs).toBe(60 * SEC)
  })

  it('skipping the warm-up goes straight to the first set', () => {
    expect(begin([bench])).toMatchObject({ phase: 'work', itemIndex: 0, setIndex: 0 })
  })

  it('skip exercise keeps sets already done and moves on; skipping the last one ends the workout', () => {
    let s = begin([bench, curl])
    s = tick(completeSet(s, T0 + 30 * SEC), T0 + 200 * SEC) // bench set 1 done, now set 2
    s = skipExercise(s, T0 + 210 * SEC)
    expect(s).toMatchObject({ phase: 'work', itemIndex: 1, setIndex: 0, skipped: [0] })
    expect(s.log).toHaveLength(1)
    s = skipExercise(s, T0 + 220 * SEC)
    expect(s.phase).toBe('summary')
    expect(s.log).toHaveLength(1)
    expect(summarize(s, T0 + 220 * SEC).exercises.map((e) => e.skipped)).toEqual([true, true])
  })

  it('ignores Set done outside a work phase and while paused (no double tap)', () => {
    const rest = completeSet(begin([bench]), T0)
    expect(completeSet(rest, T0 + SEC)).toBe(rest)
    const paused = pause(begin([bench]), T0)
    expect(completeSet(paused, T0)).toBe(paused)
  })

  it('upNext points at the following set or exercise', () => {
    let s = begin([bench, curl])
    expect(upNext(s)).toEqual({ itemIndex: 0, setIndex: 1 })
    s = { ...s, setIndex: 2 }
    expect(upNext(s)).toEqual({ itemIndex: 1, setIndex: 0 })
    expect(upNext({ ...s, itemIndex: 1, setIndex: 1 })).toBeNull()
  })
})

describe('single-arm / single-leg flow', () => {
  it('left side -> 10 s switch -> right side -> rest, counted as one set', () => {
    let s = begin([lunge])
    expect(s).toMatchObject({ phase: 'work', side: 0 })
    s = completeSet(s, T0 + 30 * SEC) // left done
    expect(s.phase).toBe('switch')
    expect(s.timer?.totalMs).toBe(10 * SEC)
    expect(s.log).toHaveLength(0) // half a set does not count
    expect(isExpired(s, T0 + 39 * SEC)).toBe(false)
    s = tick(s, T0 + 40 * SEC)
    expect(s).toMatchObject({ phase: 'work', side: 1, setIndex: 0 })
    s = completeSet(s, T0 + 70 * SEC) // right done
    expect(s.phase).toBe('rest')
    expect(s.timer?.totalMs).toBe(75 * SEC)
    expect(s.log).toHaveLength(1)
    s = tick(s, T0 + 70 * SEC + 75 * SEC)
    expect(s).toMatchObject({ phase: 'work', setIndex: 1, side: 0 }) // next set starts on the left again
  })

  it('the switch countdown survives a reload and can be skipped', () => {
    let s = completeSet(begin([lunge]), T0)
    s = reload(s)
    expect(remainingMs(s, T0 + 4 * SEC)).toBe(6 * SEC)
    expect(skipCountdown(s, T0 + 4 * SEC)).toMatchObject({ phase: 'work', side: 1 })
  })

  it('ending after only the left side counts nothing', () => {
    const s = endWorkout(tick(completeSet(begin([lunge]), T0), T0 + 5 * SEC), T0 + 6 * SEC)
    expect(s.phase).toBe('summary')
    expect(completedSetsOf(s)).toEqual([])
  })

  it('back from the right side returns to the left side of the same set', () => {
    const onRight = tick(completeSet(begin([lunge]), T0), T0 + 10 * SEC)
    expect(goBack(onRight)).toMatchObject({ phase: 'work', side: 0, setIndex: 0 })
  })

  it('reps of a single-leg exercise count both sides in the total', () => {
    let s = begin([lunge])
    s = tick(completeSet(s, T0), T0 + 10 * SEC)
    s = completeSet(s, T0 + 40 * SEC)
    s = recordSet(s, 0, 0, { reps: 12 })
    const sum = summarize(endWorkout(s, T0 + 50 * SEC), T0 + 50 * SEC)
    expect(sum.totalReps).toBe(24)
  })
})

describe('set counting (no duplicates)', () => {
  function threeSets(): PlayerSession {
    let s = begin([bench])
    let t = T0
    for (let i = 0; i < 2; i++) { t += 30 * SEC; s = completeSet(s, t); t += 100 * SEC; s = tick(s, t) }
    return completeSet(s, t + 30 * SEC) // third and last set
  }

  it('stores one entry per finished set with stable ids', () => {
    const s = threeSets()
    const sets = completedSetsOf(s)
    expect(sets).toHaveLength(3)
    expect(new Set(sets.map((x) => x.id)).size).toBe(3)
    expect(sets.map((x) => x.setNumber)).toEqual([1, 2, 3])
  })

  it('merging the same session any number of times, or after a reload, never adds sets twice', () => {
    const s = threeSets()
    let stored: CompletedSet[] = []
    stored = mergeCompletedSets(stored, s)
    stored = mergeCompletedSets(stored, s)
    stored = mergeCompletedSets(JSON.parse(JSON.stringify(stored)), reload(s)) // reload: both come back from JSON
    expect(stored).toHaveLength(3)
    expect(weeklySetsByMuscle(stored, T0 + 600 * SEC)).toEqual({ chest: 3 })
  })

  it('keeps other sessions and replaces only this one', () => {
    const old: CompletedSet = { id: 'old:0:0', sessionId: 'old', exerciseId: 'x', primaryMuscles: ['chest'], completedAt: T0 - 86_400_000 }
    const stored = mergeCompletedSets([old], threeSets())
    expect(stored).toHaveLength(4)
    expect(stored[0].sessionId).toBe('old')
  })

  it('ending early keeps the sets already done and nothing else', () => {
    let s = tick(completeSet(begin([bench]), T0 + 30 * SEC), T0 + 200 * SEC)
    s = endWorkout(s, T0 + 210 * SEC)
    expect(s).toMatchObject({ phase: 'summary', endedEarly: true })
    expect(mergeCompletedSets([], s)).toHaveLength(1)
  })

  it('going back un-counts the set until it is marked done again, and redoing does not double count', () => {
    let s = tick(completeSet(begin([bench]), T0 + 30 * SEC), T0 + 200 * SEC) // set 1 done, on set 2
    let stored = mergeCompletedSets([], s)
    expect(stored).toHaveLength(1)
    s = goBack(s) // back to set 1
    expect(s).toMatchObject({ phase: 'work', setIndex: 0 })
    stored = mergeCompletedSets(stored, s)
    expect(stored).toHaveLength(0)
    s = completeSet(s, T0 + 260 * SEC)
    stored = mergeCompletedSets(stored, s)
    expect(stored).toHaveLength(1)
    expect(stored[0].id).toBe('sess-1:0:0')
  })

  it('redo from the rest screen drops the just-finished set', () => {
    const rest = completeSet(begin([bench]), T0)
    expect(rest.log).toHaveLength(1)
    const redo = goBack(rest)
    expect(redo).toMatchObject({ phase: 'work', setIndex: 0 })
    expect(redo.log).toHaveLength(0)
  })

  it('back from the first set of an exercise returns to the last set of the previous one (and un-skips it)', () => {
    let s = skipExercise(begin([bench, curl]), T0 + 10 * SEC)
    expect(s.skipped).toEqual([0])
    s = goBack(s)
    expect(s).toMatchObject({ itemIndex: 0, setIndex: 2, skipped: [] })
    expect(goBack(begin([bench]))).toMatchObject({ itemIndex: 0, setIndex: 0 }) // nothing before the first set
  })

  it('a set with several primary muscles counts for each of them', () => {
    const s = completeSet(begin([chin]), T0)
    expect(weeklySetsByMuscle(mergeCompletedSets([], s), T0 + SEC)).toEqual({ biceps: 1, lats: 1 })
  })

  it('weekly panel counts only completed sets from the player', () => {
    const s = tick(completeSet(begin([bench]), T0 + 30 * SEC), T0 + 200 * SEC)
    const w = weeklySummary(mergeCompletedSets([], s), ['chest'], T0 + 300 * SEC)
    expect(w.muscles[0].sets).toBe(1)
    expect(w.days).toBe(1)
  })

  it('caps the stored history', () => {
    const many: CompletedSet[] = Array.from({ length: 30 }, (_, i) => ({ id: `o:${i}`, sessionId: 'o', exerciseId: 'x', primaryMuscles: ['chest'], completedAt: i }))
    expect(mergeCompletedSets(many, threeSets(), 10)).toHaveLength(10)
  })
})

describe('logging reps and weight', () => {
  it('records on a finished set only, and ignores invalid numbers', () => {
    let s = completeSet(begin([bench]), T0)
    expect(recordSet(s, 0, 2, { reps: 9 })).toBe(s) // set 3 is not done: nothing to record
    s = recordSet(s, 0, 0, { reps: 10, weightKg: 20 })
    expect(s.log[0]).toMatchObject({ reps: 10, weightKg: 20 })
    s = recordSet(s, 0, 0, { reps: Number.NaN, weightKg: -5 })
    expect(s.log[0].reps).toBeUndefined()
    expect(s.log).toHaveLength(1)
  })

  it('finds the last session and prefills from it, else from the target', () => {
    const history: CompletedSet[] = [
      { sessionId: 'a', exerciseId: 'bench', primaryMuscles: ['chest'], completedAt: 10, setNumber: 1, reps: 8, weightKg: 17.5 },
      { sessionId: 'b', exerciseId: 'bench', primaryMuscles: ['chest'], completedAt: 20, setNumber: 1, reps: 10, weightKg: 20 },
      { sessionId: 'b', exerciseId: 'bench', primaryMuscles: ['chest'], completedAt: 21, setNumber: 2, reps: 9, weightKg: 20 },
      { sessionId: 'cur', exerciseId: 'bench', primaryMuscles: ['chest'], completedAt: 30, setNumber: 1, reps: 12, weightKg: 22.5 },
    ]
    const last = lastPerformance(history, 'bench', 'cur')
    expect(last?.sets.map((x) => x.reps)).toEqual([10, 9])
    expect(prefillFor(bench, 0, last)).toEqual({ reps: 10, weightKg: 20 })
    expect(prefillFor(bench, 2, last)).toEqual({ reps: 8, weightKg: 20 }) // no set 3 last time: target minimum, last weight
    expect(prefillFor(bench, 0, null)).toEqual({ reps: 8, weightKg: undefined })
    expect(prefillFor(lunge, 0, null)).toEqual({ reps: 8 }) // not loadable: no weight field
    expect(lastPerformance(history, 'nope')).toBeNull()
  })
})

describe('progression', () => {
  const base = { plannedSets: 3, repsMax: 12, loadable: true }
  it('suggests more load only when every set hit the top of the range', () => {
    expect(suggestProgression({ ...base, completedReps: [12, 12, 12] })?.kind).toBe('increase-load')
    expect(suggestProgression({ ...base, completedReps: [12, 12, 11] })).toBeNull()
    expect(suggestProgression({ ...base, completedReps: [12, 12] })).toBeNull()
  })
  it('never assumes reps that were not logged', () => {
    expect(suggestProgression({ ...base, completedReps: [12, undefined, 12] })).toBeNull()
  })
  it('suggests a harder variation when load cannot be added', () => {
    expect(suggestProgression({ ...base, loadable: false, completedReps: [12, 13, 12] })?.kind).toBe('harder-variation')
  })
  it('uses the logged weight for a concrete next weight', () => {
    const p = suggestProgression({ ...base, completedReps: [12, 12, 12], lastWeightKg: 20, incrementKg: 2.5 })
    expect(p).toMatchObject({ kind: 'increase-load', nextWeightKg: 22.5 })
  })

  it('summary shows suggestions only for exercises whose every set was logged at the top', () => {
    let s = begin([bench, curl])
    let t = T0
    const finish = (reps: number) => { t += 30 * SEC; s = completeSet(s, t); s = recordSet(s, s.itemIndex, s.setIndex, { reps, weightKg: 20 }); t += 200 * SEC; s = tick(s, t) }
    finish(12); finish(12); finish(12) // bench: 3 x 12 at the top of 8-12
    finish(15); finish(8) // curl: 2 sets, not all at top (top is 12)
    s = s.phase === 'summary' ? s : endWorkout(s, t)
    const sum = summarize(s, t)
    expect(sum.progressions.map((p) => p.name)).toEqual(['Bench'])
    expect(sum.progressions[0].progression).toMatchObject({ kind: 'increase-load', nextWeightKg: 22.5 })
  })

  it('an exercise with a missing set gets no suggestion even if the logged sets were at the top', () => {
    let s = begin([bench])
    s = recordSet(completeSet(s, T0), 0, 0, { reps: 12 })
    expect(summarize(endWorkout(s, T0 + SEC), T0 + SEC).progressions).toEqual([])
  })
})

describe('summary figures', () => {
  it('reports duration, sets per muscle, total reps and planned sets', () => {
    let s = begin([bench, chin], T0)
    s = recordSet(completeSet(s, T0 + 60 * SEC), 0, 0, { reps: 10 })
    s = tick(s, T0 + 400 * SEC)
    s = recordSet(completeSet(s, T0 + 460 * SEC), 0, 1, { reps: 9 })
    s = endWorkout(s, T0 + 500 * SEC)
    const sum = summarize(s, T0 + 9999 * SEC) // duration is fixed at the end time
    expect(sum).toMatchObject({ durationMs: 500 * SEC, setsDone: 2, setsPlanned: 4, totalReps: 19, setsWithReps: 2, endedEarly: true })
    expect(sum.setsByMuscle).toEqual({ chest: 2 })
    expect(plannedSets(s)).toBe(4)
  })
  it('exposes the current exercise', () => {
    expect(currentItem(begin([bench, curl]))?.exerciseId).toBe('bench')
  })
})

describe('stored session validation', () => {
  it('accepts a real session and rejects junk', () => {
    expect(isSession(reload(startSession([bench], T0, 'a')))).toBe(true)
    for (const bad of [null, 3, {}, { v: 2 }, { ...startSession([bench], T0, 'a'), items: [] }, { ...startSession([bench], T0, 'a'), phase: 'dancing' }, { ...startSession([bench], T0, 'a'), itemIndex: 5 }]) {
      expect(isSession(bad)).toBe(false)
    }
  })
  it('uses 10 s as the side switch and 15 s as the adjust step', () => {
    expect(TRAINING_RULES.sideSwitchSec).toBe(10)
    expect(TRAINING_RULES.player.adjustSec).toBe(15)
    expect(TRAINING_RULES.player.warnSec).toBe(3)
  })
})

describe('counted sets (tempo-paced, 4 s per rep)', () => {
  it('waits out the 3 s get-ready, then counts one rep per 4 s, capped at the top of the range', () => {
    let s = startRun(begin([bench]), T0)
    expect(s.run?.startAt).toBe(T0 + 3 * SEC)
    expect(runReps(s, T0 + 2 * SEC)).toBe(0)
    expect(runReps(s, T0 + 3 * SEC + 3_999)).toBe(0)
    expect(runReps(s, T0 + 3 * SEC + 4 * SEC)).toBe(1)
    expect(runReps(s, T0 + 3 * SEC + 40 * SEC)).toBe(10)
    expect(runReps(s, T0 + 3600 * SEC)).toBe(12) // top of 8-12, not 900
    s = adjustReps(s, -1, T0 + 3 * SEC + 40 * SEC)
    expect(runReps(s, T0 + 3 * SEC + 40 * SEC)).toBe(9)
    expect(runReps(s, T0 + 3 * SEC + 44 * SEC)).toBe(10) // pace continues from the corrected value
  })
  it('the count is exact after a reload', () => {
    const s = reload(startRun(begin([bench]), T0))
    expect(runReps(s, T0 + 23 * SEC)).toBe(5)
  })
  it('pause freezes the count and resume carries on', () => {
    let s = startRun(begin([bench]), T0)
    s = pause(s, T0 + 3 * SEC + 8 * SEC) // 2 reps
    expect(runReps(reload(s), T0 + 9999 * SEC)).toBe(2)
    s = resume(reload(s), T0 + 500 * SEC)
    expect(runReps(s, T0 + 500 * SEC + 4 * SEC)).toBe(3)
  })
  it('finishing logs the counted reps; zero counted reps logs nothing', () => {
    const counted = completeSet(startRun(begin([bench]), T0), T0 + 3 * SEC + 24 * SEC)
    expect(counted.log[0].reps).toBe(6)
    const none = completeSet(startRun(begin([bench]), T0), T0 + 2 * SEC)
    expect(none.log[0].reps).toBeUndefined()
    expect(completeSet(begin([bench]), T0).log[0].reps).toBeUndefined() // "mark done without counting"
  })
  it('manual mode counts only taps', () => {
    let s = startRun(begin([bench]), T0, false)
    expect(runReps(s, T0 + 600 * SEC)).toBe(0)
    s = adjustReps(adjustReps(s, 1, T0 + 10 * SEC), 1, T0 + 11 * SEC)
    expect(runReps(s, T0 + 600 * SEC)).toBe(2)
    expect(adjustReps(begin([bench]), 1, T0)).toEqual(begin([bench])) // no run: nothing to adjust
  })
  it('cannot start twice or while paused; counted reps feed the progression', () => {
    const s = startRun(begin([bench]), T0)
    expect(startRun(s, T0 + SEC)).toBe(s)
    expect(startRun(pause(begin([bench]), T0), T0)).toMatchObject({ run: null })
  })
  it('a single-leg set counts each side separately and keeps the right-side count', () => {
    let s = startRun(begin([lunge]), T0)
    s = completeSet(s, T0 + 3 * SEC + 12 * SEC) // left: 3 reps
    expect(s.phase).toBe('switch'); expect(s.run).toBeNull()
    s = tick(s, T0 + 100 * SEC)
    s = startRun(s, T0 + 100 * SEC)
    s = completeSet(s, T0 + 103 * SEC + 20 * SEC) // right: 5 reps
    expect(s.log[0].reps).toBe(5)
  })
})

describe('timed sets', () => {
  const plank = playerItemFrom(item(ex({ id: 'plank', name: 'Front Plank', primaryMuscles: ['abdominals'] }), rx({ sets: 2, restSec: 60 })), false)
  it('start in timed mode when the name says hold / plank, 30 s by default', () => {
    expect(plank.mode).toBe('timed'); expect(plank.timedSec).toBe(30)
    expect(bench.mode).toBe('reps')
  })
  it('can be switched and resized before starting only', () => {
    let s = setMode(begin([bench]), 'timed')
    s = adjustTimedSec(s, 15)
    expect(s.items[0]).toMatchObject({ mode: 'timed', timedSec: 45 })
    expect(adjustTimedSec(adjustTimedSec(s, -1000), 0).items[0].timedSec).toBe(5)
    const running = startRun(s, T0)
    expect(setMode(running, 'reps')).toBe(running)
  })
  it('finishes itself at the end time and logs the seconds held', () => {
    const s = startRun(begin([plank]), T0)
    expect(timedRemainingMs(s, T0)).toBe(30 * SEC)
    expect(timedRemainingMs(s, T0 + 3 * SEC + 10 * SEC)).toBe(20 * SEC)
    expect(tick(s, T0 + 32 * SEC)).toBe(s) // 33 s is the end
    const done = tick(s, T0 + 33 * SEC)
    expect(done.phase).toBe('rest')
    expect(done.log[0]).toMatchObject({ durationSec: 30, completedAt: T0 + 33 * SEC })
  })
  it('a hold that ended while the phone was locked is counted at its real end and the rest runs from then', () => {
    const s = reload(startRun(begin([plank]), T0))
    const back = tick(s, T0 + 33 * SEC + 20 * SEC) // 20 s into the 60 s rest
    expect(back.phase).toBe('rest')
    expect(remainingMs(back, T0 + 33 * SEC + 20 * SEC)).toBe(40 * SEC)
    expect(tick(s, T0 + 33 * SEC + 70 * SEC)).toMatchObject({ phase: 'work', setIndex: 1 }) // rest over too
    expect(completedSetsOf(tick(s, T0 + 1000 * SEC))).toHaveLength(1) // counted once
  })
  it('pausing a hold stops the clock', () => {
    let s = startRun(begin([plank]), T0)
    s = pause(s, T0 + 13 * SEC) // 10 s held
    expect(tick(s, T0 + 999 * SEC)).toBe(s)
    s = resume(s, T0 + 100 * SEC)
    expect(timedRemainingMs(s, T0 + 100 * SEC)).toBe(20 * SEC)
  })
  it('summary reports seconds held and gives no rep progression for holds', () => {
    let s = tick(startRun(begin([plank]), T0), T0 + 33 * SEC)
    s = tick(s, T0 + 100 * SEC)
    s = tick(startRun(s, T0 + 100 * SEC), T0 + 140 * SEC)
    const sum = summarize(s, T0 + 141 * SEC)
    expect(sum.exercises[0]).toMatchObject({ timed: true, totalSec: 60, setsDone: 2, progression: null })
  })
})

describe('voice cues', () => {
  /** Run the clock in 250 ms ticks like the player does and collect what would be said. */
  function run(s: PlayerSession, from: number, to: number, mem = freshMemory(s), apply?: (s: PlayerSession, t: number) => PlayerSession) {
    const said: string[] = []
    let cur = s
    for (let t = from; t <= to; t += 250) {
      if (apply) cur = apply(cur, t)
      cur = tick(cur, t)
      said.push(...dueCues(cur, t, mem))
    }
    return { said, cur }
  }
  it('counts get-ready, go, and each rep exactly once', () => {
    const before = begin([bench])
    const mem = freshMemory(before, T0) // the screen was already showing, nothing running
    const s = startRun(before, T0)
    const { said } = run(s, T0, T0 + 3 * SEC + 4 * SEC * 3, mem)
    expect(said).toEqual(['Get ready.', '3', '2', '1', 'Go.', '1', '2', '3'])
  })
  it('says the top-of-range message on the last rep and stays quiet after it', () => {
    const s = startRun(begin([bench]), T0)
    const { said } = run(s, T0, T0 + 3 * SEC + 4 * SEC * 14)
    expect(said.filter((x) => x.includes('Top of the range'))).toHaveLength(1)
    expect(said.at(-1)).toMatch(/12\. Top of the range/)
  })
  it('is silent after a reload until something new happens', () => {
    const s = reload(startRun(begin([bench]), T0))
    const mem = freshMemory(s, T0 + 20 * SEC) // page reloaded 17 s into the set (4 reps done)
    expect(run(s, T0 + 20 * SEC, T0 + 22 * SEC, mem).said).toEqual([]) // nothing replayed
    expect(run(s, T0 + 22 * SEC, T0 + 24 * SEC, mem).said).toEqual(['5']) // new rep is said once
  })
  it('speaks an intro when the step changes and counts rest down 3-2-1', () => {
    const s = completeSet(begin([bench]), T0)
    const mem = freshMemory(begin([bench]), T0) // memory from the previous step
    const first = dueCues(s, T0, mem)
    expect(first).toEqual(['Rest 90 seconds. Next: Bench, set 2.'])
    const { said } = run(s, T0 + 80 * SEC, T0 + 91 * SEC, mem)
    expect(said).toEqual(['10 seconds.', '3', '2', '1', 'Bench. Set 2 of 3. 8 to 12 reps. Press start when you are ready.'])
  })
  it('says which side, and the timed length for holds', () => {
    expect(introText(begin([lunge]))).toMatch(/Left side/)
    expect(introText(begin([playerItemFrom(item(ex({ id: 'p', name: 'Plank' }), rx()), false)]))).toMatch(/30 seconds/)
  })
  it('never repeats a number if the clock reads slightly earlier than before', () => {
    const s = startRun(begin([bench]), T0)
    const mem = freshMemory(begin([bench]), T0)
    const said = [
      ...dueCues(s, T0 + 100, mem), ...dueCues(s, T0 + 1100, mem), ...dueCues(s, T0 + 2100, mem),
      ...dueCues(s, T0 + 1500, mem), // stale clock value
      ...dueCues(s, T0 + 2200, mem),
    ]
    expect(said).toEqual(['Get ready.', '3', '2', '1'])
  })
  it('says nothing while paused', () => {
    const s = pause(startRun(begin([bench]), T0), T0 + 10 * SEC)
    expect(dueCues(s, T0 + 20 * SEC, freshMemory(s))).toEqual([])
  })
})
