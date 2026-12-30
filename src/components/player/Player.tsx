import { useEffect, useRef, useState } from 'react'
import { TRAINING_RULES } from '../../config/trainingRules.ts'
import { usePlayer } from '../../hooks/usePlayer.ts'
import { useWakeLock } from '../../hooks/useWakeLock.ts'
import {
  adjustCountdown, adjustReps, adjustTimedSec, completeSet, elapsedMs, endWorkout, findLog, goBack, lastPerformance,
  modeOf, pause, plannedSets, prefillFor, recordSet, remainingMs, resume, runElapsedMs, runReps, setMode, SIDE_LABEL,
  skipCountdown, skipExercise, startRun, timedRemainingMs, timedSecOf, upNext,
  type PlayerSession,
} from '../../domain/player.ts'
import { dueCues, freshMemory, type CueMemory } from '../../domain/cues.ts'
import { speak, stopSpeaking, unlockVoice, voiceSupported } from '../../player/voice.ts'
import { muscleLabel } from '../../domain/muscles.ts'
import { audioReady, resumeAudio, scheduleCues, unlockAudio } from '../../player/audio.ts'
import { canVibrate, vibrate } from '../../player/vibrate.ts'
import { loadPlayerPrefs, KEYS, writeJson, type PlayerPrefs } from '../../state/storage.ts'
import { ExerciseImage } from '../ui/ExerciseImage.tsx'
import { CheckIcon, ClockIcon, PauseIcon, PlayIcon, SkipIcon, UndoIcon, VibrateIcon, VoiceIcon, VolumeIcon, VolumeOffIcon } from '../ui/icons.tsx'
import { btnPrimary, btnSecondary, btnSmall, btnSmallDanger, card } from '../ui/styles.ts'
import { clock } from '../wizard/format.ts'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import { LogForm } from './LogForm.tsx'
import { SummaryView } from './SummaryView.tsx'
import { TimerRing } from './TimerRing.tsx'

const WARN = TRAINING_RULES.player.warnSec
const ADJ = TRAINING_RULES.player.adjustSec

