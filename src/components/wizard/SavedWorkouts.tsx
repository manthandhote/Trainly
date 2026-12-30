import { BookmarkIcon } from '../ui/icons.tsx'
import type { SavedWorkout } from '../../state/storage.ts'
import { btnSmall, btnSmallDanger, card } from '../ui/styles.ts'

export function SavedWorkouts({
  list,
  onLoad,
  onDelete,
}: {
  list: readonly SavedWorkout[]
  onLoad: (w: SavedWorkout) => void
  onDelete: (w: SavedWorkout) => void
}) {
  if (list.length === 0) return null
  return (
    <section aria-labelledby="saved-title" className="mt-8">
      <h2 id="saved-title" className="flex items-center gap-2 text-lg font-bold"><BookmarkIcon className="h-5 w-5" /> Saved workouts</h2>
      <ul className="mt-3 space-y-2">
        {list.map((w) => (
          <li key={w.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-3`}>
            <div className="min-w-0">
              <p className="truncate font-semibold">{w.name}</p>
              <p className="text-sm text-ink-500 dark:text-ink-200">{w.data.items.length} exercises · {new Date(w.savedAt).toLocaleDateString()}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" className={btnSmall} onClick={() => onLoad(w)}>Open</button>
              <button
                type="button"
                className={btnSmallDanger}
                onClick={() => { if (window.confirm(`Delete "${w.name}"?`)) onDelete(w) }}
                aria-label={`Delete saved workout ${w.name}`}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
