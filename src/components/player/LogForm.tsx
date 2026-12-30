import { useState } from 'react'
import { TRAINING_RULES } from '../../config/trainingRules.ts'
import type { PlayerItem } from '../../domain/player.ts'
import { CheckIcon } from '../ui/icons.tsx'
import { btnPrimary, btnSmall } from '../ui/styles.ts'

const num = (v: string): number | undefined => {
  const n = parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/**
 * Optional log for the set just finished. Starts from `initial` (what was
 * already logged, else last session / target). Nothing is stored until Save, so
 * ignoring the form never invents reps.
 */
export function LogForm({ item, setNumber, initial, logged, counted = false, onSave }: {
  item: PlayerItem
  setNumber: number
  initial: { reps: number; weightKg?: number }
  logged: boolean
  /** Reps came from the player's counter. */
  counted?: boolean
  onSave: (v: { reps?: number; weightKg?: number }) => void
}) {
  const [reps, setReps] = useState(String(initial.reps))
  const [weight, setWeight] = useState(initial.weightKg !== undefined ? String(initial.weightKg) : '')
  const [saved, setSaved] = useState(logged)
  const step = (v: string, d: number, set: (s: string) => void, fallback = 0) => {
    const n = (num(v) ?? fallback) + d
    set(String(Math.max(0, Math.round(n * 10) / 10)))
    setSaved(false)
  }
  const inputCls = 'w-20 rounded-lg border border-ink-200 bg-white px-2 py-2 text-center text-lg font-semibold tabular-nums dark:border-ink-600 dark:bg-ink-900'
  return (
    <form
      aria-label={`Log set ${setNumber}`}
      className="rounded-2xl border border-ink-100 bg-white p-4 dark:border-ink-700 dark:bg-ink-800"
      onSubmit={(e) => { e.preventDefault(); onSave({ reps: num(reps), weightKg: item.loadable ? num(weight) : undefined }); setSaved(true) }}
    >
      <h3 className="font-bold">Log set {setNumber} <span className="text-sm font-normal text-ink-500 dark:text-ink-200">(optional)</span></h3>
      {counted && <p className="mt-1 text-sm text-ink-600 dark:text-ink-200">Reps filled in from your count. Correct them if needed.</p>}
      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <label htmlFor="log-reps" className="block text-sm font-medium">{item.unilateral ? 'Reps per side' : 'Reps'}</label>
          <div className="mt-1 flex items-center gap-1">
            <button type="button" className={btnSmall} aria-label="Fewer reps" onClick={() => step(reps, -1, setReps, initial.reps)}>−</button>
            <input id="log-reps" inputMode="numeric" className={inputCls} value={reps} onChange={(e) => { setReps(e.target.value); setSaved(false) }} />
            <button type="button" className={btnSmall} aria-label="More reps" onClick={() => step(reps, 1, setReps, initial.reps)}>+</button>
          </div>
        </div>
        {item.loadable && (
          <div>
            <label htmlFor="log-weight" className="block text-sm font-medium">Weight (kg)</label>
            <div className="mt-1 flex items-center gap-1">
              <button type="button" className={btnSmall} aria-label="Less weight" onClick={() => step(weight, -TRAINING_RULES.progression.loadIncrementKg, setWeight)}>−</button>
              <input id="log-weight" inputMode="decimal" className={inputCls} value={weight} placeholder="–" onChange={(e) => { setWeight(e.target.value); setSaved(false) }} />
              <button type="button" className={btnSmall} aria-label="More weight" onClick={() => step(weight, TRAINING_RULES.progression.loadIncrementKg, setWeight)}>+</button>
            </div>
          </div>
        )}
        <button type="submit" className={`${btnPrimary} !px-4 !py-2`}>
          {saved ? <><CheckIcon className="h-4 w-4" /> Saved</> : 'Save'}
        </button>
      </div>
    </form>
  )
}
