import { useCallback, useMemo, useState } from 'react'
import { LIBRARY } from './data/library.ts'
import { TRAINING_RULES } from './config/trainingRules.ts'
import { muscleCoverage } from './domain/coverage.ts'
import { generateWorkout } from './domain/generate.ts'
import { isLoadable } from './domain/equipment.ts'
import { muscleLabel } from './domain/muscles.ts'
import { playerItemFrom, startSession, type PlayerSession } from './domain/player.ts'
import { toggle as toggleItem } from './domain/selection.ts'
import { fromSaved, toSaved } from './domain/serialize.ts'
import type { EquipmentId, GoalId, MuscleId, Workout } from './domain/types.ts'
import { EquipmentStep } from './components/wizard/EquipmentStep.tsx'
import { ExerciseStep } from './components/wizard/ExerciseStep.tsx'
import { MuscleStep } from './components/wizard/MuscleStep.tsx'
import { ProgressHeader } from './components/wizard/ProgressHeader.tsx'
import { SavedWorkouts } from './components/wizard/SavedWorkouts.tsx'
import { ArrowLeftIcon, ArrowRightIcon, BookmarkIcon, LogoMark, PlayIcon } from './components/ui/icons.tsx'
import { SafetyNotice } from './components/ui/SafetyNotice.tsx'
import { ThemeToggle } from './components/ui/ThemeToggle.tsx'
import { btnPrimary, btnSecondary } from './components/ui/styles.ts'
import { useLocalStorage } from './hooks/useLocalStorage.ts'
import { useTheme } from './hooks/useTheme.ts'
import { unlockAudio } from './player/audio.ts'
import { unlockVoice } from './player/voice.ts'
import { Player } from './components/player/Player.tsx'
import { clearSession, KEYS, loadCompletedSets, loadSaved, loadSession, saveSaved, saveSession, type SavedWorkout } from './state/storage.ts'

interface Draft {
  equipment: EquipmentId[]
  muscles: MuscleId[]
  goal: GoalId
  beginner: boolean
}

const EMPTY_DRAFT: Draft = { equipment: [], muscles: [], goal: TRAINING_RULES.defaultGoal, beginner: false }
const keyOf = (d: Pick<Draft, 'equipment' | 'muscles'>) => JSON.stringify([[...d.equipment].sort(), d.muscles])

type View = 1 | 2 | 3 | 'player'

