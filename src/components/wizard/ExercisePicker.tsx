import { useEffect, useMemo, useRef, useState } from 'react'
import { LIBRARY } from '../../data/library.ts'
import { muscleCoverage } from '../../domain/coverage.ts'
import { equipmentLabel } from '../../domain/coverage.ts'
import { candidatesFor } from '../../domain/generate.ts'
import { muscleLabel } from '../../domain/muscles.ts'
import type { Exercise, MuscleId, Workout } from '../../domain/types.ts'
import { AlertIcon, CloseIcon } from '../ui/icons.tsx'
import { ExerciseImage } from '../ui/ExerciseImage.tsx'
import { btnSmall } from '../ui/styles.ts'
import { suggestionText } from './EquipmentHint.tsx'

export interface PickerRequest {
  mode: 'pick' | 'add'
  /** Pick: the muscle of the row being replaced. Add: initial muscle. */
  muscle: MuscleId
}

/** Modal list of exercises for a muscle that fit the equipment. Used by Pick and Add. */
export function ExercisePicker({
  request,
  workout,
  muscles,
  onChoose,
  onClose,
}: {
  request: PickerRequest | null
  workout: Workout
  muscles: readonly MuscleId[]
  onChoose: (exercise: Exercise, muscle: MuscleId) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [muscle, setMuscle] = useState<MuscleId>(request?.muscle ?? muscles[0])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (request && !d.open) {
      setMuscle(request.muscle)
      d.showModal()
    } else if (!request && d.open) d.close()
  }, [request])

  const options = useMemo(() => (request ? candidatesFor(workout, muscle, LIBRARY) : []), [request, workout, muscle])
  const coverage = useMemo(
    () => (request && options.length === 0 ? muscleCoverage(muscle, workout.equipment, LIBRARY) : null),
    [request, options, muscle, workout.equipment],
  )
  const adding = request?.mode === 'add'

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="picker-title"
      className="m-auto w-[min(40rem,calc(100vw-1rem))] rounded-2xl bg-white p-0 text-ink-900 shadow-xl dark:bg-ink-800 dark:text-ink-100"
    >
      <div className="flex max-h-[85vh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-ink-100 p-4 dark:border-ink-700">
          <h2 id="picker-title" className="text-lg font-bold">{adding ? 'Add an exercise' : 'Pick an exercise'}</h2>
          <button type="button" onClick={onClose} className={btnSmall} aria-label="Close"><CloseIcon className="h-4 w-4" /></button>
        </header>

        {adding && (
          <div className="border-b border-ink-100 p-4 dark:border-ink-700">
            <label className="text-sm font-semibold" htmlFor="picker-muscle">Muscle</label>
            <select id="picker-muscle" value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleId)} className="mt-1 block w-full rounded-lg border border-ink-200 bg-white px-3 py-2 dark:border-ink-600 dark:bg-ink-900">
              {muscles.map((m) => <option key={m} value={m}>{muscleLabel(m)}</option>)}
            </select>
          </div>
        )}
        {!adding && <p className="px-4 pt-3 text-sm text-ink-500 dark:text-ink-200">Showing {muscleLabel(muscle)} exercises that fit your equipment.</p>}

        <div className="overflow-y-auto p-4">
          {options.length === 0 ? (
            <div role="status" className="rounded-xl border border-ember-500 bg-ember-100 p-4 text-sm text-ember-800 dark:bg-ember-800/30 dark:text-ember-100">
              <p className="flex items-center gap-2 font-semibold"><AlertIcon className="h-5 w-5 shrink-0" />No other exercises for {muscleLabel(muscle)} with your equipment.</p>
              {coverage && suggestionText(coverage) && <p className="mt-1">Adding {suggestionText(coverage)} would add options.</p>}
            </div>
          ) : (
            <ul className="space-y-2">
              {options.map((e) => {
                const alt = e.requires.find((a) => a.every((x) => workout.equipment.includes(x))) ?? e.requires[0]
                return (
                  <li key={e.id}>
                    <button type="button" onClick={() => onChoose(e, muscle)} className="flex w-full items-center gap-3 rounded-xl border border-ink-100 p-2 text-left hover:bg-ink-50 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-ink-700 dark:hover:bg-ink-700">
                      <ExerciseImage exercise={e} className="w-16" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{e.name}</span>
                        <span className="block text-xs text-ink-500 dark:text-ink-200">
                          {alt.map(equipmentLabel).join(' + ')}
                          {e.source === 'custom' ? ' · Custom' : ''}
                          {e.safetyNote ? ' · Rack or spotter advised' : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  )
}
