/**
 * Workout player state machine.
 *
 * Everything here is pure and JSON-serialisable. Countdowns are stored as an
 * absolute end timestamp (`endsAt`), never as a decrementing counter, so the
 * remaining time is always `endsAt - now` no matter how long the tab was in
 * the background or whether the page was reloaded. While paused the remaining
 * time is frozen in `remainingMs` instead.
 *
 * Phases:  warmup -> work -> (switch -> work)? -> rest -> work ... -> summary
 *   - `switch` only exists for single-arm / single-leg exercises
 *     (left side, switch countdown, right side).
 *   - Countdown phases (warmup, switch, rest) can only advance once; work
 *     phases are untimed, so catching up after a long absence needs one hop.
 */
import { TRAINING_RULES, type TrainingRules } from '../config/trainingRules.ts'
import { suggestProgression, type Progression } from './progression.ts'
import type { CompletedSet, Exercise, MuscleId, Prescription, WorkoutItem } from './types.ts'

export type PlayerPhase = 'warmup' | 'work' | 'switch' | 'rest' | 'summary'

/** What the player needs from an exercise, copied at start so a reload never depends on the catalog. */
export interface PlayerItem {
  exerciseId: string
  name: string
  muscle: MuscleId
  primaryMuscles: MuscleId[]
  unilateral: boolean
  /** Weight can be logged and progression means "add load". */
  loadable: boolean
  images: string[]
  source: Exercise['source']
  instructions: string[]
  safetyNote?: string
  prescription: Prescription
  /** Reps: count along with the voice. Timed: a countdown for holds. */
  mode?: SetMode
  /** Length of a timed set. */
  timedSec?: number
}

export type SetMode = 'reps' | 'timed'

export interface SetLog {
  itemIndex: number
  setIndex: number
  completedAt: number
  /** Reps per side. */
  reps?: number
  weightKg?: number
  /** Seconds held (timed sets). */
  durationSec?: number
}

/**
 * A counted / timed set in progress. `startAt` may be in the future (the
 * get-ready countdown). While paused the elapsed time is frozen in `frozenMs`.
 */
export interface RunState {
  startAt: number
  frozenMs: number | null
  /** Manual correction added to the paced count. */
  adjust: number
  /** Count reps by tempo (true) or only by taps (false). */
  auto: boolean
}

export interface Countdown {
  /** Absolute end time while running; null while paused. */
  endsAt: number | null
  /** Frozen remaining time while paused; null while running. */
  remainingMs: number | null
  /** Length used for the progress ring (grows with +15 s). */
  totalMs: number
}

export interface PlayerSession {
  v: 1
  id: string
  startedAt: number
  items: PlayerItem[]
  phase: PlayerPhase
  itemIndex: number
  setIndex: number
  /** 0 = left, 1 = right (single-arm / single-leg exercises only). */
  side: 0 | 1
  timer: Countdown | null
  paused: boolean
  pausedAt: number | null
  pausedTotalMs: number
  /** Set in progress (counting or timing); absent in sessions saved before this existed. */
  run?: RunState | null
  log: SetLog[]
  skipped: number[]
  endedAt: number | null
  endedEarly: boolean
}

export const SIDE_LABEL = ['Left', 'Right'] as const

export function playerItemFrom(item: WorkoutItem, loadable: boolean, rules: TrainingRules = TRAINING_RULES): PlayerItem {
  const e = item.exercise
  return {
    exerciseId: e.id,
    name: e.name,
    muscle: item.muscle,
    primaryMuscles: [...e.primaryMuscles],
    unilateral: e.unilateral,
    loadable,
    images: [...e.images],
    source: e.source,
    instructions: [...e.instructions],
    ...(e.safetyNote ? { safetyNote: e.safetyNote } : {}),
    prescription: { ...item.prescription },
    mode: rules.player.timedNamePattern.test(e.name) ? 'timed' : 'reps',
    timedSec: rules.player.timedSetSec,
  }
}

const countdown = (ms: number, now: number): Countdown => ({ endsAt: now + ms, remainingMs: null, totalMs: ms })

