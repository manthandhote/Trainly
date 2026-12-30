/**
 * Hand-written exercises that are real but missing from the dataset.
 * This is a deliberate exception to "do not invent exercises" and is
 * flagged "custom" in the UI. They have no demo image (placeholder shown).
 * Listed in GAP_REPORT.md for review.
 */
import type { Exercise } from '../domain/types.ts'

export const CUSTOM_EXERCISES: Exercise[] = [
  {
    id: 'custom-standing-calf-raise-bodyweight',
    name: 'Standing Calf Raise (Bodyweight)',
    primaryMuscles: ['calves'],
    secondaryMuscles: [],
    requires: [['bodyweight']],
    mechanic: 'isolation',
    unilateral: false,
    level: 'beginner',
    instructions: [
      'Stand tall with feet hip-width apart, toes forward. Hold a wall or rail for balance if needed.',
      'Rise onto the balls of your feet as high as you can, squeezing your calves at the top.',
      'Lower slowly until your heels are below or level with the floor if on a step, or flat on the floor.',
      'Pause for a second in the bottom stretch, then repeat.',
    ],
    images: [],
    source: 'custom',
  },
  {
    id: 'custom-single-leg-standing-calf-raise',
    name: 'Single-Leg Standing Calf Raise',
    primaryMuscles: ['calves'],
    secondaryMuscles: [],
    // Bodyweight, or loaded with one dumbbell held in the working-side hand.
    requires: [['bodyweight'], ['dumbbell']],
    mechanic: 'isolation',
    unilateral: true,
    level: 'beginner',
    instructions: [
      'Stand on one foot, other foot lifted behind you. Hold a wall for balance; optionally hold a dumbbell in the hand on the working side.',
      'Rise onto the ball of your foot as high as you can and squeeze the calf.',
      'Lower slowly into the bottom stretch and pause for a second.',
      'Finish all reps, then switch legs.',
    ],
    images: [],
    source: 'custom',
  },
  {
    id: 'custom-dumbbell-floor-fly',
    name: 'Dumbbell Floor Fly',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['shoulders'],
    requires: [['dumbbell']],
    mechanic: 'isolation',
    unilateral: false,
    level: 'beginner',
    instructions: [
      'Lie on your back on the floor, knees bent, a dumbbell in each hand pressed above your chest, palms facing each other.',
      'With a slight bend in your elbows, lower the weights out to the sides in a wide arc until your upper arms touch the floor.',
      'Pause briefly, then squeeze your chest to bring the dumbbells back together above you along the same arc.',
      'Use lighter weights than for a press.',
    ],
    images: [],
    source: 'custom',
  },
]
