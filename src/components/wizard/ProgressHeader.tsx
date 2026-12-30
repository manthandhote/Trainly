import { CheckIcon } from '../ui/icons.tsx'

const STEPS = ['Equipment', 'Muscles', 'Exercises'] as const

/** 3-step progress header. Completed steps are buttons that jump back. */
export function ProgressHeader({ step, onGo }: { step: 1 | 2 | 3; onGo: (s: 1 | 2 | 3) => void }) {
  return (
    <nav aria-label="Progress" className="w-full">
      <p className="mb-2 text-sm font-medium text-ink-500 dark:text-ink-200 sm:hidden">
        Step {step} of 3: {STEPS[step - 1]}
      </p>
      <ol className="flex items-center gap-2">
        {STEPS.map((label, i) => {
          const n = (i + 1) as 1 | 2 | 3
          const done = n < step
          const current = n === step
          const circle = `flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            done
              ? 'bg-brand-700 text-white dark:bg-brand-400 dark:text-ink-950'
              : current
                ? 'border-2 border-brand-700 text-brand-700 dark:border-brand-400 dark:text-brand-300'
                : 'border-2 border-ink-200 text-ink-500 dark:border-ink-600 dark:text-ink-400'
          }`
          const inner = (
            <>
              <span className={circle}>{done ? <CheckIcon className="h-4 w-4" /> : n}</span>
              <span className={`hidden text-sm font-semibold sm:inline ${current ? 'text-ink-900 dark:text-white' : 'text-ink-500 dark:text-ink-200'}`}>{label}</span>
            </>
          )
          return (
            <li key={label} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={current ? 'step' : undefined}>
              {done ? (
                <button type="button" onClick={() => onGo(n)} className="flex items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500" aria-label={`Back to step ${n}: ${label}`}>
                  {inner}
                </button>
              ) : (
                <span className="flex items-center gap-2">{inner}</span>
              )}
              {i < STEPS.length - 1 && (
                <span aria-hidden="true" className={`h-1 flex-1 rounded-full ${n < step ? 'bg-brand-700 dark:bg-brand-400' : 'bg-ink-200 dark:bg-ink-700'}`} />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