export function startSession(
  items: PlayerItem[],
  now: number,
  id: string,
  rules: TrainingRules = TRAINING_RULES,
): PlayerSession {
  return {
    v: 1,
    id,
    startedAt: now,
    items,
    phase: 'warmup',
    itemIndex: 0,
    setIndex: 0,
    side: 0,
    timer: countdown(rules.warmupSec * 1000, now),
    paused: false,
    pausedAt: null,
    pausedTotalMs: 0,
    log: [],
    run: null,
    skipped: [],
    endedAt: null,
    endedEarly: false,
  }
}

// ---------------------------------------------------------------- queries

export function remainingMs(s: PlayerSession, now: number): number {
  const t = s.timer
  if (!t) return 0
  if (t.endsAt === null) return t.remainingMs ?? 0
  return Math.max(0, t.endsAt - now)
}

/** Active workout time: wall clock minus paused time. Correct across reloads. */
export function elapsedMs(s: PlayerSession, now: number): number {
  const end = s.endedAt ?? (s.paused && s.pausedAt !== null ? s.pausedAt : now)
  return Math.max(0, end - s.startedAt - s.pausedTotalMs)
}

export function currentItem(s: PlayerSession): PlayerItem | undefined {
  return s.items[s.itemIndex]
}

export const isActive = (s: PlayerSession): boolean => s.phase !== 'summary'

export const modeOf = (it: PlayerItem): SetMode => it.mode ?? 'reps'
export const timedSecOf = (it: PlayerItem, rules: TrainingRules = TRAINING_RULES): number => it.timedSec ?? rules.player.timedSetSec

/** Milliseconds per rep at the prescribed tempo. */
export const repMs = (it: PlayerItem): number => (it.prescription.liftSec + it.prescription.lowerSec + it.prescription.pauseBottomSec) * 1000

/** Time since the set started; negative during the get-ready countdown. */
export function runElapsedMs(s: PlayerSession, now: number): number {
  const r = s.run
  if (!r) return 0
  return r.frozenMs ?? now - r.startAt
}

/** Reps counted so far: paced by tempo (capped at the top of the range) plus manual corrections. */
export function runReps(s: PlayerSession, now: number): number {
  const r = s.run
  const it = s.items[s.itemIndex]
  if (!r || !it) return 0
  const paced = r.auto ? Math.min(it.prescription.repsMax, Math.max(0, Math.floor(runElapsedMs(s, now) / repMs(it)))) : 0
  return Math.min(99, Math.max(0, paced + r.adjust))
}

/** Remaining time of a timed set (full length before it starts). */
export function timedRemainingMs(s: PlayerSession, now: number): number {
  const it = s.items[s.itemIndex]
  if (!it) return 0
  return Math.max(0, timedSecOf(it) * 1000 - Math.max(0, runElapsedMs(s, now)))
}

export function findLog(s: PlayerSession, itemIndex: number, setIndex: number): SetLog | undefined {
  return s.log.find((l) => l.itemIndex === itemIndex && l.setIndex === setIndex)
}

/** Position after the given set, or null when it was the last one. */
function nextPosition(s: PlayerSession, itemIndex: number, setIndex: number): { itemIndex: number; setIndex: number } | null {
  const it = s.items[itemIndex]
  if (setIndex + 1 < it.prescription.sets) return { itemIndex, setIndex: setIndex + 1 }
  if (itemIndex + 1 < s.items.length) return { itemIndex: itemIndex + 1, setIndex: 0 }
  return null
}

/** Position the player moves to after the current rest. Null at the end of the workout. */
export function upNext(s: PlayerSession): { itemIndex: number; setIndex: number } | null {
  if (s.phase === 'warmup') return { itemIndex: 0, setIndex: 0 }
  return nextPosition(s, s.itemIndex, s.setIndex)
}

export function plannedSets(s: PlayerSession): number {
  return s.items.reduce((n, i) => n + i.prescription.sets, 0)
}

// ------------------------------------------------------------ transitions

function toWork(s: PlayerSession, itemIndex: number, setIndex: number, side: 0 | 1 = 0): PlayerSession {
  return { ...s, phase: 'work', itemIndex, setIndex, side, timer: null, run: null }
}

