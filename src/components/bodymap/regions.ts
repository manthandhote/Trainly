/**
 * Original body-map artwork. All coordinates are in a 200 x 430 box with the
 * body centred on x = 100. Paths are drawn for the right half of the screen
 * (x >= 100); `mirror` regions are drawn a second time flipped, so clicking
 * either side selects the same muscle (its pair).
 *
 * Calves exist only in the BACK view (the muscle is on the back of the lower
 * leg). The front view draws the shin as a plain, non-interactive shape.
 */
import type { MuscleId } from '../../domain/types.ts'

export type MapView = 'front' | 'back'

export interface Region {
  muscle: MuscleId
  /** Right-half paths. */
  paths: string[]
  /** Also draw a mirrored copy on the other half. */
  mirror: boolean
}

export const VIEW_BOX = '0 0 200 430'
export const MIRROR_TRANSFORM = 'translate(200 0) scale(-1 1)'

/** Non-interactive silhouette (right half, mirrored) plus the head. */
export const SILHOUETTE = {
  head: { cx: 100, cy: 26, rx: 15, ry: 18 },
  half: [
    // torso
    'M100 54 L112 56 Q142 58 153 70 Q157 80 152 94 L143 106 L136 150 Q133 174 137 198 L134 216 L100 224 Z',
    // arm
    'M146 66 Q167 64 171 86 L172 142 Q174 150 172 156 L176 208 Q176 218 166 218 Q156 218 156 208 L152 158 L147 124 L142 98 Z',
    // leg + foot
    'M103 214 L148 214 Q156 262 146 306 Q150 332 145 362 L143 398 Q144 420 128 420 L112 420 Q106 414 110 400 L109 364 Q106 332 110 308 Q104 262 103 214 Z',
  ],
}

/** Front view only: the shin is NOT calves. Drawn neutral, never selectable. */
export const FRONT_SHIN = 'M113 322 Q127 318 141 322 Q143 354 139 392 L119 392 Q113 356 113 322 Z'

const absCell = (y: number) => `M103 ${y} h17 a4 4 0 0 1 4 4 v12 a4 4 0 0 1 -4 4 h-17 z`

const NECK = 'M91 42 L109 42 L112 58 L88 58 Z'
const DELT = 'M142 68 Q160 62 170 80 Q172 96 164 104 L146 96 Q140 82 142 68 Z'
const ARM_UPPER = 'M150 104 L165 106 Q169 122 164 138 L152 138 Q147 120 150 104 Z'
const FOREARM = 'M153 144 L168 144 Q174 172 173 204 L160 206 Q156 178 153 144 Z'

/** Order matters for tapping: narrow muscles come AFTER the wider neighbour they touch. */
export const FRONT_REGIONS: Region[] = [
  { muscle: 'neck', paths: [NECK], mirror: false },
  { muscle: 'chest', paths: ['M103 68 Q126 62 146 72 Q148 90 138 100 Q120 106 103 98 Z'], mirror: true },
  { muscle: 'abdominals', paths: [108, 130, 152, 174].map(absCell), mirror: true },
  { muscle: 'shoulders', paths: [DELT], mirror: true },
  { muscle: 'biceps', paths: [ARM_UPPER], mirror: true },
  { muscle: 'forearms', paths: [FOREARM], mirror: true },
  { muscle: 'quadriceps', paths: ['M116 224 Q132 220 141 234 Q148 266 140 303 L121 305 Q115 268 116 224 Z'], mirror: true },
  { muscle: 'adductors', paths: ['M105 228 L114 226 Q116 262 118 298 L111 300 Q104 266 105 228 Z'], mirror: true },
]

export const BACK_REGIONS: Region[] = [
  { muscle: 'neck', paths: [NECK], mirror: false },
  { muscle: 'traps', paths: ['M101 54 Q118 56 140 66 Q148 72 146 76 L124 92 L101 112 Z'], mirror: true },
  { muscle: 'middle back', paths: ['M101 114 L124 96 Q121 122 114 148 L101 150 Z'], mirror: true },
  { muscle: 'lats', paths: ['M128 98 L143 102 Q140 134 135 168 L120 170 Q116 156 119 144 Q126 124 128 98 Z'], mirror: true },
  { muscle: 'lower back', paths: ['M101 154 L115 153 Q119 170 117 190 L101 196 Z'], mirror: true },
  { muscle: 'shoulders', paths: [DELT], mirror: true },
  { muscle: 'triceps', paths: [ARM_UPPER], mirror: true },
  { muscle: 'forearms', paths: [FOREARM], mirror: true },
  { muscle: 'abductors', paths: ['M137 186 Q151 190 152 206 Q146 214 140 208 Q136 198 137 186 Z'], mirror: true },
  { muscle: 'glutes', paths: ['M101 198 Q126 190 142 206 Q150 224 140 240 Q120 248 101 240 Z'], mirror: true },
  { muscle: 'hamstrings', paths: ['M105 246 Q126 248 144 242 Q151 270 143 302 L108 304 Q102 276 105 246 Z'], mirror: true },
  { muscle: 'calves', paths: ['M112 318 Q126 312 142 318 Q147 344 138 380 L118 382 Q108 350 112 318 Z'], mirror: true },
]

export const REGIONS: Record<MapView, Region[]> = { front: FRONT_REGIONS, back: BACK_REGIONS }
