import { TRAINING_RULES } from '../config/trainingRules.ts'
import type { EquipmentId, Exercise, MuscleId, Requirement } from './types.ts'
import { MUSCLE_IDS } from './muscles.ts'
import type { Override } from '../data/equipmentOverrides.ts'

/** Shape of an entry in free-exercise-db's exercises.json. */
export interface RawExercise {
  id: string
  name: string
  level: 'beginner' | 'intermediate' | 'expert'
  mechanic: 'compound' | 'isolation' | null
  equipment: string | null
  category: string
  primaryMuscles: string[]
  secondaryMuscles: string[]
  instructions: string[]
  images: string[]
}

export type ExclusionKind =
  | 'override' // excluded by hand in equipmentOverrides.ts
  | 'ambiguous' // equipment requirement could not be determined safely
  | 'unsupported-equipment' // needs cable/machine/ball/etc. (not selectable)
  | 'category' // stretching, cardio, plyometrics, ...
  | 'level' // above TRAINING_RULES.maxLevel
  | 'no-muscle' // no recognised primary muscle

export interface Exclusion {
  id: string
  name: string
  kind: ExclusionKind
  reason: string
  equipment: string | null
}

export interface InferredBench {
  id: string
  name: string
  reason: string
}

export interface Catalog {
  exercises: Exercise[]
  exclusions: Exclusion[]
  /** Dataset exercises where "bench" was added to the requirement automatically. */
  inferredBench: InferredBench[]
  /** Overrides that were applied (id → override). */
  appliedOverrides: { id: string; name: string; override: Override }[]
  /** Override ids that match nothing in the dataset (typos). */
  unknownOverrideIds: string[]
}

const BASE_EQUIPMENT: Record<string, EquipmentId> = {
  'body only': 'bodyweight',
  dumbbell: 'dumbbell',
  barbell: 'barbell',
  kettlebells: 'kettlebell',
  bands: 'band',
}

const UNSUPPORTED_EQUIPMENT = new Set([
  'cable',
  'machine',
  'medicine ball',
  'exercise ball',
  'foam roll',
  'e-z curl bar',
])

/**
 * Words in the name/instructions that signal equipment or surfaces the user
 * cannot select. Without an override such exercises are excluded as ambiguous.
 * Deliberately NOT listed because they appear as optional extras or safety
 * advice: rack, spotter/partner, lifting straps, band anchor posts.
 * See "Known limitations" in GAP_REPORT.md.
 */
const AMBIGUOUS_TERMS: { label: string; re: RegExp }[] = [
  { label: 'pull-up/chin-up bar', re: /\b(pull-?up|chin-?up|chinning|overhead|horizontal|high) bar\b|\bhang(ing)? from\b/i },
  { label: 'box', re: /\bbox\b/i },
  { label: 'chair', re: /\bchair\b/i },
  { label: 'step/stairs', re: /\bstep-?ups?\b|\bstairs?\b|\bstep platform\b|\baerobic step\b/i },
  { label: 'platform/block/board', re: /\bplatform\b|\bblock\b|\bboard\b|\bledge\b/i },
  { label: 'wall', re: /\bwall\b/i },
  { label: 'table', re: /\btable\b/i },
  { label: 'cable/machine', re: /\bcables?\b|\bmachine\b|\bpulley\b|\bsled\b|\bsmith\b/i },
  { label: 'ball', re: /\b(swiss|stability|exercise|medicine) ball\b/i },
  { label: 'rings/parallel bars', re: /\brings\b|\bparallel bars?\b|\bdip (bars?|station)\b/i },
  { label: 'rope/pole/suspension trainer', re: /\brope\b|\bpole\b|\bsuspension\b/i },
]

export const RACK_SAFETY_NOTE =
  'Heavy barbell lift: use a rack with safety catches or a spotter. Without one, keep the load light enough to finish every rep, or pick another exercise.'
const RACK_TEXT = /\b(rack|spotter|squat stands?|safety (bars?|pins?|catch(es)?))\b/i
const RACK_LIFT_NAME = /\b(bench press|squat|military press|shoulder press|overhead press|good morning)\b/i

