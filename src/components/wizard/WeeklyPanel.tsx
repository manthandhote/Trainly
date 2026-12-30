import { TRAINING_RULES } from '../../config/trainingRules.ts'
import { muscleLabel } from '../../domain/muscles.ts'
import { weeklySummary } from '../../domain/volume.ts'
import type { CompletedSet, MuscleId, Workout } from '../../domain/types.ts'

/** Muscles and planned sets of a workout, in the shape the panel needs. */
export function plannedFromWorkout(workout: Workout): { muscles: MuscleId[]; planned: Partial<Record<MuscleId, number>> } {
  const muscles: MuscleId[] = [...new Set(workout.items.map((i) => i.muscle))]
  const planned: Partial<Record<MuscleId, number>> = {}
  for (const m of muscles) {
    planned[m] = workout.items.filter((i) => i.exercise.primaryMuscles.includes(m)).reduce((n, i) => n + i.prescription.sets, 0)
  }
  return { muscles, planned }
}

/**
 * Weekly sets per muscle: completed sets from the player in the last 7 days,
 * plus the sets this session would add. Saved-but-unfinished workouts do not count.
 */
export function WeeklyPanel({
  muscles,
  planned: plannedSets = {},
  completed,
  beginner,
  onBeginner,
  now = Date.now(),
}: {
  muscles: readonly MuscleId[]
  /** Sets this session would still add; omit after a workout is finished. */
  planned?: Partial<Record<MuscleId, number>>
  completed: readonly CompletedSet[]
  beginner: boolean
  onBeginner: (b: boolean) => void
  now?: number
}) {
  if (muscles.length === 0) return null
  const s = weeklySummary(completed, muscles, now, { beginner })
  const planned = (m: MuscleId) => plannedSets[m] ?? 0

  return (
    <section aria-labelledby="weekly-title" className="rounded-2xl border border-ink-100 bg-white p-4 dark:border-ink-700 dark:bg-ink-800">
      <h3 id="weekly-title" className="font-bold">Weekly sets</h3>
      <p className="text-sm text-ink-500 dark:text-ink-200">
        Target about {s.muscles[0].target}+ per muscle, over at least {TRAINING_RULES.weekly.minTrainingDays} days. Only sets you finished in the workout player count.
      </p>
      <ul className="mt-3 space-y-3">
        {s.muscles.map((m) => {
          const add = planned(m.muscle)
          const pct = (n: number) => `${Math.min(100, (n / m.target) * 100)}%`
          return (
            <li key={m.muscle}>
              <div className="flex justify-between text-sm">
                <span className="font-medium">{muscleLabel(m.muscle)}</span>
                <span className="text-ink-600 dark:text-ink-200">{m.sets} done{add > 0 ? ` + ${add} planned` : ''} / {m.target}</span>
              </div>
              <div
                className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-700"
                role="meter"
                aria-label={`${muscleLabel(m.muscle)} weekly sets`}
                aria-valuemin={0}
                aria-valuemax={m.target}
                aria-valuenow={Math.min(m.sets + add, m.target)}
                aria-valuetext={`${m.sets} done, ${add} planned, target ${m.target}`}
              >
                <span className="bg-brand-700 dark:bg-brand-400" style={{ width: pct(m.sets) }} />
                <span className="bg-brand-300 dark:bg-brand-700" style={{ width: pct(Math.min(add, m.target - m.sets)) }} />
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-sm">
        Training days this week: <strong>{s.days}</strong> of {s.minDays}
        {s.daysMet ? ' ✓' : ''}
      </p>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={beginner} onChange={(e) => onBeginner(e.target.checked)} className="h-4 w-4 accent-brand-700" />
        I am a beginner (lower target of {TRAINING_RULES.weekly.beginnerTargetSetsPerMuscle} sets)
      </label>
    </section>
  )
}
