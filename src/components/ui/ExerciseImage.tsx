import { useState } from 'react'
import { imageUrl } from '../../config/dataset.ts'
import type { Exercise } from '../../domain/types.ts'
import { EQUIPMENT_ICONS } from './icons.tsx'

const PlaceholderIcon = EQUIPMENT_ICONS.dumbbell

/**
 * Two-frame demo from the pinned dataset commit (CDN). Falls back to an
 * illustrated placeholder when the exercise has no image (custom) or loading fails.
 */
export function ExerciseImage({ exercise, className = '' }: { exercise: Pick<Exercise, 'name' | 'images' | 'source'>; className?: string }) {
  const [failed, setFailed] = useState(false)
  const [a, b] = exercise.images
  const box = `relative aspect-square shrink-0 overflow-hidden rounded-xl bg-ink-100 dark:bg-ink-700 ${className}`

  if (!a || failed) {
    return (
      <div className={`${box} flex flex-col items-center justify-center gap-1 text-ink-500 dark:text-ink-200`} role="img" aria-label={`No demo image for ${exercise.name}`}>
        <PlaceholderIcon className="h-1/2 w-1/2" />
        <span className="text-[10px] font-medium uppercase tracking-wide">{exercise.source === 'custom' ? 'Custom' : 'No image'}</span>
      </div>
    )
  }
  return (
    <div className={box}>
      <img src={imageUrl(a)} alt={`${exercise.name}: start position`} loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
      {b && <img src={imageUrl(b)} alt="" loading="lazy" onError={() => setFailed(true)} className="frame-b absolute inset-0 h-full w-full object-cover" />}
    </div>
  )
}
