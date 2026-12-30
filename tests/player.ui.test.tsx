// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Player } from '../src/components/player/Player.tsx'
import { playerItemFrom, startSession, type PlayerSession } from '../src/domain/player.ts'
import { useWakeLock } from '../src/hooks/useWakeLock.ts'
import { scheduleCues, unlockAudio } from '../src/player/audio.ts'
import { speak, unlockVoice, voiceSupported } from '../src/player/voice.ts'
import { canVibrate, vibrate } from '../src/player/vibrate.ts'
import { KEYS, loadCompletedSets, loadSession } from '../src/state/storage.ts'
import { ex, item, rx } from './helpers.ts'

const bench = playerItemFrom(item(ex({ id: 'bench', name: 'Bench press', primaryMuscles: ['chest'] }), rx({ sets: 2, restSec: 90 })), true)
const plank = playerItemFrom(item(ex({ id: 'plank', name: 'Plank', primaryMuscles: ['abdominals'] }), rx({ sets: 2, restSec: 60 })), false)
const lunge = playerItemFrom(item(ex({ id: 'lunge', name: 'Single-leg raise', primaryMuscles: ['calves'], unilateral: true }), rx({ sets: 1, restSec: 75 })), false)
const T0 = new Date(2026, 11, 22, 10, 0, 0).getTime()

function mount(initial: PlayerSession) {
  return render(<Player key={initial.id} initial={initial} beginner={false} onBeginner={() => {}} onExit={() => {}} />)
}
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }))
const mark = () => click(/mark done without counting/i)
/** Move the clock like a real page does: 250 ms ticks, each rendered (long jumps are one step). */
const advance = (ms: number) => {
  if (ms > 20_000) return act(() => { vi.advanceTimersByTime(ms) })
  for (let t = 0; t < ms; t += 250) act(() => { vi.advanceTimersByTime(Math.min(250, ms - t)) })
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
  vi.setSystemTime(T0)
})
afterEach(() => { cleanup(); vi.useRealTimers() })

