import { EXERCISES } from './catalog.ts'
import { PREFERRED, PREFERRED_WHEN } from './preferred.ts'
import type { Library } from '../domain/generate.ts'

export const LIBRARY: Library = { exercises: EXERCISES, preferred: PREFERRED, preferredWhen: PREFERRED_WHEN }