function toSummary(s: PlayerSession, now: number, early: boolean): PlayerSession {
  const pausedTotalMs = s.paused && s.pausedAt !== null ? s.pausedTotalMs + (now - s.pausedAt) : s.pausedTotalMs
  return {
    ...s,
    phase: 'summary',
    timer: null,
    run: null,
    paused: false,
    pausedAt: null,
    pausedTotalMs,
    endedAt: s.paused && s.pausedAt !== null ? s.pausedAt : now,
    endedEarly: early,
  }
}

/** Countdown reached zero (or was skipped): move to whatever follows it. */
function finishCountdown(s: PlayerSession, now: number): PlayerSession {
  switch (s.phase) {
    case 'warmup':
      return toWork(s, 0, 0)
    case 'switch':
      return toWork(s, s.itemIndex, s.setIndex, 1)
    case 'rest': {
      const next = nextPosition(s, s.itemIndex, s.setIndex)
      return next ? toWork(s, next.itemIndex, next.setIndex) : toSummary(s, now, false)
    }
    default:
      return s
  }
}

/**
 * Advance countdowns that have run out. Returns the same object when nothing
 * changed. Call it on every timer tick and whenever the page becomes visible
 * or is restored from storage.
 */
export function tick(s: PlayerSession, now: number): PlayerSession {
  let cur = s
  // A timed set that ended while the page was away is followed by a rest that may also be over:
  // a few hops are enough because work phases themselves have no countdown.
  for (let i = 0; i < 4; i++) {
    const next = step(cur, now)
    if (next === cur) break
    cur = next
  }
  return cur
}

function step(s: PlayerSession, now: number): PlayerSession {
  if (s.paused) return s
  if (s.phase === 'work' && s.run) {
    const it = s.items[s.itemIndex]
    if (it && modeOf(it) === 'timed') {
      const endAt = s.run.startAt + timedSecOf(it) * 1000
      if (now >= endAt) return completeSet(s, endAt) // the set ended at its end time, not when we noticed
    }
    return s
  }
  if (!s.timer || s.timer.endsAt === null || s.timer.endsAt > now) return s
  return finishCountdown(s, now)
}

/** True when `tick` would change the session (the countdown has run out). */
export function isExpired(s: PlayerSession, now: number): boolean {
  return tick(s, now) !== s
}

export function skipCountdown(s: PlayerSession, now: number): PlayerSession {
  if (s.paused || !s.timer) return s
  return finishCountdown(s, now)
}

export function adjustCountdown(s: PlayerSession, deltaMs: number, now: number): PlayerSession {
  const t = s.timer
  if (!t) return s
  const remaining = remainingMs(s, now)
  const nextRemaining = Math.max(0, remaining + deltaMs)
  const totalMs = Math.max(t.totalMs, nextRemaining)
  const timer: Countdown = s.paused
    ? { endsAt: null, remainingMs: nextRemaining, totalMs }
    : { endsAt: now + nextRemaining, remainingMs: null, totalMs }
  return { ...s, timer }
}

export function pause(s: PlayerSession, now: number): PlayerSession {
  if (s.paused || s.phase === 'summary') return s
  const timer = s.timer ? { ...s.timer, endsAt: null, remainingMs: remainingMs(s, now) } : null
  const run = s.run ? { ...s.run, frozenMs: runElapsedMs(s, now) } : (s.run ?? null)
  return { ...s, paused: true, pausedAt: now, timer, run }
}

export function resume(s: PlayerSession, now: number): PlayerSession {
  if (!s.paused) return s
  const pausedFor = s.pausedAt !== null ? Math.max(0, now - s.pausedAt) : 0
  const timer = s.timer ? { ...s.timer, endsAt: now + (s.timer.remainingMs ?? 0), remainingMs: null } : null
  const run = s.run && s.run.frozenMs !== null ? { ...s.run, startAt: now - s.run.frozenMs, frozenMs: null } : (s.run ?? null)
  return { ...s, paused: false, pausedAt: null, pausedTotalMs: s.pausedTotalMs + pausedFor, timer, run }
}

/**
 * "Set done" / "Left side done" / "Right side done".
 * Single-arm / single-leg: left side -> switch countdown -> right side -> set counted.
 * A set is logged (and so counted) only when it is fully finished, and logging
 * the same set again replaces the entry instead of adding a second one.
 */
