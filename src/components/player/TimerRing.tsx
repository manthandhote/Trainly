import { countdownText } from '../wizard/format.ts'

/** Circular countdown. The number is text so screen readers and tests can read it. */
export function TimerRing({ remainingMs, totalMs, warn, label, paused }: { remainingMs: number; totalMs: number; warn: boolean; label: string; paused: boolean }) {
  const r = 54
  const c = 2 * Math.PI * r
  const frac = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0
  return (
    <div className="relative mx-auto h-56 w-56 sm:h-64 sm:w-64">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="8" className="stroke-ink-100 dark:stroke-ink-700" />
        <circle
          cx="60" cy="60" r={r} fill="none" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
          className={warn ? 'stroke-ember-500' : 'stroke-brand-600 dark:stroke-brand-400'}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span role="timer" aria-live="off" aria-label={`${label}: ${countdownText(remainingMs)} remaining`} data-testid="countdown" className={`text-5xl font-extrabold tabular-nums sm:text-6xl ${warn ? 'text-ember-600 dark:text-ember-400' : ''}`}>
          {countdownText(remainingMs)}
        </span>
        <span className="mt-1 text-sm font-medium uppercase tracking-wide text-ink-500 dark:text-ink-200">{paused ? 'Paused' : label}</span>
      </div>
    </div>
  )
}
