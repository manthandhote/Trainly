import type { SavedWorkoutData } from '../domain/serialize.ts'
import { isSession, type PlayerSession } from '../domain/player.ts'
import type { CompletedSet } from '../domain/types.ts'

export const KEYS = {
  draft: 'repplan.draft.v1',
  saved: 'repplan.saved.v1',
  completedSets: 'repplan.completedSets.v1',
  theme: 'repplan.theme',
  session: 'repplan.session.v1',
  playerPrefs: 'repplan.playerPrefs.v1',
} as const

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or unavailable: the app keeps working without persistence */
  }
}

export interface SavedWorkout {
  id: string
  name: string
  savedAt: number
  data: SavedWorkoutData
}

export function loadSaved(): SavedWorkout[] {
  const v = readJson<unknown>(KEYS.saved, [])
  return Array.isArray(v) ? (v as SavedWorkout[]) : []
}

export function saveSaved(list: SavedWorkout[]): void {
  writeJson(KEYS.saved, list)
}

/** Sets completed in the player (the player writes these; weekly volume reads them). */
export function loadCompletedSets(): CompletedSet[] {
  const v = readJson<unknown>(KEYS.completedSets, [])
  return Array.isArray(v) ? (v as CompletedSet[]) : []
}

export function saveCompletedSets(sets: CompletedSet[]): void {
  writeJson(KEYS.completedSets, sets)
}

/** The workout in progress (or its summary, until the user taps Done). */
export function loadSession(): PlayerSession | null {
  const v = readJson<unknown>(KEYS.session, null)
  return isSession(v) ? v : null
}

export function saveSession(s: PlayerSession): void {
  writeJson(KEYS.session, s)
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEYS.session)
  } catch {
    /* ignore */
  }
}

export interface PlayerPrefs {
  sound: boolean
  vibration: boolean
  /** Spoken coaching: rep counts, countdowns, what is next. */
  voice: boolean
  /** Count reps by tempo (true) or only when tapped (false). */
  autoCount: boolean
}

export function loadPlayerPrefs(): PlayerPrefs {
  const v = readJson<Partial<PlayerPrefs>>(KEYS.playerPrefs, {})
  return { sound: v.sound !== false, vibration: v.vibration !== false, voice: v.voice !== false, autoCount: v.autoCount !== false }
}
