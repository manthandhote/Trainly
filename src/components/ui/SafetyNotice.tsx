import { InfoIcon } from './icons.tsx'

export function SafetyNotice() {
  return (
    <p className="flex items-start gap-2 text-sm text-ink-600 dark:text-ink-200">
      <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        General guidance, not medical advice. Stop if you feel pain.
      </span>
    </p>
  )
}