export function completeSet(s: PlayerSession, now: number, rules: TrainingRules = TRAINING_RULES): PlayerSession {
  if (s.phase !== 'work' || s.paused) return s
  const it = s.items[s.itemIndex]
  if (!it) return s

  const timed = modeOf(it) === 'timed'
  const elapsed = s.run ? runElapsedMs(s, now) : 0
  // Counted reps / held seconds come from the player's own counter, never guessed.
  const countedReps = !timed && s.run ? runReps(s, now) : 0
  const heldSec = timed && s.run && elapsed > 0 ? Math.round(Math.min(elapsed, timedSecOf(it) * 1000) / 1000) : 0

  if (it.unilateral && s.side === 0) {
    return { ...s, phase: 'switch', run: null, timer: countdown(rules.sideSwitchSec * 1000, now) }
  }

  const previous = findLog(s, s.itemIndex, s.setIndex)
  const reps = countedReps > 0 ? countedReps : previous?.reps
  const entry: SetLog = {
    itemIndex: s.itemIndex,
    setIndex: s.setIndex,
    completedAt: previous?.completedAt ?? now,
    ...(reps !== undefined ? { reps } : {}),
    ...(previous?.weightKg !== undefined ? { weightKg: previous.weightKg } : {}),
    ...(heldSec > 0 ? { durationSec: heldSec } : {}),
  }
  const log = [...s.log.filter((l) => l !== previous), entry]
  const withLog = { ...s, log, run: null }
  if (!nextPosition(s, s.itemIndex, s.setIndex)) return toSummary(withLog, now, false)
  return { ...withLog, phase: 'rest', side: 0, timer: countdown(it.prescription.restSec * 1000, now) }
}

// ---- counted / timed set controls

/** Start counting or timing the current set, after a short get-ready countdown. */
export function startRun(s: PlayerSession, now: number, auto = true, rules: TrainingRules = TRAINING_RULES): PlayerSession {
  if (s.phase !== 'work' || s.paused || s.run) return s
  return { ...s, run: { startAt: now + rules.player.readySec * 1000, frozenMs: null, adjust: 0, auto } }
}

/** Correct the rep count by hand (+1 / -1). The paced count carries on from the corrected value. */
export function adjustReps(s: PlayerSession, delta: number, now: number): PlayerSession {
  if (!s.run || s.paused) return s
  const current = runReps(s, now)
  const target = Math.min(99, Math.max(0, current + delta))
  if (target === current) return s
  return { ...s, run: { ...s.run, adjust: s.run.adjust + (target - current) } }
}

/** Switch the current exercise between counting reps and a timed hold (before the set starts). */
export function setMode(s: PlayerSession, mode: SetMode): PlayerSession {
  if (s.phase !== 'work' || s.run) return s
  return { ...s, items: s.items.map((it, i) => (i === s.itemIndex ? { ...it, mode } : it)) }
}

export function adjustTimedSec(s: PlayerSession, deltaSec: number): PlayerSession {
  if (s.phase !== 'work' || s.run) return s
  return {
    ...s,
    items: s.items.map((it, i) => (i === s.itemIndex ? { ...it, timedSec: Math.min(600, Math.max(5, timedSecOf(it) + deltaSec)) } : it)),
  }
}

/** Record reps / weight for a set that is already counted. Unknown sets are ignored. */
export function recordSet(
  s: PlayerSession,
  itemIndex: number,
  setIndex: number,
  values: { reps?: number; weightKg?: number },
): PlayerSession {
  const prev = findLog(s, itemIndex, setIndex)
  if (!prev) return s
  const clean = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n >= 0 ? n : undefined)
  const { reps: _r, weightKg: _w, ...base } = prev
  const reps = clean(values.reps)
  const weightKg = clean(values.weightKg)
  const entry: SetLog = { ...base, ...(reps !== undefined ? { reps } : {}), ...(weightKg !== undefined ? { weightKg } : {}) }
  return { ...s, log: s.log.map((l) => (l === prev ? entry : l)) }
}

/** Skip the rest of the current exercise. Sets already done stay counted. */
export function skipExercise(s: PlayerSession, now: number): PlayerSession {
  if (s.phase !== 'work' || s.paused) return s
  const skipped = s.skipped.includes(s.itemIndex) ? s.skipped : [...s.skipped, s.itemIndex]
  const base = { ...s, skipped }
  return s.itemIndex + 1 < s.items.length ? toWork(base, s.itemIndex + 1, 0) : toSummary(base, now, false)
}

