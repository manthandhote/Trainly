import { useMemo } from 'react'
import { LIBRARY } from '../../data/library.ts'
import { muscleCoverage, type MuscleCoverage } from '../../domain/coverage.ts'
import { MUSCLE_IDS } from '../../domain/muscles.ts'
import { muscleLabel } from '../../domain/muscles.ts'
import type { EquipmentId, MuscleId } from '../../domain/types.ts'
import { BodyMap } from '../bodymap/BodyMap.tsx'
import { MuscleList } from '../bodymap/MuscleList.tsx'
import { AlertIcon, InfoIcon } from '../ui/icons.tsx'
import { suggestionText } from './EquipmentHint.tsx'

export function MuscleStep({
  equipment,
  selected,
  onToggle,
}: {
  equipment: readonly EquipmentId[]
  selected: readonly MuscleId[]
  onToggle: (m: MuscleId) => void
}) {
  const coverage = useMemo(() => {
    const map = new Map<MuscleId, MuscleCoverage>()
    for (const m of MUSCLE_IDS) map.set(m, muscleCoverage(m, equipment, LIBRARY))
    return map
  }, [equipment])
  const warnings = useMemo(
    () => selected.map((m) => coverage.get(m)!).filter((c) => c.count <= 1),
    [selected, coverage],
  )
  const empty = warnings.filter((w) => w.count === 0)
  const tooMany = selected.length > 3
  const status =
    selected.length === 0
      ? 'Recommended: 2 to 3 muscles'
      : `${selected.length} selected${selected.length < 2 ? '. 2 to 3 works best' : tooMany ? '. More than 3 makes a long session' : ''}`

  return (
    <section aria-labelledby="mu-title">
      <h2 id="mu-title" className="text-2xl font-bold">What do you want to train?</h2>
      <p className="mt-1 text-ink-600 dark:text-ink-200">Choose 2 to 3 muscles for one session.</p>

      <p className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${tooMany ? 'bg-ember-100 text-ember-800' : 'bg-brand-100 text-brand-900 dark:bg-brand-900 dark:text-brand-100'}`} aria-live="polite">
        <InfoIcon className="h-4 w-4" /> {status}
      </p>

      {warnings.length > 0 && (
        <div role="alert" className="mt-4 rounded-xl border border-ember-500 bg-ember-100 p-4 text-ember-800 dark:border-ember-400 dark:bg-ember-800/30 dark:text-ember-100">
          <p className="flex items-center gap-2 font-semibold">
            <AlertIcon className="h-5 w-5 shrink-0" />
            {empty.length > 0 ? 'Some muscles have no exercises with your equipment' : 'Some muscles have very few options'}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-sm">
            {warnings.map((c) => {
              const hint = suggestionText(c)
              return (
                <li key={c.muscle}>
                  <strong>{muscleLabel(c.muscle)}</strong>:{' '}
                  {c.count === 0 ? 'no exercises' : 'only 1 exercise'}.{' '}
                  {hint ? `Adding ${hint} would help.` : 'No other equipment adds options.'}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <div className="mt-5">
        <BodyMap selected={selected} coverage={coverage} onToggle={onToggle} />
      </div>

      <h3 className="mb-3 mt-8 text-lg font-bold">Or pick from the list</h3>
      <MuscleList coverage={coverage} selected={selected} onToggle={onToggle} />
    </section>
  )
}
