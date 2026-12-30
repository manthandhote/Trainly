import type { KeyboardEvent, PointerEvent, Ref } from 'react'
import { equipmentLabel } from '../../domain/coverage.ts'
import { setSeconds } from '../../domain/duration.ts'
import { muscleLabel } from '../../domain/muscles.ts'
import type { EquipmentId, WorkoutItem } from '../../domain/types.ts'
import { AlertIcon, GripIcon, PickIcon, ShuffleIcon, TrashIcon } from '../ui/icons.tsx'
import { ExerciseImage } from '../ui/ExerciseImage.tsx'
import { btnSmall, btnSmallDanger, card } from '../ui/styles.ts'
import { prescriptionText } from './format.ts'

interface Props {
  item: WorkoutItem
  index: number
  total: number
  workoutEquipment: readonly EquipmentId[]
  dragging: boolean
  rowRef: Ref<HTMLLIElement>
  onShuffle: () => void
  onPick: () => void
  onDelete: () => void
  onHandleDown: (e: PointerEvent<HTMLButtonElement>) => void
  onHandleMove: (e: PointerEvent<HTMLButtonElement>) => void
  onHandleUp: () => void
  onHandleKey: (e: KeyboardEvent<HTMLButtonElement>) => void
}

export function ExerciseRow(p: Props) {
  const { item, index, total, workoutEquipment } = p
  const ex = item.exercise
  const used = ex.requires.find((alt) => alt.every((e) => workoutEquipment.includes(e))) ?? ex.requires[0]
  const perSet = Math.round(setSeconds(item.prescription, ex.unilateral))
  return (
    <li
      ref={p.rowRef}
      className={`${card} grid grid-cols-[auto_auto_1fr] items-start gap-x-3 gap-y-3 p-3 sm:grid-cols-[auto_auto_1fr_auto] sm:p-4 ${p.dragging ? 'z-10 scale-[1.01] shadow-lg ring-2 ring-brand-500' : ''}`}
    >
      <button
        type="button"
        aria-label={`Reorder ${ex.name}, position ${index + 1} of ${total}. Drag, or use the up and down arrow keys.`}
        className="-ml-1 mt-1 flex h-10 w-8 cursor-grab touch-none items-center justify-center rounded-lg text-ink-400 hover:bg-ink-100 focus-visible:outline-2 focus-visible:outline-brand-500 active:cursor-grabbing dark:hover:bg-ink-700"
        onPointerDown={p.onHandleDown}
        onPointerMove={p.onHandleMove}
        onPointerUp={p.onHandleUp}
        onPointerCancel={p.onHandleUp}
        onKeyDown={p.onHandleKey}
      >
        <GripIcon className="h-6 w-6" />
      </button>

      <ExerciseImage exercise={ex} className="w-20 sm:w-28" />

      <div className="min-w-0">
        <h3 className="text-lg font-bold leading-tight">
          <span className="mr-1 text-ink-400">{index + 1}.</span>
          {ex.name}
        </h3>
        <p className="mt-1 text-sm font-medium text-brand-800 dark:text-brand-300">{prescriptionText(item.prescription, ex.unilateral)}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
          <li className="rounded-full bg-brand-100 px-2 py-0.5 font-medium text-brand-900 dark:bg-brand-900 dark:text-brand-100">{muscleLabel(item.muscle)}</li>
          {used.map((e) => (
            <li key={e} className="rounded-full bg-ink-100 px-2 py-0.5 text-ink-700 dark:bg-ink-700 dark:text-ink-100">{equipmentLabel(e)}</li>
          ))}
          {ex.source === 'custom' && <li className="rounded-full bg-ember-100 px-2 py-0.5 font-medium text-ember-800">Custom</li>}
          {ex.unilateral && <li className="rounded-full bg-ink-100 px-2 py-0.5 text-ink-700 dark:bg-ink-700 dark:text-ink-100">One side at a time</li>}
          {item.prescription.fellBackFromStrength && <li className="rounded-full bg-ink-100 px-2 py-0.5 text-ink-700 dark:bg-ink-700 dark:text-ink-100">Growth range</li>}
          {item.prescription.pauseBottomSec > 0 && <li className="rounded-full bg-ink-100 px-2 py-0.5 text-ink-700 dark:bg-ink-700 dark:text-ink-100">Pause {item.prescription.pauseBottomSec}s at the bottom</li>}
        </ul>
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-200">About {perSet} s per set. Stop each set with 1–3 reps left in the tank.</p>
        {ex.safetyNote && (
          <p className="mt-2 flex items-start gap-2 rounded-lg border border-ember-500 bg-ember-100 p-2 text-sm text-ember-800 dark:border-ember-400 dark:bg-ember-800/30 dark:text-ember-100">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{ex.safetyNote}</span>
          </p>
        )}
        {ex.instructions.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer font-medium text-brand-800 dark:text-brand-300">How to do it</summary>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-ink-700 dark:text-ink-100">
              {ex.instructions.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </details>
        )}
      </div>

      <div className="col-span-3 flex gap-2 sm:col-span-1 sm:flex-col">
        <button type="button" className={`${btnSmall} flex-1`} onClick={p.onShuffle} aria-label={`Shuffle ${ex.name}`}>
          <ShuffleIcon className="h-4 w-4" /> Shuffle
        </button>
        <button type="button" className={`${btnSmall} flex-1`} onClick={p.onPick} aria-label={`Pick a different exercise for ${ex.name}`}>
          <PickIcon className="h-4 w-4" /> Pick
        </button>
        <button type="button" className={`${btnSmallDanger} flex-1`} onClick={p.onDelete} aria-label={`Delete ${ex.name}`}>
          <TrashIcon className="h-4 w-4" /> Delete
        </button>
      </div>
    </li>
  )
}
