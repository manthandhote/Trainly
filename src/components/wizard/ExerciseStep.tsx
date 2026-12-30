import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { LIBRARY } from '../../data/library.ts'
import { muscleCoverage } from '../../domain/coverage.ts'
import { estimateWorkoutDuration, formatDuration } from '../../domain/duration.ts'
import { addItem, moveItem, removeItem, replaceItem, shuffleItem, changeGoal } from '../../domain/generate.ts'
import { muscleLabel } from '../../domain/muscles.ts'
import type { CompletedSet, GoalId, MuscleId, Workout } from '../../domain/types.ts'
import { AlertIcon, ClockIcon, InfoIcon, PlusIcon, ShuffleIcon } from '../ui/icons.tsx'
import { EmptyIllustration } from '../ui/icons.tsx'
import { btnSecondary } from '../ui/styles.ts'
import { suggestionText } from './EquipmentHint.tsx'
import { ExercisePicker, type PickerRequest } from './ExercisePicker.tsx'
import { ExerciseRow } from './ExerciseRow.tsx'
import { GoalSelector } from './GoalSelector.tsx'
import { plannedFromWorkout, WeeklyPanel } from './WeeklyPanel.tsx'

export function ExerciseStep({
  workout,
  muscles,
  onChange,
  onRegenerate,
  completed,
  beginner,
  onBeginner,
}: {
  workout: Workout
  muscles: readonly MuscleId[]
  onChange: (w: Workout) => void
  onRegenerate: () => void
  completed: readonly CompletedSet[]
  beginner: boolean
  onBeginner: (b: boolean) => void
}) {
  const rows = useRef<(HTMLLIElement | null)[]>([])
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [announce, setAnnounce] = useState('')
  const [picker, setPicker] = useState<PickerRequest | null>(null)
  const [pickIndex, setPickIndex] = useState<number | null>(null)

  const est = useMemo(() => estimateWorkoutDuration(workout.items), [workout.items])
  const totalSets = workout.items.reduce((n, i) => n + i.prescription.sets, 0)
  const emptyInfo = useMemo(
    () => workout.emptyMuscles.map((m) => muscleCoverage(m, workout.equipment, LIBRARY)),
    [workout.emptyMuscles, workout.equipment],
  )

  const move = (from: number, to: number) => {
    const next = moveItem(workout, from, to)
    if (next !== workout) {
      onChange(next)
      setAnnounce(`${workout.items[from].exercise.name} moved to position ${to + 1} of ${workout.items.length}`)
    }
  }

  const onHandleDown = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragIndex(i)
  }
  const onHandleMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (dragIndex === null) return
    let target = workout.items.length - 1
    for (let i = 0; i < workout.items.length; i++) {
      const r = rows.current[i]?.getBoundingClientRect()
      if (r && e.clientY < r.top + r.height / 2) {
        target = i
        break
      }
    }
    if (target !== dragIndex) {
      move(dragIndex, target)
      setDragIndex(target)
    }
  }
  const onHandleKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); move(i, i - 1) }
    if (e.key === 'ArrowDown') { e.preventDefault(); move(i, i + 1) }
  }

  const openPick = (i: number) => {
    setPickIndex(i)
    setPicker({ mode: 'pick', muscle: workout.items[i].muscle })
  }
  const choose = (exercise: Parameters<typeof addItem>[2], muscle: MuscleId) => {
    if (picker?.mode === 'pick' && pickIndex !== null) onChange(replaceItem(workout, pickIndex, exercise))
    else onChange(addItem(workout, muscle, exercise))
    setPicker(null)
  }

  return (
    <section aria-labelledby="ex-title">
      <h2 id="ex-title" className="text-2xl font-bold">Your workout</h2>
      <p className="mt-1 text-ink-600 dark:text-ink-200">Drag the handle to reorder. Shuffle swaps for a similar exercise.</p>

      <div className="mt-4"><GoalSelector goal={workout.goal} onChange={(g: GoalId) => onChange(changeGoal(workout, g))} /></div>

      {workout.notices.map((n) => (
        <p key={n} role="status" className="mt-3 flex items-start gap-2 rounded-xl border border-brand-300 bg-brand-50 p-3 text-sm text-brand-900 dark:border-brand-700 dark:bg-brand-950 dark:text-brand-100">
          <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />{n}
        </p>
      ))}

      {emptyInfo.length > 0 && (
        <div role="alert" className="mt-3 rounded-xl border border-ember-500 bg-ember-100 p-4 text-sm text-ember-800 dark:border-ember-400 dark:bg-ember-800/30 dark:text-ember-100">
          <p className="flex items-center gap-2 font-semibold"><AlertIcon className="h-5 w-5 shrink-0" />No exercises for this equipment</p>
          <ul className="mt-1 list-disc pl-6">
            {emptyInfo.map((c) => {
              const hint = suggestionText(c)
              return <li key={c.muscle}><strong>{muscleLabel(c.muscle)}</strong>: {hint ? `add ${hint}.` : 'no equipment adds options.'}</li>
            })}
          </ul>
          <p className="mt-1">Go back to change equipment or muscles.</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl bg-brand-900 p-4 text-white dark:bg-brand-950 dark:ring-1 dark:ring-brand-800">
        <p className="flex items-center gap-2 text-lg font-bold"><ClockIcon className="h-5 w-5" /> About {formatDuration(est.totalSec)}</p>
        <p className="text-sm text-brand-100">{workout.items.length} exercises · {totalSets} sets</p>
        <p className="text-sm text-brand-100">{formatDuration(est.warmupSec)} warm-up · {formatDuration(est.workSec)} lifting · {formatDuration(est.restSec)} rest</p>
      </div>

      {workout.items.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink-200 p-8 text-center dark:border-ink-600">
          <EmptyIllustration className="h-28 w-40" />
          <p className="font-semibold">No exercises yet</p>
          <p className="max-w-sm text-sm text-ink-600 dark:text-ink-200">Nothing matches the equipment you selected for these muscles. Change your equipment or muscles to continue.</p>
        </div>
      ) : (
        <ol className="mt-4 space-y-3" aria-label="Exercises in order">
          {workout.items.map((item, i) => (
            <ExerciseRow
              key={item.exercise.id}
              item={item}
              index={i}
              total={workout.items.length}
              workoutEquipment={workout.equipment}
              dragging={dragIndex === i}
              rowRef={(el) => { rows.current[i] = el }}
              onShuffle={() => {
                const next = shuffleItem(workout, i, LIBRARY)
                onChange(next)
                setAnnounce(next === workout ? `No other ${muscleLabel(item.muscle)} exercise fits your equipment` : `Swapped ${item.exercise.name}`)
              }}
              onPick={() => openPick(i)}
              onDelete={() => { onChange(removeItem(workout, i)); setAnnounce(`Removed ${item.exercise.name}`) }}
              onHandleDown={onHandleDown(i)}
              onHandleMove={onHandleMove}
              onHandleUp={() => setDragIndex(null)}
              onHandleKey={onHandleKey(i)}
            />
          ))}
        </ol>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={btnSecondary} onClick={() => setPicker({ mode: 'add', muscle: muscles[0] })} disabled={muscles.length === 0}>
          <PlusIcon className="h-5 w-5" /> Add exercise
        </button>
        <button type="button" className={btnSecondary} onClick={onRegenerate}>
          <ShuffleIcon className="h-5 w-5" /> Regenerate all
        </button>
      </div>

      <div className="mt-6"><WeeklyPanel {...plannedFromWorkout(workout)} completed={completed} beginner={beginner} onBeginner={onBeginner} /></div>

      <p className="sr-only" role="status" aria-live="polite">{announce}</p>

      <ExercisePicker request={picker} workout={workout} muscles={muscles} onChoose={choose} onClose={() => setPicker(null)} />
    </section>
  )
}
