import { useId, useState, type KeyboardEvent } from 'react'
import type { MuscleCoverage } from '../../domain/coverage.ts'
import { muscleLabel } from '../../domain/muscles.ts'
import type { MuscleId } from '../../domain/types.ts'
import { coverageText } from '../wizard/EquipmentHint.tsx'
import { MIRROR_TRANSFORM, REGIONS, SILHOUETTE, FRONT_SHIN, VIEW_BOX, type MapView, type Region } from './regions.ts'

const BASE = 'fill-ink-100 stroke-ink-200 dark:fill-ink-700 dark:stroke-ink-600'

function stateClass(selected: boolean, none: boolean, hatch: string): { cls: string; fill?: string } {
  if (none) {
    return {
      fill: `url(#${hatch})`,
      cls: selected
        ? 'stroke-brand-700 dark:stroke-brand-300 [stroke-width:3]'
        : 'stroke-ember-600 dark:stroke-ember-400 [stroke-dasharray:3_2] [stroke-width:1.5]',
    }
  }
  return {
    cls: selected
      ? 'fill-brand-500 stroke-brand-900 dark:fill-brand-400 dark:stroke-brand-50 [stroke-width:2.5]'
      : 'fill-ink-200 stroke-ink-500 dark:fill-ink-500 dark:stroke-ink-200 [stroke-width:1]',
  }
}

function Figure({
  view,
  selected,
  coverage,
  onToggle,
  onActive,
}: {
  view: MapView
  selected: readonly MuscleId[]
  coverage: ReadonlyMap<MuscleId, MuscleCoverage>
  onToggle: (m: MuscleId) => void
  onActive: (m: MuscleId | null) => void
}) {
  const uid = useId().replace(/:/g, '')
  const hatch = `hatch-${uid}`

  const key = (m: MuscleId) => (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onToggle(m)
    }
  }

  const region = (r: Region) => {
    const c = coverage.get(r.muscle)
    const on = selected.includes(r.muscle)
    const none = c ? c.count === 0 : false
    const { cls, fill } = stateClass(on, none, hatch)
    const cov = c ? coverageText(c).text : ''
    const label = `${muscleLabel(r.muscle)}, ${cov}`
    return (
      <g
        key={r.muscle}
        className="muscle"
        data-muscle={r.muscle}
        data-state={none ? 'none' : on ? 'selected' : 'idle'}
        role="checkbox"
        aria-checked={on}
        aria-label={label}
        tabIndex={0}
        onClick={() => { onActive(r.muscle); onToggle(r.muscle) }}
        onKeyDown={key(r.muscle)}
        onMouseEnter={() => onActive(r.muscle)}
        onMouseLeave={() => onActive(null)}
        onFocus={() => onActive(r.muscle)}
        onBlur={() => onActive(null)}
      >
        <title>{label}</title>
        {/* Invisible, wider outlines: extra tap area for narrow muscles. */}
        {r.paths.map((d, i) => (
          <path key={`ha${i}`} d={d} data-hit="" fill="transparent" stroke="transparent" style={{ strokeWidth: 14 }} strokeLinejoin="round" />
        ))}
        {r.mirror && r.paths.map((d, i) => (
          <path key={`hb${i}`} d={d} data-hit="" transform={MIRROR_TRANSFORM} fill="transparent" stroke="transparent" style={{ strokeWidth: 14 }} strokeLinejoin="round" />
        ))}
        {r.paths.map((d, i) => (
          <path key={`a${i}`} d={d} fill={fill} className={cls} strokeLinejoin="round" />
        ))}
        {r.mirror && r.paths.map((d, i) => (
          <path key={`b${i}`} d={d} transform={MIRROR_TRANSFORM} fill={fill} className={cls} strokeLinejoin="round" />
        ))}
      </g>
    )
  }

  return (
    <svg
      viewBox={VIEW_BOX}
      role="group"
      aria-label={`Body map, ${view} view`}
      data-view={view}
      className="mx-auto h-auto w-full max-w-[17rem] max-sm:max-w-[21rem]"
    >
      <defs>
        <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" className="fill-ink-100 dark:fill-ink-700" />
          <line x1="0" y1="0" x2="0" y2="6" strokeWidth="2" className="stroke-ember-500" />
        </pattern>
      </defs>
      <g aria-hidden="true" className={BASE} strokeWidth="1.5">
        <ellipse {...SILHOUETTE.head} />
        {SILHOUETTE.half.map((d, i) => <path key={`s${i}`} d={d} />)}
        {SILHOUETTE.half.map((d, i) => <path key={`m${i}`} d={d} transform={MIRROR_TRANSFORM} />)}
        {view === 'front' && (
          <g data-part="shin">
            <path d={FRONT_SHIN} />
            <path d={FRONT_SHIN} transform={MIRROR_TRANSFORM} />
          </g>
        )}
      </g>
      {REGIONS[view].map(region)}
    </svg>
  )
}

