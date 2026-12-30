import type { JSX, ReactNode, SVGProps } from 'react'
import type { EquipmentId } from '../../domain/types.ts'

type P = SVGProps<SVGSVGElement>

function svg(viewBox: string, strokeWidth: number, body: ReactNode) {
  return function Icon(props: P) {
    return (
      <svg
        viewBox={viewBox}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...props}
      >
        {body}
      </svg>
    )
  }
}

// ---- Equipment (48x48) ----
const BodyweightIcon = svg('0 0 48 48', 2.5, <><circle cx="24" cy="9" r="4" /><path d="M24 15v14M12 21l12-4 12 4M24 29l-8 12M24 29l8 12" /></>)
const DumbbellIcon = svg('0 0 48 48', 2.5, <><path d="M13 24h22" /><rect x="8" y="16" width="5" height="16" rx="1.5" /><rect x="35" y="16" width="5" height="16" rx="1.5" /><path d="M4 21v6M44 21v6" /></>)
const BarbellIcon = svg('0 0 48 48', 2.5, <><path d="M4 24h40" /><rect x="10" y="13" width="5" height="22" rx="1.5" /><rect x="33" y="13" width="5" height="22" rx="1.5" /><path d="M17 18v12M31 18v12" /></>)
const KettlebellIcon = svg('0 0 48 48', 2.5, <><path d="M17 17c0-9 14-9 14 0" /><circle cx="24" cy="30" r="12" /><path d="M20 30h8" /></>)
const BandIcon = svg('0 0 48 48', 2.5, <><ellipse cx="24" cy="24" rx="15" ry="8" /><rect x="4" y="18" width="7" height="12" rx="2.5" /><rect x="37" y="18" width="7" height="12" rx="2.5" /></>)
const PlateIcon = svg('0 0 48 48', 2.5, <><circle cx="24" cy="24" r="17" /><circle cx="24" cy="24" r="4" /><circle cx="24" cy="24" r="11" strokeDasharray="3 4" /></>)
const PullupBarIcon = svg('0 0 48 48', 2.5, <><path d="M6 6v36M42 6v36M6 12h36" /><circle cx="24" cy="21" r="3" /><path d="M24 24v10M17 12l7 8 7-8M24 34l-5 8M24 34l5 8" /></>)
const BenchIcon = svg('0 0 48 48', 2.5, <><rect x="5" y="20" width="38" height="7" rx="3" /><path d="M11 27v12M37 27v12M8 39h6M34 39h6" /></>)

export const EQUIPMENT_ICONS: Record<EquipmentId, (p: P) => JSX.Element> = {
  bodyweight: BodyweightIcon,
  dumbbell: DumbbellIcon,
  barbell: BarbellIcon,
  kettlebell: KettlebellIcon,
  band: BandIcon,
  plate: PlateIcon,
  'pullup-bar': PullupBarIcon,
  bench: BenchIcon,
}

// ---- UI (24x24) ----
export const CheckIcon = svg('0 0 24 24', 3, <path d="M5 12.5l4.5 4.5L19 7.5" />)
export const ArrowLeftIcon = svg('0 0 24 24', 2.5, <path d="M19 12H5M11 6l-6 6 6 6" />)
export const ArrowRightIcon = svg('0 0 24 24', 2.5, <path d="M5 12h14M13 6l6 6-6 6" />)
export const ShuffleIcon = svg('0 0 24 24', 2.2, <path d="M3 7h3c5 0 6 10 11 10h4M17 13l4 4-4 4M3 17h3c1.7 0 2.9-1 3.9-2.4M14 9.4C14.8 8.4 15.8 7 17 7h4M17 3l4 4-4 4" />)
export const PickIcon = svg('0 0 24 24', 2.2, <path d="M4 6h12M4 12h8M4 18h6M15 16l2.5 2.5L22 14" />)
export const TrashIcon = svg('0 0 24 24', 2.2, <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />)
export const PlusIcon = svg('0 0 24 24', 2.6, <path d="M12 5v14M5 12h14" />)
export const GripIcon = svg('0 0 24 24', 3, <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />)
export const MoonIcon = svg('0 0 24 24', 2.2, <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />)
export const SunIcon = svg('0 0 24 24', 2.2, <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></>)
export const AlertIcon = svg('0 0 24 24', 2.2, <path d="M12 4l9 16H3L12 4zM12 10v4M12 17h.01" />)
export const InfoIcon = svg('0 0 24 24', 2.2, <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>)
export const BookmarkIcon = svg('0 0 24 24', 2.2, <path d="M6 4h12v17l-6-4-6 4V4z" />)
export const PlayIcon = svg('0 0 24 24', 2.2, <path d="M7 4l13 8-13 8V4z" />)
export const ClockIcon = svg('0 0 24 24', 2.2, <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>)
export const PauseIcon = svg('0 0 24 24', 2.4, <path d="M8 5v14M16 5v14" />)
export const VolumeIcon = svg('0 0 24 24', 2.2, <path d="M4 10v4h4l5 4V6L8 10H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" />)
export const VolumeOffIcon = svg('0 0 24 24', 2.2, <path d="M4 10v4h4l5 4V6L8 10H4zM17 9.5l4 5M21 9.5l-4 5" />)
export const VibrateIcon = svg('0 0 24 24', 2.2, <path d="M8 4h8a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM3 9v6M21 9v6" />)
export const VoiceIcon = svg('0 0 24 24', 2.2, <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 11h.01M12 11h.01M16 11h.01" />)
export const SkipIcon = svg('0 0 24 24', 2.4, <path d="M5 5l9 7-9 7V5zM18 5v14" />)
export const UndoIcon = svg('0 0 24 24', 2.4, <path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12" />)
export const CloseIcon = svg('0 0 24 24', 2.6, <path d="M6 6l12 12M18 6L6 18" />)

/** Original RepPlan mark: a rep loop with an arrowhead and a centre weight. */
export function LogoMark(props: P) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" {...props}>
      <rect width="48" height="48" rx="12" className="fill-brand-700 dark:fill-brand-400" />
      <path d="M33 15a12 12 0 1 0 3 8" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d="M30 10l6 5-7 3z" fill="#ff9b5e" />
      <circle cx="24" cy="24" r="3.5" fill="#ff9b5e" />
    </svg>
  )
}

/** Illustration for empty states: an empty dumbbell rack. */
export function EmptyIllustration(props: P) {
  return (
    <svg viewBox="0 0 160 110" fill="none" aria-hidden="true" focusable="false" {...props}>
      <rect x="14" y="78" width="132" height="8" rx="4" className="fill-ink-200 dark:fill-ink-600" />
      <path d="M30 86v14M130 86v14" className="stroke-ink-200 dark:stroke-ink-600" strokeWidth="6" strokeLinecap="round" />
      <g className="stroke-brand-500" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 9">
        <path d="M44 62h72" />
        <path d="M40 48v28M120 48v28" />
      </g>
      <circle cx="122" cy="26" r="12" className="fill-ember-100 dark:fill-ember-800" />
      <path d="M122 20v8M122 32h.01" className="stroke-ember-600 dark:stroke-ember-400" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
