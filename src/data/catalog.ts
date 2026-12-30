import raw from './exercises.json' with { type: 'json' }
import { buildCatalog, type RawExercise } from '../domain/buildCatalog.ts'
import { OVERRIDES } from './equipmentOverrides.ts'
import { CUSTOM_EXERCISES } from './customExercises.ts'

export const CATALOG = buildCatalog(raw as RawExercise[], OVERRIDES, CUSTOM_EXERCISES)
export const EXERCISES = CATALOG.exercises