const BENCH_NAME = /\bbench\b|\bincline\b|\bdecline\b|\bpreacher\b/i
const BENCH_TEXT = /\bbench\b/i
const UNILATERAL_NAME = /\b(one|single)[- ](arm|leg|legged|handed)\b|\bunilateral\b/i

const LEVELS = ['beginner', 'intermediate', 'expert'] as const

function isMuscle(m: string): m is MuscleId {
  return (MUSCLE_IDS as string[]).includes(m)
}

function muscles(list: string[]): MuscleId[] {
  return list.filter(isMuscle)
}

function needsRackNote(requires: Requirement, r: RawExercise): boolean {
  if (!requires.some((alt) => alt.includes('barbell'))) return false
  return RACK_LIFT_NAME.test(r.name) || RACK_TEXT.test(r.instructions.join('\n'))
}

export function buildCatalog(
  raw: readonly RawExercise[],
  overrides: Record<string, Override>,
  custom: readonly Exercise[],
): Catalog {
  const exercises: Exercise[] = []
  const exclusions: Exclusion[] = []
  const inferredBench: InferredBench[] = []
  const appliedOverrides: Catalog['appliedOverrides'] = []
  const rawIds = new Set(raw.map((r) => r.id))
  const unknownOverrideIds = Object.keys(overrides).filter((id) => !rawIds.has(id))
  const maxLevel = LEVELS.indexOf(TRAINING_RULES.maxLevel)

  for (const r of raw) {
    const ov = overrides[r.id]
    if (ov) appliedOverrides.push({ id: r.id, name: r.name, override: ov })
    const skip = (kind: ExclusionKind, reason: string) =>
      exclusions.push({ id: r.id, name: r.name, kind, reason, equipment: r.equipment })

    if (ov?.exclude) {
      skip('override', ov.reason)
      continue
    }
    if (!ov && !TRAINING_RULES.allowedCategories.includes(r.category)) {
      skip('category', `category "${r.category}"`)
      continue
    }
    if (LEVELS.indexOf(r.level) > maxLevel) {
      skip('level', `level "${r.level}"`)
      continue
    }
    const primary = ov?.primaryMuscles ?? muscles(r.primaryMuscles)
    if (primary.length === 0) {
      skip('no-muscle', 'no recognised primary muscle')
      continue
    }

    let requires: Requirement
    if (ov?.requires) {
      requires = ov.requires
    } else {
      const eq = r.equipment ?? ''
      if (UNSUPPORTED_EQUIPMENT.has(eq)) {
        skip('unsupported-equipment', `equipment "${eq}"`)
        continue
      }
      const base = BASE_EQUIPMENT[eq]
      if (!base) {
        skip('ambiguous', `equipment "${eq || 'none'}" has no equivalent card and no override`)
        continue
      }
      const text = `${r.name}\n${r.instructions.join('\n')}`
      const hit = AMBIGUOUS_TERMS.find((t) => t.re.test(text))
      if (hit) {
        skip('ambiguous', `mentions ${hit.label}; requirement cannot be determined`)
        continue
      }
      if (BENCH_NAME.test(r.name) || BENCH_TEXT.test(r.instructions.join('\n'))) {
        requires = [[base, 'bench']]
        inferredBench.push({
          id: r.id,
          name: r.name,
          reason: BENCH_NAME.test(r.name) ? 'name mentions bench/incline/decline/preacher' : 'instructions mention a bench',
        })
      } else {
        requires = [[base]]
      }
    }

    exercises.push({
      id: r.id,
      name: r.name,
      primaryMuscles: primary,
      secondaryMuscles: ov?.secondaryMuscles ?? muscles(r.secondaryMuscles),
      requires,
      mechanic: ov?.mechanic ?? r.mechanic ?? 'isolation',
      unilateral: ov?.unilateral ?? UNILATERAL_NAME.test(r.name),
      level: r.level,
      instructions: r.instructions,
      images: r.images,
      source: 'dataset',
      ...(needsRackNote(requires, r) ? { safetyNote: RACK_SAFETY_NOTE } : {}),
    })
  }

  exercises.push(...custom)
  return { exercises, exclusions, inferredBench, appliedOverrides, unknownOverrideIds }
}