describe('player screen', () => {
  it('walks the flow and stores each finished set once, also after a "reload"', () => {
    mount(startSession([bench], T0, 's1'))
    expect(screen.getByRole('heading', { name: 'Warm-up' })).toBeTruthy()
    expect(screen.getByTestId('countdown').textContent).toBe('5:00')
    click(/skip warm-up/i)
    expect(screen.getByTestId('set-label').textContent).toContain('Set 1 of 2')
    expect(screen.getByTestId('target-reps').textContent).toContain('8–12')
    expect(screen.getByTestId('tempo-cue').textContent).toMatch(/lift for 1.5 s, lower for 2.5 s/)

    advance(30_000)
    mark()
    expect(screen.getByRole('heading', { name: 'Rest' })).toBeTruthy()
    expect(screen.getByTestId('countdown').textContent).toBe('1:30')
    expect(loadCompletedSets()).toHaveLength(1)

    // Reload mid-rest: unmount, then mount again from what was stored.
    advance(20_000)
    cleanup()
    const stored = loadSession()!
    mount(stored)
    expect(screen.getByRole('heading', { name: 'Rest' })).toBeTruthy()
    expect(screen.getByTestId('countdown').textContent).toBe('1:10')
    expect(loadCompletedSets()).toHaveLength(1) // not counted again

    // Reload again after the rest is over: the next set is waiting, count unchanged.
    cleanup()
    advance(5 * 60_000)
    mount(loadSession()!)
    expect(screen.getByTestId('set-label').textContent).toContain('Set 2 of 2')
    expect(loadCompletedSets()).toHaveLength(1)
    mark() // last set
    expect(screen.getByRole('heading', { name: /workout complete/i })).toBeTruthy()
    expect(loadCompletedSets()).toHaveLength(2)

    // Reload on the summary: still two sets.
    cleanup()
    mount(loadSession()!)
    expect(screen.getByRole('heading', { name: /workout complete/i })).toBeTruthy()
    expect(loadCompletedSets()).toHaveLength(2)
    expect(screen.getByTestId('sum-sets').textContent).toContain('2')
  })

  it('shows the left/right prompts and the 10 s switch for a single-leg exercise', () => {
    mount(startSession([lunge], T0, 's2'))
    click(/skip warm-up/i)
    expect(screen.getByTestId('side-badge').textContent).toBe('Left side')
    mark()
    expect(screen.getByRole('heading', { name: 'Switch sides' })).toBeTruthy()
    expect(screen.getByTestId('countdown').textContent).toBe('0:10')
    expect(loadCompletedSets()).toHaveLength(0)
    advance(10_000)
    expect(screen.getByTestId('side-badge').textContent).toBe('Right side')
    mark()
    expect(screen.getByRole('heading', { name: /workout complete/i })).toBeTruthy()
    expect(loadCompletedSets()).toHaveLength(1)
  })

  it('ticks the countdown from the clock, +15 s / -15 s adjust it, and a reload restores it exactly', () => {
    mount(startSession([bench], T0, 's3'))
    advance(61_000)
    expect(screen.getByTestId('countdown').textContent).toBe('3:59') // 300 - 61 = 239 s
    click(/add 15 seconds/i)
    expect(screen.getByTestId('countdown').textContent).toBe('4:14') // 239 + 15 = 254 s
    click(/subtract 15 seconds/i)
    cleanup()
    advance(9_000) // page closed for 9 s
    mount(loadSession()!)
    expect(screen.getByTestId('countdown').textContent).toBe('3:50') // 239 - 9 = 230 s
  })

  it('pause stops everything, and a reload while paused stays paused with the same time', () => {
    mount(startSession([bench], T0, 's4'))
    advance(100_000)
    click(/^pause/i)
    expect(screen.getByTestId('paused-banner')).toBeTruthy()
    const shown = screen.getByTestId('countdown').textContent
    advance(10 * 60_000)
    expect(screen.getByTestId('countdown').textContent).toBe(shown)
    cleanup()
    mount(loadSession()!)
    expect(screen.getByTestId('paused-banner')).toBeTruthy()
    expect(screen.getByTestId('countdown').textContent).toBe(shown)
    expect((screen.getByRole('button', { name: /skip warm-up/i }) as HTMLButtonElement).disabled).toBe(true)
    click(/^resume/i)
    advance(1_000)
    expect(screen.getByTestId('countdown').textContent).not.toBe(shown)
  })

  it('asks before ending, keeps finished sets, and cancel keeps going', () => {
    mount(startSession([bench], T0, 's5'))
    click(/skip warm-up/i)
    mark()
    click(/end workout/i)
    const dlg = screen.getByRole('alertdialog')
    expect(within(dlg).getByText(/1 set/)).toBeTruthy()
    fireEvent.click(within(dlg).getByRole('button', { name: /keep going/i }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(loadSession()?.phase).toBe('rest')
    click(/end workout/i)
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /^end workout$/i }))
    expect(screen.getByRole('heading', { name: /ended early/i })).toBeTruthy()
    expect(loadCompletedSets()).toHaveLength(1)
  })

  it('logs reps and weight from the rest screen, prefilled with the target, and stores them', () => {
    mount(startSession([bench], T0, 's6'))
    click(/skip warm-up/i)
    mark()
    const form = screen.getByRole('form', { name: /log set 1/i })
    expect((within(form).getByLabelText('Reps') as HTMLInputElement).value).toBe('8') // target minimum
    fireEvent.change(within(form).getByLabelText('Reps'), { target: { value: '11' } })
    fireEvent.change(within(form).getByLabelText('Weight (kg)'), { target: { value: '22.5' } })
    fireEvent.click(within(form).getByRole('button', { name: /save/i }))
    expect(loadCompletedSets()[0]).toMatchObject({ reps: 11, weightKg: 22.5 })
  })

  it('ignoring the log form stores the set without invented reps', () => {
    mount(startSession([bench], T0, 's7'))
    click(/skip warm-up/i)
    mark()
    expect(loadCompletedSets()[0].reps).toBeUndefined()
  })

  it('works with no vibration, sound or wake lock available', () => {
    expect(canVibrate()).toBe(false) // jsdom has none, like iPhone Safari
    expect(() => vibrate([100, 50, 100])).not.toThrow()
    expect(() => unlockAudio()).not.toThrow()
    expect(scheduleCues(Date.now() + 5000, Date.now(), 3)).toBeTypeOf('function')
    mount(startSession([bench], T0, 's8'))
    expect(screen.getByTestId('device-status').textContent).toMatch(/cannot keep the screen on/i)
    expect(screen.queryByRole('button', { name: /vibration/i })).toBeNull()
  })

  it('persists the session under the documented key', () => {
    mount(startSession([bench], T0, 's9'))
    expect(JSON.parse(localStorage.getItem(KEYS.session)!).id).toBe('s9')
  })
})