/**
 * Back one step.
 *  - during rest or a side switch: redo the set just finished (it stops counting until marked done again);
 *  - on the right side: back to the left side of the same set;
 *  - otherwise: the previous set (possibly of the previous exercise). The set
 *    you land on stops counting until it is marked done again.
 */
export function goBack(s: PlayerSession): PlayerSession {
  if (s.paused || s.phase === 'warmup' || s.phase === 'summary') return s
  const dropLog = (st: PlayerSession, i: number, j: number): PlayerSession => ({
    ...st,
    log: st.log.filter((l) => !(l.itemIndex === i && l.setIndex === j)),
  })

  if (s.phase === 'rest' || s.phase === 'switch') {
    return toWork(dropLog(s, s.itemIndex, s.setIndex), s.itemIndex, s.setIndex, 0)
  }
  if (s.side === 1) return { ...s, side: 0 }

  let i = s.itemIndex
  let j = s.setIndex - 1
  if (j < 0) {
    i -= 1
    if (i < 0) return s
    j = s.items[i].prescription.sets - 1
  }
  const un = s.skipped.filter((x) => x !== i)
  return toWork(dropLog({ ...s, skipped: un }, i, j), i, j, 0)
}

export function endWorkout(s: PlayerSession, now: number): PlayerSession {
  if (s.phase === 'summary') return s
  return toSummary(s, now, true)
}

// ---------------------------------------------------------------- results

/** Counted sets as stored for weekly volume. Ids are stable, so re-syncing never duplicates. */
export function completedSetsOf(s: PlayerSession): CompletedSet[] {
  return s.log.map((l) => {
    const it = s.items[l.itemIndex]
    return {
      id: `${s.id}:${l.itemIndex}:${l.setIndex}`,
      sessionId: s.id,
      exerciseId: it.exerciseId,
      primaryMuscles: [...it.primaryMuscles],
      completedAt: l.completedAt,
      setNumber: l.setIndex + 1,
      ...(l.reps !== undefined ? { reps: l.reps } : {}),
      ...(l.weightKg !== undefined ? { weightKg: l.weightKg } : {}),
      ...(l.durationSec !== undefined ? { durationSec: l.durationSec } : {}),
    }
  })
}

/**
 * Replace this session's sets in the stored list with its current log
 * (idempotent: calling it twice, or after a reload, gives the same list).
 * Keeps the newest `max` entries.
 */
export function mergeCompletedSets(
  stored: readonly CompletedSet[],
  s: PlayerSession,
  max = 2000,
): CompletedSet[] {
  const others = stored.filter((c) => c.sessionId !== s.id)
  const merged = [...others, ...completedSetsOf(s)].sort((a, b) => a.completedAt - b.completedAt)
  return merged.length > max ? merged.slice(merged.length - max) : merged
}

/** Reps / weight from the most recent earlier session that did this exercise, by set number. */
export interface LastPerformance {
  sets: { setNumber: number; reps?: number; weightKg?: number }[]
  at: number
}

export function lastPerformance(
  history: readonly CompletedSet[],
  exerciseId: string,
  excludeSessionId?: string,
): LastPerformance | null {
  const mine = history.filter((c) => c.exerciseId === exerciseId && c.sessionId !== excludeSessionId)
  if (mine.length === 0) return null
  const lastSession = mine.reduce((a, b) => (b.completedAt > a.completedAt ? b : a)).sessionId
  const sets = mine
    .filter((c) => c.sessionId === lastSession)
    .sort((a, b) => (a.setNumber ?? 0) - (b.setNumber ?? 0))
  return {
    at: Math.max(...sets.map((c) => c.completedAt)),
    sets: sets.map((c, i) => ({ setNumber: c.setNumber ?? i + 1, reps: c.reps, weightKg: c.weightKg })),
  }
}

/** Values to prefill the log form with: last session's set, else the target (bottom of the range). */
export function prefillFor(
  item: PlayerItem,
  setIndex: number,
  last: LastPerformance | null,
): { reps: number; weightKg?: number } {
  const same = last?.sets.find((x) => x.setNumber === setIndex + 1)
  const anyWeight = last?.sets.filter((x) => x.weightKg !== undefined).at(-1)?.weightKg
  return {
    reps: same?.reps ?? item.prescription.repsMin,
    ...(item.loadable ? { weightKg: same?.weightKg ?? anyWeight } : {}),
  }
}