export default function App() {
  const { theme, toggle } = useTheme()
  const [draft, setDraft] = useLocalStorage<Draft>(KEYS.draft, EMPTY_DRAFT)
  // A workout in progress (or its summary) survives a reload: go straight back to the player.
  const [session, setSession] = useState<PlayerSession | null>(loadSession)
  const [view, setView] = useState<View>(() => (session ? 'player' : 1))
  const [workout, setWorkout] = useState<Workout | null>(null)
  const [workoutKey, setWorkoutKey] = useState('')
  const [saved, setSaved] = useState<SavedWorkout[]>(loadSaved)
  const [toast, setToast] = useState('')
  const [completed, setCompleted] = useState(loadCompletedSets)

  const { equipment, muscles, goal, beginner } = draft

  const usableMuscles = useMemo(
    () => muscles.filter((m) => muscleCoverage(m, equipment, LIBRARY).count > 0),
    [muscles, equipment],
  )

  const regenerate = useCallback(
    (d: Draft = draft) => {
      setWorkout(generateWorkout({ muscles: d.muscles, equipment: d.equipment, goal: d.goal }, LIBRARY))
      setWorkoutKey(keyOf(d))
    },
    [draft],
  )

  const go = (v: View) => {
    if (v === 3 && (!workout || workoutKey !== keyOf(draft))) regenerate()
    setView(v)
    window.scrollTo({ top: 0 })
  }

  const flash = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 3500)
  }

  const saveForLater = () => {
    if (!workout) return
    const names = [...new Set(workout.items.map((i) => muscleLabel(i.muscle)))].join(' + ') || 'Workout'
    const entry: SavedWorkout = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${names} · ${new Date().toLocaleDateString()}`,
      savedAt: Date.now(),
      data: toSaved(workout, muscles),
    }
    const next = [entry, ...saved]
    setSaved(next)
    saveSaved(next)
    flash('Saved. Find it on the first step under "Saved workouts".')
  }

  const openSaved = (s: SavedWorkout) => {
    const loaded = fromSaved(s.data, LIBRARY)
    if (!loaded) {
      flash('That saved workout could not be read.')
      return
    }
    const d: Draft = { ...draft, equipment: loaded.workout.equipment, muscles: loaded.muscles, goal: loaded.workout.goal }
    setDraft(d)
    setWorkout(loaded.workout)
    setWorkoutKey(keyOf(d))
    setView(3)
    window.scrollTo({ top: 0 })
  }

  const startWorkout = () => {
    if (!workout || workout.items.length === 0) return
    unlockVoice()
    unlockAudio() // iOS only allows sound after a tap: this is the Start tap
    const items = workout.items.map((it) =>
      playerItemFrom(it, isLoadable(it.exercise, workout.equipment, TRAINING_RULES.loadableEquipment)),
    )
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    const next = startSession(items, Date.now(), id)
    saveSession(next)
    setSession(next)
    setView('player')
    window.scrollTo({ top: 0 })
  }

  const finishWorkout = () => {
    clearSession()
    setSession(null)
    setCompleted(loadCompletedSets())
    setView(1)
    window.scrollTo({ top: 0 })
  }

  const canNext = view === 1 ? equipment.length > 0 : view === 2 ? usableMuscles.length > 0 : true
  const nextHelp =
    view === 1 && equipment.length === 0
      ? 'Select at least one item.'
      : view === 2 && muscles.length === 0
        ? 'Select at least one muscle.'
        : view === 2 && usableMuscles.length === 0
          ? 'None of the selected muscles has exercises for your equipment.'
          : ''

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pb-44 pt-4 sm:pb-32 sm:px-6">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <LogoMark className="h-9 w-9" />
          <h1 className="text-xl font-extrabold tracking-tight">RepPlan</h1>
        </div>
        <ThemeToggle theme={theme} onToggle={toggle} />
      </header>

      {view !== 'player' && <div className="mb-6"><ProgressHeader step={view} onGo={go} /></div>}

      <main className="flex-1">
        {view === 1 && (
          <>
            <EquipmentStep selected={equipment} onToggle={(id) => setDraft({ ...draft, equipment: toggleItem(equipment, id) })} />
            <SavedWorkouts
              list={saved}
              onLoad={openSaved}
              onDelete={(w) => { const next = saved.filter((s) => s.id !== w.id); setSaved(next); saveSaved(next) }}
            />
          </>
        )}
        {view === 2 && <MuscleStep equipment={equipment} selected={muscles} onToggle={(m) => setDraft({ ...draft, muscles: toggleItem(muscles, m) })} />}
        {view === 3 && workout && (
          <ExerciseStep
            workout={workout}
            muscles={muscles}
            onChange={(w) => { setWorkout(w); if (w.goal !== goal) setDraft({ ...draft, goal: w.goal }) }}
            onRegenerate={() => regenerate()}
            completed={completed}
            beginner={beginner}
            onBeginner={(b) => setDraft({ ...draft, beginner: b })}
          />
        )}
        {view === 'player' && session && (
          <Player key={session.id} initial={session} beginner={beginner} onBeginner={(b) => setDraft({ ...draft, beginner: b })} onExit={finishWorkout} />
        )}
      </main>

      <footer className="mt-8"><SafetyNotice /></footer>

      {view !== 'player' && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-ink-100 bg-white/95 backdrop-blur dark:border-ink-700 dark:bg-ink-900/95">
          <div className="mx-auto max-w-3xl px-4 py-3 sm:px-6">
            {(nextHelp || toast) && (
              <p role="status" className="mb-2 text-sm text-ink-600 dark:text-ink-200">{toast || nextHelp}</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {view > 1 && (
                <button type="button" className={`${btnSecondary} ${view === 3 ? 'max-sm:order-1 max-sm:flex-1' : ''}`} onClick={() => go((view - 1) as View)}>
                  <ArrowLeftIcon className="h-5 w-5" /> Back
                </button>
              )}
              <div className={view === 3 ? 'hidden sm:block sm:flex-1' : 'flex-1'} />
              {view < 3 ? (
                <button type="button" className={btnPrimary} disabled={!canNext} onClick={() => go((view + 1) as View)}>
                  Next <ArrowRightIcon className="h-5 w-5" />
                </button>
              ) : (
                <>
                  <button type="button" className={`${btnSecondary} max-sm:order-2 max-sm:flex-1`} onClick={saveForLater} disabled={!workout || workout.items.length === 0}>
                    <BookmarkIcon className="h-5 w-5" /> <span className="hidden min-[400px]:inline">Save for later</span><span className="min-[400px]:hidden">Save</span>
                  </button>
                  <button type="button" className={`${btnPrimary} order-first w-full whitespace-nowrap sm:order-none sm:w-auto`} onClick={startWorkout} disabled={!workout || workout.items.length === 0}>
                    <PlayIcon className="h-5 w-5" /> Start Workout
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