/**
 * Clickable body map, front and back. Controlled: selection and coverage come
 * from the parent, so the map and the checkbox list always agree. A muscle's
 * left and right sides are one control.
 */
export function BodyMap({
  selected,
  coverage,
  onToggle,
}: {
  selected: readonly MuscleId[]
  coverage: ReadonlyMap<MuscleId, MuscleCoverage>
  onToggle: (m: MuscleId) => void
}) {
  const [side, setSide] = useState<MapView>('front')
  const [active, setActive] = useState<MuscleId | null>(null)
  const c = active ? coverage.get(active) : undefined
  const cov = c ? coverageText(c) : null

  const tab = (v: MapView, label: string) => (
    <button
      type="button"
      aria-pressed={side === v}
      onClick={() => setSide(v)}
      className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
        side === v ? 'bg-brand-700 text-white dark:bg-brand-400 dark:text-ink-950' : 'text-ink-700 dark:text-ink-100'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div data-testid="body-map" className="rounded-2xl border border-ink-100 bg-white p-4 dark:border-ink-700 dark:bg-ink-800">
      <div className="mb-3 flex gap-1 rounded-xl bg-ink-100 p-1 dark:bg-ink-700 sm:hidden" role="group" aria-label="Body side">
        {tab('front', 'Front')}
        {tab('back', 'Back')}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {(['front', 'back'] as const).map((v) => (
          <div key={v} className={`${side === v ? '' : 'hidden'} sm:block`}>
            <p className="mb-1 hidden text-center text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-200 sm:block">{v}</p>
            <Figure view={v} selected={selected} coverage={coverage} onToggle={onToggle} onActive={setActive} />
          </div>
        ))}
      </div>

      <p
        data-testid="map-caption"
        aria-live="polite"
        className={`mt-3 min-h-12 rounded-lg px-3 py-2 text-center text-sm ${cov && cov.kind !== 'ok' ? 'bg-ember-100 text-ember-800 dark:bg-ember-800/30 dark:text-ember-100' : 'bg-ink-50 text-ink-700 dark:bg-ink-900 dark:text-ink-100'}`}
      >
        {active && cov ? (
          <>
            <strong>{muscleLabel(active)}</strong>: {cov.text}
            {selected.includes(active) ? ' (selected)' : ''}
          </>
        ) : (
          'Tap or click a muscle to select it. Both sides are selected together.'
        )}
      </p>

      <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-600 dark:text-ink-200">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm bg-brand-500" />Selected</li>
        <li className="flex items-center gap-1.5">
          <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3"><rect width="12" height="12" rx="2" fill="none" className="stroke-ember-600" strokeDasharray="2 1.5" strokeWidth="1.5" /></svg>
          Hatched: no exercises for your equipment
        </li>
        <li>Calves are on the back view</li>
      </ul>
    </div>
  )
}