export interface ExerciseResult {
  index: number
  item: PlayerItem
  setsDone: number
  setsPlanned: number
  skipped: boolean
  /** Total reps logged, counting both sides for single-arm / single-leg exercises. */
  totalReps: number
  setsWithReps: number
  topWeightKg?: number
  /** Timed exercise: total seconds held. */
  timed: boolean
  totalSec: number
  progression: Progression | null
}

export interface SessionSummary {
  durationMs: number
  endedEarly: boolean
  setsDone: number
  setsPlanned: number
  totalReps: number
  setsWithReps: number
  setsByMuscle: Partial<Record<MuscleId, number>>
  exercises: ExerciseResult[]
  progressions: { name: string; progression: Progression }[]
}

export function summarize(s: PlayerSession, now: number, rules: TrainingRules = TRAINING_RULES): SessionSummary {
  const exercises: ExerciseResult[] = s.items.map((item, index) => {
    const logs = s.log.filter((l) => l.itemIndex === index).sort((a, b) => a.setIndex - b.setIndex)
    const sides = item.unilateral ? 2 : 1
    const weights = logs.flatMap((l) => (l.weightKg !== undefined ? [l.weightKg] : []))
    const topWeightKg = weights.length ? Math.max(...weights) : undefined
    // Position in the array = set number; a set with no logged reps blocks the suggestion.
    const reps = Array.from({ length: item.prescription.sets }, (_, j) => logs.find((l) => l.setIndex === j)?.reps)
    const loggedReps = logs.flatMap((l) => (l.reps !== undefined ? [l.reps] : []))
    return {
      index,
      item,
      setsDone: logs.length,
      setsPlanned: item.prescription.sets,
      skipped: s.skipped.includes(index),
      totalReps: loggedReps.reduce((a, b) => a + b * sides, 0),
      setsWithReps: loggedReps.length,
      timed: modeOf(item) === 'timed',
      totalSec: logs.reduce((n, l) => n + (l.durationSec ?? 0), 0),
      ...(topWeightKg !== undefined ? { topWeightKg } : {}),
      progression:
        logs.length === item.prescription.sets && modeOf(item) !== 'timed'
          ? suggestProgression({
              plannedSets: item.prescription.sets,
              repsMax: item.prescription.repsMax,
              completedReps: reps,
              loadable: item.loadable,
              lastWeightKg: topWeightKg,
              incrementKg: rules.progression.loadIncrementKg,
            })
          : null,
    }
  })

  const setsByMuscle: Partial<Record<MuscleId, number>> = {}
  for (const l of s.log) for (const m of s.items[l.itemIndex].primaryMuscles) setsByMuscle[m] = (setsByMuscle[m] ?? 0) + 1

  return {
    durationMs: elapsedMs(s, now),
    endedEarly: s.endedEarly,
    setsDone: s.log.length,
    setsPlanned: plannedSets(s),
    totalReps: exercises.reduce((n, e) => n + e.totalReps, 0),
    setsWithReps: exercises.reduce((n, e) => n + e.setsWithReps, 0),
    setsByMuscle,
    exercises,
    progressions: exercises.flatMap((e) => (e.progression ? [{ name: e.item.name, progression: e.progression }] : [])),
  }
}

// ------------------------------------------------------------ persistence

/** Defensive check for data read back from localStorage. */
export function isSession(v: unknown): v is PlayerSession {
  const s = v as Partial<PlayerSession> | null
  return (
    !!s &&
    s.v === 1 &&
    typeof s.id === 'string' &&
    typeof s.startedAt === 'number' &&
    Array.isArray(s.items) &&
    s.items.length > 0 &&
    Array.isArray(s.log) &&
    Array.isArray(s.skipped) &&
    typeof s.itemIndex === 'number' &&
    typeof s.setIndex === 'number' &&
    ['warmup', 'work', 'switch', 'rest', 'summary'].includes(s.phase as string) &&
    s.itemIndex >= 0 &&
    s.itemIndex < s.items.length
  )
}
