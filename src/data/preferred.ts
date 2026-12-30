/**
 * Preferred exercises per muscle, highest priority first (ids are dataset ids
 * or custom ids). Entries are used only when their equipment is satisfied.
 * `asked` is the name as written in the brief, for the gap report.
 * Other muscles fall back to filtering the dataset by primary muscle.
 */
import type { EquipmentId, MuscleId } from '../domain/types.ts'

export interface PreferredEntry {
  id: string
  asked: string
}

export const PREFERRED: Partial<Record<MuscleId, PreferredEntry[]>> = {
  chest: [
    { id: 'Pushups', asked: 'push-up' },
    { id: 'Dumbbell_Floor_Press', asked: 'dumbbell floor press' },
    { id: 'custom-dumbbell-floor-fly', asked: 'dumbbell floor fly' },
    { id: 'Decline_Push-Up', asked: 'decline push-up (Bench selected)' },
    { id: 'Dumbbell_Bench_Press', asked: 'dumbbell bench press (Bench)' },
    { id: 'Incline_Dumbbell_Press', asked: 'incline press (Bench)' },
    { id: 'Dumbbell_Flyes', asked: 'bench dumbbell flyes (Bench)' },
  ],
  biceps: [
    { id: 'Chin-Up', asked: 'chin-up (pull-up bar)' },
    { id: 'Concentration_Curls', asked: 'dumbbell concentration curl' },
    { id: 'Dumbbell_Bicep_Curl', asked: 'dumbbell curl' },
    { id: 'Hammer_Curls', asked: 'hammer curl' },
  ],
  calves: [
    { id: 'custom-single-leg-standing-calf-raise', asked: 'single-leg standing calf raise' },
    { id: 'custom-standing-calf-raise-bodyweight', asked: 'standing calf raise (bodyweight)' },
    { id: 'Standing_Dumbbell_Calf_Raise', asked: 'two-leg standing calf raise (dumbbell)' },
    // Seated raises are secondary.
    { id: 'Dumbbell_Seated_One-Leg_Calf_Raise', asked: 'seated calf raise (dumbbell, any sturdy chair; secondary)' },
  ],
}

/** Used instead of PREFERRED for a muscle when all listed equipment is selected. */
export const PREFERRED_WHEN: {
  equipment: EquipmentId[]
  preferred: Partial<Record<MuscleId, PreferredEntry[]>>
}[] = [
  {
    equipment: ['bench'],
    preferred: {
      chest: [
        { id: 'Dumbbell_Bench_Press', asked: 'dumbbell bench press' },
        { id: 'Incline_Dumbbell_Press', asked: 'incline dumbbell press' },
        { id: 'Pushups', asked: 'push-up' },
        { id: 'Dumbbell_Floor_Press', asked: 'dumbbell floor press' },
        { id: 'custom-dumbbell-floor-fly', asked: 'dumbbell floor fly' },
        { id: 'Decline_Push-Up', asked: 'decline push-up' },
        { id: 'Dumbbell_Flyes', asked: 'bench dumbbell flyes' },
      ],
    },
  },
]
