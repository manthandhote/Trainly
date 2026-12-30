import { useEffect, useState } from 'react'

export type WakeLockState = 'unsupported' | 'off' | 'on' | 'denied'

/**
 * Keep the screen on while `active`. The browser drops the lock whenever the
 * page is hidden, so it is requested again when the page becomes visible.
 * Unsupported browsers, or a refused request, never throw.
 */
export function useWakeLock(active: boolean): WakeLockState {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const [state, setState] = useState<WakeLockState>(supported ? 'off' : 'unsupported')

  useEffect(() => {
    if (!supported || !active) {
      setState(supported ? 'off' : 'unsupported')
      return
    }
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible' || sentinel) return
      try {
        const s = await navigator.wakeLock.request('screen')
        if (cancelled) {
          void s.release().catch(() => {})
          return
        }
        sentinel = s
        setState('on')
        s.addEventListener('release', () => {
          if (sentinel === s) sentinel = null
          if (!cancelled) setState('off')
        })
      } catch {
        if (!cancelled) setState('denied')
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire()
    }

    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release().catch(() => {})
      sentinel = null
    }
  }, [active, supported])

  return state
}
