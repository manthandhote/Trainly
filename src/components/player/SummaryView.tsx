import { useMemo } from 'react'
import { muscleLabel } from '../../domain/muscles.ts'
import { summarize, type PlayerSession } from '../../domain/player.ts'
import type { CompletedSet, MuscleId } from '../../domain/types.ts'
import { WeeklyPanel } from '../wizard/WeeklyPanel.tsx'
import { clock } from '../wizard/format.ts'
import { CheckIcon, InfoIcon } from '../ui/icons.tsx'
import { card } from '../ui/styles.ts'

export function SummaryView({ session, completed, beginner, onBeginner }: {
  session: PlayerSession
  completed: readonly CompletedSet[]
  beginner: boolean
  onBeginner: (b: boolean) => void
}) {
  const end = session.endedAt ?? Date.now()
  const sum = useMemo(() => summarize(session, end), [session, end])
  const muscles = useMemo(() => {
    const set = new Set<MuscleId>(session.items.map((i) => i.muscle))
    for (const m of Object.keys(sum.setsByMuscle) as MuscleId[]) set.add(m)
    return [...set]
  }, [session.items, sum.setsByMuscle])
  const stat = 'rounded-xl bg-ink-50 p-3 text-center dark:bg-ink-900'

  return (
    <section aria-labelledby="summary-title" className="space-y-5">
      <div>
        <h2 id="summary-title" className="text-2xl font-extrabold">{sum.endedEarly ? 'Workout ended early' : 'Workout complete'}</h2>
        {sum.endedEarly && <p className="mt-1 text-ink-600 dark:text-ink-200">The {sum.setsDone} {sum.setsDone === 1 ? 'set' : 'sets'} you finished {sum.setsDone === 1 ? 'was' : 'were'} kept.</p>}
      </div>

      <dl className="grid grid-cols-3 gap-3" data-testid="summary-stats">
        <div className={stat}><dt className="text-xs font-medium uppercase tracking-wide text-ink-500 dark:text-ink-200">Duration</dt><dd className="text-2xl font-extrabold tabular-nums" data-testid="sum-duration">{clock(sum.durationMs / 1000)}</dd></div>
        <div className={stat}><dt className="text-xs font-medium uppercase tracking-wide text-ink-500 dark:text-ink-200">Sets</dt><dd className="text-2xl font-extrabold tabular-nums" data-testid="sum-sets">{sum.setsDone}<span className="text-base font-semibold text-ink-500 dark:text-ink-200"> / {sum.setsPlanned}</span></dd></div>
        <div className={stat}><dt className="text-xs font-medium uppercase tracking-wide text-ink-500 dark:text-ink-200">Total reps</dt><dd className="text-2xl font-extrabold tabular-nums" data-testid="sum-reps">{sum.totalReps}</dd></div>
      </dl>
      {sum.setsWithReps < sum.setsDone && (
        <p className="-mt-2 flex items-start gap-2 text-sm text-ink-600 dark:text-ink-200"><InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />Reps were logged for {sum.setsWithReps} of {sum.setsDone} sets, so the total only counts those. Single-arm and single-leg reps count both sides.</p>
      )}

      {sum.progressions.length > 0 && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-800 dark:bg-brand-950" data-testid="progressions">
          <h3 className="font-bold">Progress next time</h3>
          <ul className="mt-2 space-y-2">
            {sum.progressions.map((p) => (
              <li key={p.name} className="text-sm"><strong>{p.name}:</strong> {p.progression.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className={`${card} p-4`}>
        <h3 className="font-bold">Sets this workout, by muscle</h3>
        {Object.keys(sum.setsByMuscle).length === 0 ? (
          <p className="mt-2 text-sm text-ink-600 dark:text-ink-200">No sets were completed.</p>
        ) : (
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {(Object.entries(sum.setsByMuscle) as [MuscleId, number][]).map(([m, n]) => (
              <li key={m} className="flex justify-between" data-testid={`muscle-sets-${m}`}><span>{muscleLabel(m)}</span><strong className="tabular-nums">{n}</strong></li>
            ))}
          </ul>
        )}
      </div>

      <div className={`${card} p-4`}>
        <h3 className="font-bold">Exercises</h3>
        <ul className="mt-2 divide-y divide-ink-100 dark:divide-ink-700">
          {sum.exercises.map((e) => (
            <li key={e.index} className="flex items-start justify-between gap-3 py-2 text-sm">
              <div>
                <p className="font-medium">{e.item.name}</p>
                <p className="text-ink-600 dark:text-ink-200">
                  {e.setsDone} of {e.setsPlanned} sets
                  {e.timed ? (e.totalSec > 0 && <> · {e.totalSec} s held</>) : e.setsWithReps > 0 && <> · {e.totalReps} reps</>}
                  {e.topWeightKg !== undefined && <> · up to {e.topWeightKg} kg</>}
                </p>
              </div>
              {e.skipped ? <span className="shrink-0 rounded-full bg-ink-100 px-2 py-0.5 text-xs font-medium dark:bg-ink-700">Skipped</span>
                : e.setsDone === e.setsPlanned ? <CheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand-700 dark:text-brand-400" aria-label="Completed" /> : null}
            </li>
          ))}
        </ul>
      </div>

      <WeeklyPanel muscles={muscles} completed={completed} beginner={beginner} onBeginner={onBeginner} now={end} />
    </section>
  )
}
