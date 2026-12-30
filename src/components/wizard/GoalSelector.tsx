import { TRAINING_RULES } from '../../config/trainingRules.ts'
import type { GoalId } from '../../domain/types.ts'

const ORDER: GoalId[] = ['growth', 'strength', 'endurance']

export function GoalSelector({ goal, onChange }: { goal: GoalId; onChange: (g: GoalId) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-200">Goal</legend>
      <div className="grid grid-cols-3 gap-2">
        {ORDER.map((id) => {
          const g = TRAINING_RULES.goals[id]
          const on = goal === id
          return (
            <label
              key={id}
              className={`cursor-pointer rounded-xl border-2 p-2.5 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500 sm:p-3 ${
                on
                  ? 'border-brand-700 bg-brand-50 dark:border-brand-400 dark:bg-brand-950'
                  : 'border-ink-100 bg-white hover:border-ink-200 dark:border-ink-700 dark:bg-ink-800'
              }`}
            >
              <input type="radio" name="goal" className="sr-only" checked={on} onChange={() => onChange(id)} />
              <span className="block text-sm font-semibold sm:text-base">{g.label}</span>
              <span className="block text-xs text-ink-500 dark:text-ink-200">{g.sets} × {g.repsMin}–{g.repsMax}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