export function Player({ initial, beginner, onBeginner, onExit }: {
  initial: PlayerSession
  beginner: boolean
  onBeginner: (b: boolean) => void
  /** Called from the summary's Done button (the session is cleared by the caller). */
  onExit: () => void
}) {
  const [prefs, setPrefs] = useState<PlayerPrefs>(loadPlayerPrefs)
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [audioNonce, setAudioNonce] = useState(0)

  const { session, now, completed, apply } = usePlayer(initial, () => {
    if (prefsRef.current.vibration) vibrate([200, 100, 200])
  })
  const s = session
  const item = s.items[s.itemIndex]
  const active = s.phase !== 'summary'
  const wake = useWakeLock(active)
  const left = remainingMs(s, now)
  const timed = s.phase === 'warmup' || s.phase === 'switch' || s.phase === 'rest'

  // After a reload the browser has no unlocked audio: the first tap anywhere unlocks it.
  useEffect(() => {
    const onGesture = () => { unlockAudio(); setAudioNonce((n) => n + 1) }
    window.addEventListener('pointerdown', onGesture, { once: true })
    const onVisible = () => { if (document.visibilityState === 'visible') { resumeAudio(); setAudioNonce((n) => n + 1) } }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.removeEventListener('pointerdown', onGesture); document.removeEventListener('visibilitychange', onVisible) }
  }, [])

  // Beeps are scheduled on the audio clock for the stored end time, so they survive throttled timers.
  const isTimedSet = s.phase === 'work' && !!s.run && modeOf(item) === 'timed'
  const timedEnd = isTimedSet && s.run ? s.run.startAt + timedSecOf(item) * 1000 : null
  const endsAt = s.timer?.endsAt ?? timedEnd
  useEffect(() => {
    if (!prefs.sound || endsAt === null || s.paused) return
    // With the voice on it counts 3-2-1 itself, so only the end tone is scheduled.
    return scheduleCues(endsAt, Date.now(), prefs.voice ? 0 : WARN)
  }, [endsAt, s.paused, prefs.sound, prefs.voice, audioNonce])

  // Voice coach: says each thing once; starts silent after a reload.
  const memory = useRef<CueMemory | null>(null)
  useEffect(() => {
    memory.current ??= freshMemory(s)
    const cues = dueCues(s, now, memory.current)
    if (prefs.voice && cues.length > 0) speak(cues.join(' '))
  }, [s, now, prefs.voice])
  useEffect(() => { if (!prefs.voice || s.phase === 'summary') stopSpeaking() }, [prefs.voice, s.phase])
  useEffect(() => () => stopSpeaking(), [])

  // Short buzz at the warning point (silently ignored where vibration does not exist).
  const warned = useRef<number | null>(null)
  useEffect(() => {
    if (endsAt === null || s.paused || !prefs.vibration) return
    if (left > 0 && left <= WARN * 1000 && warned.current !== endsAt) {
      warned.current = endsAt
      vibrate(80)
    }
  }, [left, endsAt, s.paused, prefs.vibration])

  const setPref = (p: Partial<PlayerPrefs>) => {
    const next = { ...prefs, ...p }
    setPrefs(next)
    writeJson(KEYS.playerPrefs, next)
  }

  // Every tap is a user gesture: keep audio unlocked.
  const act = (fn: Parameters<typeof apply>[0]) => () => { unlockAudio(); unlockVoice(); apply(fn) }

  const doneSets = s.log.length
  const total = plannedSets(s)
  const next = upNext(s)
  const nextItem = next ? s.items[next.itemIndex] : null
  const last = item ? lastPerformance(completed, item.exerciseId, s.id) : null

  const announce =
    s.phase === 'summary' ? 'Workout finished'
    : s.phase === 'warmup' ? 'Warm-up'
    : s.phase === 'switch' ? `Switch sides. Next: ${SIDE_LABEL[1]} side`
    : s.phase === 'rest' ? `Rest. Up next: ${nextItem?.name ?? ''}`
    : `${item.name}, set ${s.setIndex + 1} of ${item.prescription.sets}${item.unilateral ? `, ${SIDE_LABEL[s.side]} side` : ''}`

  const summary = s.phase === 'summary'
  const timedMode = !!item && modeOf(item) === 'timed'
  const elapsedSet = runElapsedMs(s, now)
  const reps = runReps(s, now)

  return (
    <div className="pb-4">
      {!summary && (
        <header className={`${card} mb-5 p-3`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold" data-testid="progress-text">
              {s.phase === 'warmup' ? 'Warm-up' : `Exercise ${s.itemIndex + 1} of ${s.items.length}`}
            </p>
            <p className="flex items-center gap-1 text-sm tabular-nums text-ink-600 dark:text-ink-200" aria-label="Workout time">
              <ClockIcon className="h-4 w-4" /> <span data-testid="elapsed">{clock(elapsedMs(s, now) / 1000)}</span>
            </p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-700" role="progressbar" aria-label="Sets completed" aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneSets}>
            <div className="h-full bg-brand-600 transition-all dark:bg-brand-400" style={{ width: `${total ? (doneSets / total) * 100 : 0}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={btnSmall} onClick={act((st, t) => (st.paused ? resume(st, t) : pause(st, t)))} aria-pressed={s.paused}>
              {s.paused ? <><PlayIcon className="h-4 w-4" /> Resume</> : <><PauseIcon className="h-4 w-4" /> Pause</>}
            </button>
            <button type="button" className={btnSmall} aria-pressed={prefs.sound} aria-label={prefs.sound ? 'Sound on' : 'Sound off'} onClick={() => { unlockAudio(); setPref({ sound: !prefs.sound }) }}>
              {prefs.sound ? <VolumeIcon className="h-4 w-4" /> : <VolumeOffIcon className="h-4 w-4" />} <span className="hidden sm:inline">{prefs.sound ? 'Sound on' : 'Sound off'}</span>
            </button>
            {voiceSupported() && (
              <button type="button" className={btnSmall} aria-pressed={prefs.voice} aria-label={prefs.voice ? 'Voice on' : 'Voice off'} onClick={() => { unlockVoice(); setPref({ voice: !prefs.voice }) }}>
                <VoiceIcon className="h-4 w-4" /> <span className="hidden sm:inline">{prefs.voice ? 'Voice on' : 'Voice off'}</span>
              </button>
            )}
            {canVibrate() && (
              <button type="button" className={btnSmall} aria-pressed={prefs.vibration} aria-label={prefs.vibration ? 'Vibration on' : 'Vibration off'} onClick={() => setPref({ vibration: !prefs.vibration })}>
                <VibrateIcon className="h-4 w-4" /> <span className="hidden sm:inline">{prefs.vibration ? 'Vibration on' : 'Vibration off'}</span>
              </button>
            )}
            <button type="button" className={`${btnSmallDanger} ml-auto`} onClick={() => setConfirmEnd(true)}>End workout</button>
          </div>
          <p className="mt-2 text-xs text-ink-500 dark:text-ink-200" data-testid="device-status">
            {wake === 'on' ? 'Screen stays on during the workout.' : wake === 'unsupported' ? 'This browser cannot keep the screen on: change your phone’s auto-lock if it turns off.' : wake === 'denied' ? 'The screen could not be kept on.' : ''}
            {prefs.sound && !audioReady() ? ' Tap anywhere to enable sound.' : ''}
          </p>
        </header>
      )}

      {s.paused && !summary && (
        <div role="status" className="mb-5 rounded-2xl border border-ember-400 bg-ember-100 p-4 text-ember-800 dark:border-ember-600 dark:bg-ember-800/30 dark:text-ember-100" data-testid="paused-banner">
          <p className="font-bold">Workout paused</p>
          <p className="text-sm">Timers are stopped. Tap Resume to continue.</p>
        </div>
      )}

      <main>
        {s.phase === 'warmup' && (
          <section aria-labelledby="ph-title" className="text-center">
            <h2 id="ph-title" className="text-2xl font-extrabold">Warm-up</h2>
            <p className="mx-auto mt-1 max-w-md text-ink-600 dark:text-ink-200">Easy movement to raise your heart rate and loosen up: march on the spot, arm circles, hip hinges, a few bodyweight squats. Then do one light set of your first exercise if you like.</p>
            <div className="mt-5"><TimerRing remainingMs={left} totalMs={s.timer?.totalMs ?? 1} warn={left <= WARN * 1000} label="Warm-up" paused={s.paused} /></div>
            {nextItem && <UpNext name={nextItem.name} detail="Set 1" item={nextItem} />}
          </section>
        )}

        {s.phase === 'switch' && (
          <section aria-labelledby="ph-title" className="text-center">
            <h2 id="ph-title" className="text-2xl font-extrabold">Switch sides</h2>
            <p className="mt-1 text-ink-600 dark:text-ink-200">Get ready for the <strong>{SIDE_LABEL[1]}</strong> side of {item.name}.</p>
            <div className="mt-5"><TimerRing remainingMs={left} totalMs={s.timer?.totalMs ?? 1} warn={left <= WARN * 1000} label="Switch" paused={s.paused} /></div>
          </section>
        )}

        {s.phase === 'rest' && (
          <section aria-labelledby="ph-title" className="space-y-5">
            <div className="text-center">
              <h2 id="ph-title" className="text-2xl font-extrabold">Rest</h2>
              <p className="text-ink-600 dark:text-ink-200">Set {s.setIndex + 1} of {item.prescription.sets} done.</p>
              <div className="mt-4"><TimerRing remainingMs={left} totalMs={s.timer?.totalMs ?? 1} warn={left <= WARN * 1000} label="Rest" paused={s.paused} /></div>
            </div>
            {nextItem && next && (
              <UpNext
                name={nextItem.name}
                detail={`Set ${next.setIndex + 1} of ${nextItem.prescription.sets}${next.itemIndex !== s.itemIndex ? ' · new exercise' : ''}`}
                item={nextItem}
              />
            )}
            {modeOf(item) === 'timed' ? (
              <p className={`${card} p-4 text-sm`} data-testid="held">Held {findLog(s, s.itemIndex, s.setIndex)?.durationSec ?? 0} s.</p>
            ) : <LogForm
              key={`${s.itemIndex}:${s.setIndex}`}
              item={item}
              setNumber={s.setIndex + 1}
              logged={findLog(s, s.itemIndex, s.setIndex)?.reps !== undefined}
              initial={(() => {
                const l = findLog(s, s.itemIndex, s.setIndex)
                const p = prefillFor(item, s.setIndex, last)
                return { reps: l?.reps ?? p.reps, weightKg: l?.weightKg ?? p.weightKg }
              })()}
              onSave={(v) => apply((st) => recordSet(st, s.itemIndex, s.setIndex, v))}
              counted={findLog(s, s.itemIndex, s.setIndex)?.reps !== undefined}
            />}
          </section>
        )}

        {s.phase === 'work' && (
          <section aria-labelledby="ph-title" className="space-y-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">{muscleLabel(item.muscle)}</p>
              <h2 id="ph-title" className="text-2xl font-extrabold">{item.name}</h2>
              <p className="mt-1 text-xl font-bold" data-testid="set-label">
                Set {s.setIndex + 1} of {item.prescription.sets}
                {item.unilateral && <span className="ml-2 rounded-full bg-ember-500 px-3 py-0.5 align-middle text-base text-white" data-testid="side-badge">{SIDE_LABEL[s.side]} side</span>}
              </p>
            </div>
            <div className={`${card} space-y-2 p-4`}>
              <p className="text-lg">
                {timedMode
                  ? <strong data-testid="target-reps">Target: hold for {timedSecOf(item)} s</strong>
                  : <strong data-testid="target-reps">Target: {item.prescription.repsMin}–{item.prescription.repsMax} reps</strong>}
                {item.unilateral ? ' on each side' : ''}
              </p>
              <p className="text-sm text-ink-600 dark:text-ink-200" data-testid="tempo-cue">
                Tempo: lift for {item.prescription.liftSec} s, lower for {item.prescription.lowerSec} s
                {item.prescription.pauseBottomSec > 0 ? `, pause ${item.prescription.pauseBottomSec} s at the bottom` : ''}.
              </p>
              <p className="text-sm text-ink-600 dark:text-ink-200">Stop with {TRAINING_RULES.repsInReserve.min}–{TRAINING_RULES.repsInReserve.max} reps still in reserve.</p>
              {last && last.sets.length > 0 && (
                <p className="text-sm text-ink-600 dark:text-ink-200" data-testid="last-time">
                  Last time: {last.sets.map((x) => `${x.reps ?? '?'}${x.weightKg !== undefined ? ` × ${x.weightKg} kg` : ''}`).join(', ')}
                </p>
              )}
            </div>
            <RunPanel
              item={item}
              running={!!s.run}
              auto={prefs.autoCount}
              onAuto={(autoCount) => setPref({ autoCount })}
              elapsedMs={elapsedSet}
              reps={reps}
              timedLeftMs={timedRemainingMs(s, now)}
              paused={s.paused}
              onMode={(m) => apply((st) => setMode(st, m))}
              onTimedStep={(d) => apply((st) => adjustTimedSec(st, d))}
              onAdjust={(d) => { unlockVoice(); apply((st, t) => adjustReps(st, d, t)) }}
              onMarkDone={act((st, t) => completeSet(st, t))}
            />
            <ExerciseImage exercise={item} className="mx-auto w-full max-w-[15rem] sm:max-w-sm" />
            {item.safetyNote && <p className="rounded-xl bg-ember-100 p-3 text-sm text-ember-800 dark:bg-ember-800/30 dark:text-ember-100">{item.safetyNote}</p>}
            {item.instructions.length > 0 && (
              <details className={`${card} p-4`}>
                <summary className="cursor-pointer font-semibold">How to do it</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-700 dark:text-ink-100">{item.instructions.map((t, i) => <li key={i}>{t}</li>)}</ol>
              </details>
            )}
            {nextItem && next && s.setIndex + 1 >= item.prescription.sets && next.itemIndex !== s.itemIndex && (
              <p className="text-sm text-ink-600 dark:text-ink-200">After this exercise: {nextItem.name}</p>
            )}
          </section>
        )}

        {summary && <SummaryView session={s} completed={completed} beginner={beginner} onBeginner={onBeginner} />}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-ink-100 bg-white/95 backdrop-blur dark:border-ink-700 dark:bg-ink-900/95">
        <div className="mx-auto max-w-3xl space-y-2 px-4 py-3 sm:px-6">
          {summary && <button type="button" className={`${btnPrimary} w-full`} onClick={onExit}>Done</button>}

          {timed && (
            <div className="grid grid-cols-[1fr_2fr_1fr] gap-2">
              <button type="button" className={`${btnSecondary} whitespace-nowrap !px-2`} disabled={s.paused} onClick={act((st, t) => adjustCountdown(st, -ADJ * 1000, t))} aria-label={`Subtract ${ADJ} seconds`}>−{ADJ} s</button>
              <button type="button" className={`${btnPrimary} whitespace-nowrap`} disabled={s.paused} onClick={act((st, t) => skipCountdown(st, t))}>
                <SkipIcon className="h-5 w-5" /> {s.phase === 'warmup' ? 'Skip warm-up' : s.phase === 'rest' ? 'Skip rest' : 'Skip'}
              </button>
              <button type="button" className={`${btnSecondary} whitespace-nowrap !px-2`} disabled={s.paused} onClick={act((st, t) => adjustCountdown(st, ADJ * 1000, t))} aria-label={`Add ${ADJ} seconds`}>+{ADJ} s</button>
            </div>
          )}

          {s.phase === 'work' && !s.run && (
            <button type="button" className={`${btnPrimary} w-full !py-4 text-lg`} disabled={s.paused} onClick={act((st, t) => startRun(st, t, prefs.autoCount))}>
              <PlayIcon className="h-6 w-6" /> Start set
            </button>
          )}
          {s.phase === 'work' && s.run && (
            <button type="button" className={`${btnPrimary} w-full !py-4 text-lg`} disabled={s.paused} onClick={act((st, t) => completeSet(st, t))}>
              <CheckIcon className="h-6 w-6" />{' '}
              {timedMode ? (item.unilateral ? `${SIDE_LABEL[s.side]} side: finish early` : 'Finish early') : item.unilateral ? `${SIDE_LABEL[s.side]} side done` : 'Set done'}
            </button>
          )}

          {(s.phase === 'work' || s.phase === 'rest' || s.phase === 'switch') && (
            <div className="flex gap-2">
              <button type="button" className={`${btnSmall} flex-1 !py-2.5`} disabled={s.paused || (s.phase === 'work' && s.itemIndex === 0 && s.setIndex === 0 && s.side === 0)} onClick={act((st) => goBack(st))}>
                <UndoIcon className="h-4 w-4" /> {s.phase === 'work' && !(item.unilateral && s.side === 1) ? 'Back one set' : s.phase === 'work' ? 'Back to left side' : 'Redo this set'}
              </button>
              {s.phase === 'work' && (
                <button type="button" className={`${btnSmall} flex-1 !py-2.5`} disabled={s.paused} onClick={act((st, t) => skipExercise(st, t))}>
                  <SkipIcon className="h-4 w-4" /> Skip exercise
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {confirmEnd && (
        <ConfirmDialog
          title="End this workout?"
          body={doneSets > 0
            ? `You have completed ${doneSets} ${doneSets === 1 ? 'set' : 'sets'}. They will be kept and counted toward your weekly sets.`
            : 'No sets have been completed yet, so nothing will be counted.'}
          confirmLabel="End workout"
          cancelLabel="Keep going"
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => { setConfirmEnd(false); apply((st, t) => endWorkout(st, t)) }}
        />
      )}

      <p className="sr-only" role="status" aria-live="polite" data-testid="announce">{announce}</p>
    </div>
  )
}

function UpNext({ name, detail, item }: { name: string; detail: string; item: PlayerSession['items'][number] }) {
  return (
    <div className={`${card} mx-auto mt-5 flex max-w-md items-center gap-3 p-3 text-left`}>
      <ExerciseImage exercise={item} className="h-16 w-16" />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-200">Up next</p>
        <p className="font-semibold">{name}</p>
        <p className="text-sm text-ink-600 dark:text-ink-200">{detail}</p>
      </div>
    </div>
  )
}

function RunPanel({ item, running, auto, onAuto, elapsedMs, reps, timedLeftMs, paused, onMode, onTimedStep, onAdjust, onMarkDone }: {
  item: PlayerSession['items'][number]
  running: boolean
  auto: boolean
  onAuto: (v: boolean) => void
  elapsedMs: number
  reps: number
  timedLeftMs: number
  paused: boolean
  onMode: (m: 'reps' | 'timed') => void
  onTimedStep: (deltaSec: number) => void
  onAdjust: (delta: number) => void
  onMarkDone: () => void
}) {
  const timed = modeOf(item) === 'timed'
  const { repsMin, repsMax } = item.prescription
  const seg = (on: boolean) => `flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${on ? 'bg-brand-700 text-white dark:bg-brand-400 dark:text-ink-950' : 'text-ink-700 dark:text-ink-100'}`

  if (!running) {
    return (
      <div className={`${card} space-y-3 p-4`} data-testid="run-setup">
        <div role="group" aria-label="Set type" className="flex gap-1 rounded-xl bg-ink-100 p-1 dark:bg-ink-700">
          <button type="button" aria-pressed={!timed} className={seg(!timed)} onClick={() => onMode('reps')}>Count reps</button>
          <button type="button" aria-pressed={timed} className={seg(timed)} onClick={() => onMode('timed')}>Timed hold</button>
        </div>
        {timed ? (
          <div className="flex items-center justify-center gap-3">
            <button type="button" className={btnSmall} aria-label="Shorter hold" onClick={() => onTimedStep(-TRAINING_RULES.player.timedStepSec)}>−{TRAINING_RULES.player.timedStepSec} s</button>
            <span className="min-w-20 text-center text-2xl font-extrabold tabular-nums" data-testid="timed-length">{timedSecOf(item)} s</span>
            <button type="button" className={btnSmall} aria-label="Longer hold" onClick={() => onTimedStep(TRAINING_RULES.player.timedStepSec)}>+{TRAINING_RULES.player.timedStepSec} s</button>
          </div>
        ) : (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-700" checked={auto} onChange={(e) => onAuto(e.target.checked)} />
            <span>Count for me: the voice counts each rep at your tempo ({(item.prescription.liftSec + item.prescription.lowerSec + item.prescription.pauseBottomSec).toFixed(1).replace('.0', '')} s per rep). Use − / + to correct it. Turn off to count by tapping.</span>
          </label>
        )}
        <p className="text-sm text-ink-600 dark:text-ink-200">Press <strong>Start set</strong>: after a {TRAINING_RULES.player.readySec} s get-ready{timed ? ', the timer ends the set by itself.' : ', follow the count.'}</p>
        <button type="button" className="text-sm font-medium text-brand-700 underline dark:text-brand-300" onClick={onMarkDone}>Mark done without counting</button>
      </div>
    )
  }

  if (elapsedMs < 0) {
    return (
      <div className={`${card} p-6 text-center`} data-testid="get-ready" role="status">
        <p className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-200">Get ready</p>
        <p className="text-7xl font-extrabold tabular-nums text-ember-600 dark:text-ember-400">{Math.ceil(-elapsedMs / 1000)}</p>
      </div>
    )
  }

  if (timed) {
    return (
      <div className={`${card} p-4`}>
        <TimerRing remainingMs={timedLeftMs} totalMs={timedSecOf(item) * 1000} warn={timedLeftMs <= TRAINING_RULES.player.warnSec * 1000} label="Hold" paused={paused} />
      </div>
    )
  }

  const big = 'h-14 w-14 text-2xl'
  return (
    <div className={`${card} p-4 text-center`} data-testid="rep-counter">
      <p className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-200">{paused ? 'Paused' : auto ? 'Counting' : 'Tap + for each rep'}</p>
      <div className="mt-1 flex items-center justify-center gap-5">
        <button type="button" className={`${btnSmall} ${big}`} aria-label="Count one fewer rep" disabled={paused} onClick={() => onAdjust(-1)}>−</button>
        <p aria-live="off" className="min-w-24">
          <span className="text-7xl font-extrabold tabular-nums" data-testid="rep-count">{reps}</span>
          <span className="text-xl font-semibold text-ink-500 dark:text-ink-200"> / {repsMax}</span>
        </p>
        <button type="button" className={`${btnSmall} ${big}`} aria-label="Count one more rep" disabled={paused} onClick={() => onAdjust(1)}>+</button>
      </div>
      <div className="relative mt-3 h-2.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-700" aria-hidden="true">
        <div className={`h-full transition-all ${reps >= repsMin ? 'bg-brand-600 dark:bg-brand-400' : 'bg-ember-500'}`} style={{ width: `${Math.min(100, (reps / repsMax) * 100)}%` }} />
      </div>
      <p className="mt-2 text-sm text-ink-600 dark:text-ink-200">{reps >= repsMin ? 'In your target range. Stop when 1–3 reps are left in reserve.' : `Aim for at least ${repsMin}.`}</p>
    </div>
  )
}
