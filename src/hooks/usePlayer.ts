import { useCallback, useEffect, useRef, useState } from 'react'
import { TRAINING_RULES } from '../config/trainingRules.ts'
import { mergeCompletedSets, tick, type PlayerSession } from '../domain/player.ts'
import type { CompletedSet } from '../domain/types.ts'
import { loadCompletedSets, saveCompletedSets, saveSession } from '../state/storage.ts'

/**
 * Owns the running session. Every change is computed from the latest state
 * and the current clock, written to localStorage straight away, and the
 * session's sets are merged (by stable id) into the weekly-volume list, so a
 * reload at any moment restores the same position and never double counts.
 */
export function usePlayer(initial: PlayerSession, onExpire?: () => void) {
  const [session, setSession] = useState<PlayerSession>(() => tick(initial, Date.now()))
  const ref = useRef(session)
  const [completed, setCompleted] = useState<CompletedSet[]>(loadCompletedSets)
  const [now, setNow] = useState(() => Date.now())
  const expire = useRef(onExpire)
  expire.current = onExpire

  const commit = useCallback((next: PlayerSession) => {
    const prev = ref.current
    if (next === prev) return
    ref.current = next
    setSession(next)
    saveSession(next)
    if (next.log !== prev.log) {
      const merged = mergeCompletedSets(loadCompletedSets(), next)
      saveCompletedSets(merged)
      setCompleted(merged)
    }
  }, [])

  const apply = useCallback(
    (fn: (s: PlayerSession, now: number) => PlayerSession) => {
      const t = Date.now()
      setNow(t)
      commit(fn(ref.current, t))
    },
    [commit],
  )

  // Restore: persist the (possibly advanced) session and make sure its sets are stored once.
  useEffect(() => {
    saveSession(ref.current)
    const merged = mergeCompletedSets(loadCompletedSets(), ref.current)
    saveCompletedSets(merged)
    setCompleted(merged)
  }, [])

  // Clock: 4 times a second while a countdown is running, plus on return to the page.
  const counting = (session.timer !== null || !!session.run) && !session.paused
  useEffect(() => {
    if (!counting) return
    const run = (fromInterval: boolean) => {
      const t = Date.now()
      setNow(t)
      const next = tick(ref.current, t)
      if (next !== ref.current) {
        commit(next)
        if (fromInterval) expire.current?.()
      }
    }
    const id = window.setInterval(() => run(true), 250)
    const onVisible = () => {
      if (document.visibilityState === 'visible') run(false)
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [counting, commit])

  // Elapsed time display while no countdown is running (work phase).
  const running = session.phase !== 'summary' && !session.paused
  useEffect(() => {
    if (!running || counting) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [running, counting])

  return { session, now, completed, apply, warnSec: TRAINING_RULES.player.warnSec }
}
