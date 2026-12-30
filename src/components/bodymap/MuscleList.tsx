import type { MuscleCoverage } from '../../domain/coverage.ts'
import { muscleLabel } from '../../domain/muscles.ts'
import type { MuscleId } from '../../domain/types.ts'
import { AlertIcon, CheckIcon } from '../ui/icons.tsx'
import { coverageText } from '../wizard/EquipmentHint.tsx'

const GROUPS: { label: string; muscles: MuscleId[] }[] = [
  { label: 'Push', muscles: ['chest', 'shoulders', 'triceps'] },
  { label: 'Pull', muscles: ['lats', 'middle back', 'traps', 'biceps', 'forearms'] },
  { label: 'Core', muscles: ['abdominals', 'lower back'] },
  { label: 'Legs', muscles: ['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'] },
  { label: 'Other', muscles: ['neck'] },
]

/**
 * Accessible text alternative to the body map: real checkboxes, grouped,
 * each showing how many exercises exist for the chosen equipment.
 */
export function MuscleList({
  coverage,
  selected,
  onToggle,
}: {
  coverage: ReadonlyMap<MuscleId, MuscleCoverage>
  selected: readonly MuscleId[]
  onToggle: (m: MuscleId) => void
}) {
  return (
    <div className="space-y-5" role="group" aria-label="Muscle list" data-testid="muscle-list">
      {GROUPS.map((g) => (
        <fieldset key={g.label}>
          <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-200">{g.label}</legend>
          <ul className="grid gap-2 sm:grid-cols-2">
            {g.muscles.map((m) => {
              const c = coverage.get(m)!
              const on = selected.includes(m)
              const cov = coverageText(c)
              return (
                <li key={m}>
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500 ${
                      on
                        ? 'border-brand-700 bg-brand-50 dark:border-brand-400 dark:bg-brand-950'
                        : 'border-ink-100 bg-white hover:border-ink-200 dark:border-ink-700 dark:bg-ink-800 dark:hover:border-ink-600'
                    }`}
                  >
                    <input type="checkbox" className="peer sr-only" checked={on} onChange={() => onToggle(m)} aria-describedby={`m-${m.replace(' ', '-')}-info`} />
                    <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${on ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-ink-950' : 'border-ink-400'}`}>
                      {on && <CheckIcon className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{muscleLabel(m)}</span>
                      <span id={`m-${m.replace(' ', '-')}-info`} className={`block text-sm ${cov.kind !== 'ok' ? 'text-ember-800 dark:text-ember-400' : 'text-ink-500 dark:text-ink-200'}`}>
                        {cov.kind === 'none' && <AlertIcon className="mr-1 inline h-4 w-4 align-[-2px]" />}
                        {cov.text}
                      </span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </fieldset>
      ))}
    </div>
  )
}
