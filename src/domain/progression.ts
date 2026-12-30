export type Progression =
  | { kind: 'increase-load'; message: string; nextWeightKg?: number }
  | { kind: 'harder-variation'; message: string }

/**
 * When every planned set reached the top of the rep range, suggest progress:
 * more load if load can be added, otherwise a harder variation.
 * Sets without logged reps are passed as `undefined` and block the suggestion
 * (we never assume reps the user did not record).
 */
export function suggestProgression(input: {
  plannedSets: number
  repsMax: number
  completedReps: readonly (number | undefined)[]
  loadable: boolean
  /** Heaviest weight logged this session, used to suggest the next weight. */
  lastWeightKg?: number
  incrementKg?: number
}): Progression | null {
  const { plannedSets, repsMax, completedReps, loadable, lastWeightKg, incrementKg } = input
  if (completedReps.length < plannedSets) return null
  if (!completedReps.slice(0, plannedSets).every((r) => r !== undefined && r >= repsMax)) return null
  if (!loadable) {
    return { kind: 'harder-variation', message: 'You hit the top of the range on every set. Try a harder variation next time.' }
  }
  if (lastWeightKg !== undefined && lastWeightKg > 0 && incrementKg) {
    const nextWeightKg = Math.round((lastWeightKg + incrementKg) * 10) / 10
    return {
      kind: 'increase-load',
      nextWeightKg,
      message: `You hit the top of the range on every set at ${lastWeightKg} kg. Try about ${nextWeightKg} kg next time.`,
    }
  }
  return { kind: 'increase-load', message: 'You hit the top of the range on every set. Add a little load next time.' }
}