describe('counting, timing and voice', () => {
  const spoken: string[] = []
  const spokenText = () => spoken.filter((t) => t.trim()).join(' ')
  beforeEach(() => {
    spoken.length = 0
    vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; lang = ''; rate = 1; volume = 1; constructor(t: string) { this.text = t } })
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u: { text: string }) => spoken.push(u.text), cancel: () => {} } })
  })
  afterEach(() => { vi.unstubAllGlobals(); delete (window as unknown as Record<string, unknown>).speechSynthesis })

  it('Start set: get-ready, then the rep counter follows the tempo (4 s per rep) with the voice counting', () => {
    mount(startSession([bench], T0, 'c1'))
    click(/skip warm-up/i)
    spoken.length = 0
    click(/start set/i)
    expect(screen.getByTestId('get-ready').textContent).toContain('3')
    advance(3_000 + 250)
    expect(screen.getByTestId('rep-count').textContent).toBe('0')
    advance(4_000 * 3)
    expect(screen.getByTestId('rep-count').textContent).toBe('3')
    const said = spokenText()
    expect(said).toMatch(/Get ready/)
    expect(said).toMatch(/\b1\b.*\b2\b.*\b3\b/)
    // correct the count by hand, then finish: the counted reps land in the log
    fireEvent.click(screen.getByRole('button', { name: /one fewer rep/i }))
    expect(screen.getByTestId('rep-count').textContent).toBe('2')
    click(/set done/i)
    expect(loadCompletedSets()[0].reps).toBe(2)
    expect((screen.getByLabelText('Reps') as HTMLInputElement).value).toBe('2')
  })

  it('the count survives a reload and does not repeat the voice', () => {
    mount(startSession([bench], T0, 'c2'))
    click(/skip warm-up/i)
    click(/start set/i)
    advance(3_000 + 4_000 * 5)
    expect(screen.getByTestId('rep-count').textContent).toBe('5')
    cleanup(); spoken.length = 0
    mount(loadSession()!)
    expect(screen.getByTestId('rep-count').textContent).toBe('5')
    advance(500)
    expect(spokenText()).toBe('') // restored silently
    advance(4_000)
    expect(spokenText()).toMatch(/6/)
  })

  it('a timed hold counts down by itself and finishes the set', () => {
    mount(startSession([plank], T0, 'c3'))
    click(/skip warm-up/i)
    expect((screen.getByRole('button', { name: /timed hold/i })).getAttribute('aria-pressed')).toBe('true') // name matches "plank"
    expect(screen.getByTestId('timed-length').textContent).toBe('30 s')
    fireEvent.click(screen.getByRole('button', { name: /longer hold/i }))
    expect(screen.getByTestId('timed-length').textContent).toBe('35 s')
    click(/start set/i)
    advance(3_000 + 5_000)
    expect(screen.getByTestId('countdown').textContent).toBe('0:30')
    advance(20_000)
    advance(15_500)
    expect(screen.getByRole('heading', { name: 'Rest' })).toBeTruthy()
    expect(loadCompletedSets()[0]).toMatchObject({ durationSec: 35 })
    expect(screen.getByTestId('held').textContent).toContain('35')
    expect(spokenText()).toMatch(/10 seconds/)
  })

  it('pausing freezes the rep count', () => {
    mount(startSession([bench], T0, 'c4'))
    click(/skip warm-up/i)
    click(/start set/i)
    advance(3_000 + 8_000)
    click(/^pause/i)
    advance(60_000)
    expect(screen.getByTestId('rep-count').textContent).toBe('2')
    click(/^resume/i)
    advance(4_000)
    expect(screen.getByTestId('rep-count').textContent).toBe('3')
  })

  it('voice can be switched off, and nothing is spoken then', () => {
    mount(startSession([bench], T0, 'c5'))
    click(/skip warm-up/i)
    click(/voice on/i)
    spoken.length = 0
    click(/start set/i)
    advance(10_000)
    expect(spokenText()).toBe('')
    expect(JSON.parse(localStorage.getItem(KEYS.playerPrefs)!).voice).toBe(false)
  })

  it('is silent and safe without speech support', () => {
    delete (window as unknown as Record<string, unknown>).speechSynthesis
    expect(voiceSupported()).toBe(false)
    expect(() => { unlockVoice(); speak('hi') }).not.toThrow()
    mount(startSession([bench], T0, 'c6'))
    expect(screen.queryByRole('button', { name: /voice/i })).toBeNull()
  })
})

describe('wake lock', () => {
  it('is requested while active, re-acquired when the page becomes visible, and released at the end', async () => {
    const listeners: Array<() => void> = []
    const sentinel = { release: vi.fn(async () => { listeners.forEach((l) => l()) }), addEventListener: (_: string, l: () => void) => listeners.push(l) }
    const request = vi.fn(async () => sentinel)
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
    let visibility: DocumentVisibilityState = 'visible'
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })

    const { result, unmount } = renderHook(() => useWakeLock(true))
    await act(async () => { await Promise.resolve() })
    expect(request).toHaveBeenCalledTimes(1)
    expect(result.current).toBe('on')

    // The browser drops the lock when the page is hidden...
    visibility = 'hidden'
    await act(async () => { listeners.forEach((l) => l()); document.dispatchEvent(new Event('visibilitychange')) })
    expect(request).toHaveBeenCalledTimes(1)
    // ...and the app asks again when it is visible.
    visibility = 'visible'
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await Promise.resolve() })
    expect(request).toHaveBeenCalledTimes(2)

    unmount()
    expect(sentinel.release).toHaveBeenCalled()
    delete (navigator as unknown as Record<string, unknown>).wakeLock
    delete (document as unknown as Record<string, unknown>).visibilityState
  })

  it('does not throw when the request is refused', async () => {
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: vi.fn(async () => { throw new Error('denied') }) } })
    const { result } = renderHook(() => useWakeLock(true))
    await act(async () => { await Promise.resolve() })
    expect(result.current).toBe('denied')
    delete (navigator as unknown as Record<string, unknown>).wakeLock
  })

  it('reports unsupported browsers', () => {
    const { result } = renderHook(() => useWakeLock(true))
    expect(result.current).toBe('unsupported')
  })
})
