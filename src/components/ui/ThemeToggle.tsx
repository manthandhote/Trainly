import type { Theme } from '../../hooks/useTheme.ts'
import { MoonIcon, SunIcon } from './icons.tsx'
import { btnSmall } from './styles.ts'

export function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const dark = theme === 'dark'
  return (
    <button type="button" className={btnSmall} onClick={onToggle} aria-pressed={dark} aria-label="Dark mode">
      {dark ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
      <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
    </button>
  )
}
