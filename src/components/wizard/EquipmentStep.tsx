import { EQUIPMENT } from '../../domain/equipment.ts'
import type { EquipmentId } from '../../domain/types.ts'
import { CheckIcon, EQUIPMENT_ICONS } from '../ui/icons.tsx'

export function EquipmentStep({
  selected,
  onToggle,
}: {
  selected: readonly EquipmentId[]
  onToggle: (id: EquipmentId) => void
}) {
  return (
    <section aria-labelledby="eq-title">
      <h2 id="eq-title" className="text-2xl font-bold">Which equipment do you have?</h2>
      <p className="mt-1 text-ink-600 dark:text-ink-200">Select everything you can use. You will only get exercises that fit.</p>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {EQUIPMENT.map(({ id, label }) => {
          const on = selected.includes(id)
          const Icon = EQUIPMENT_ICONS[id]
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(id)}
                className={`relative flex h-full w-full flex-col items-center gap-2 rounded-2xl border-2 px-3 py-5 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
                  on
                    ? 'border-brand-700 bg-brand-50 text-brand-900 shadow-sm dark:border-brand-400 dark:bg-brand-950 dark:text-brand-100'
                    : 'border-ink-100 bg-white text-ink-700 hover:border-ink-200 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100 dark:hover:border-ink-600'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full ${
                    on ? 'bg-brand-700 text-white dark:bg-brand-400 dark:text-ink-950' : 'border-2 border-ink-200 dark:border-ink-600'
                  }`}
                >
                  {on && <CheckIcon className="h-3.5 w-3.5" />}
                </span>
                <Icon className="h-12 w-12 sm:h-14 sm:w-14" />
                <span className="font-semibold">{label}</span>
                <span className="sr-only">{on ? 'Selected' : 'Not selected'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-sm text-ink-500 dark:text-ink-200" aria-live="polite">
        {selected.length === 0 ? 'Pick at least one item to continue.' : `${selected.length} selected`}
      </p>
    </section>
  )
}
