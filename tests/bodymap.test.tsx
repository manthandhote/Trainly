// @vitest-environment jsdom
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MuscleStep } from '../src/components/wizard/MuscleStep.tsx'
import { BACK_REGIONS, FRONT_REGIONS, REGIONS } from '../src/components/bodymap/regions.ts'
import { MUSCLE_IDS } from '../src/domain/muscles.ts'
import { toggle } from '../src/domain/selection.ts'
import type { EquipmentId, MuscleId } from '../src/domain/types.ts'

afterEach(cleanup)

function Harness({ equipment, initial = [] }: { equipment: EquipmentId[]; initial?: MuscleId[] }) {
  const [sel, setSel] = useState<MuscleId[]>(initial)
  return <MuscleStep equipment={equipment} selected={sel} onToggle={(m) => setSel((s) => toggle(s, m))} />
}

const ALL: EquipmentId[] = ['bodyweight', 'dumbbell', 'barbell', 'kettlebell', 'band', 'plate', 'pullup-bar', 'bench']

function setup(equipment: EquipmentId[] = ALL, initial: MuscleId[] = []) {
  const utils = render(<Harness equipment={equipment} initial={initial} />)
  const map = within(utils.getByTestId('body-map'))
  const list = within(utils.getByTestId('muscle-list'))
  const mapGroups = (m: MuscleId) => utils.container.querySelectorAll<SVGGElement>(`svg [data-muscle="${m}"]`)
  const listBox = (label: RegExp) => list.getByRole('checkbox', { name: label }) as HTMLInputElement
  return { ...utils, map, list, mapGroups, listBox }
}

describe('toggle helper', () => {
  it('adds, removes and keeps order', () => {
    expect(toggle(['chest'], 'biceps')).toEqual(['chest', 'biceps'])
    expect(toggle(['chest', 'biceps'], 'chest')).toEqual(['biceps'])
  })
})

describe('body map artwork', () => {
  it('covers every muscle in the app on at least one side', () => {
    const covered = new Set([...FRONT_REGIONS, ...BACK_REGIONS].map((r) => r.muscle))
    for (const m of MUSCLE_IDS) expect(covered.has(m), m).toBe(true)
  })
  it('has each muscle at most once per view', () => {
    for (const regions of Object.values(REGIONS)) {
      const ids = regions.map((r) => r.muscle)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
  it('puts calves on the back only; the front shin is not selectable', () => {
    expect(FRONT_REGIONS.some((r) => r.muscle === 'calves')).toBe(false)
    expect(BACK_REGIONS.some((r) => r.muscle === 'calves')).toBe(true)
  })
})

describe('map renders both sides and a non-interactive shin', () => {
  it('has a wider invisible tap area on every muscle path', () => {
    const { mapGroups } = setup()
    for (const m of ['biceps', 'adductors', 'neck'] as const) {
      const g = mapGroups(m)[0]
      expect(g.querySelectorAll('path[data-hit]').length).toBe(g.querySelectorAll('path:not([data-hit])').length)
    }
  })
  it('draws a muscle and its mirrored pair, and no calves control on the front', () => {
    const { container, mapGroups } = setup()
    expect(mapGroups('biceps')[0].querySelectorAll('path:not([data-hit])')).toHaveLength(2)
    const front = container.querySelector('svg[data-view="front"]')!
    expect(front.querySelector('[data-muscle="calves"]')).toBeNull()
    expect(front.querySelector('[data-part="shin"]')?.closest('[role="checkbox"]')).toBeNull()
    expect(container.querySelector('svg[data-view="back"] [data-muscle="calves"]')).not.toBeNull()
  })
})

describe('selection sync between map and list', () => {
  it('clicking the right side of a muscle on the map checks the list', async () => {
    const u = userEvent.setup()
    const { mapGroups, listBox } = setup()
    await u.click(mapGroups('chest')[0].querySelectorAll('path:not([data-hit])')[0])
    expect(listBox(/^Chest/).checked).toBe(true)
  })
  it('clicking the LEFT (mirrored) side selects the same muscle: the pair', async () => {
    const u = userEvent.setup()
    const { mapGroups, listBox } = setup()
    await u.click(mapGroups('biceps')[0].querySelectorAll('path:not([data-hit])')[1])
    expect(listBox(/^Biceps/).checked).toBe(true)
    expect(mapGroups('biceps')[0].getAttribute('aria-checked')).toBe('true')
  })
  it('clicking again deselects', async () => {
    const u = userEvent.setup()
    const { mapGroups, listBox } = setup()
    const path = mapGroups('chest')[0].querySelector('path:not([data-hit])')!
    await u.click(path)
    await u.click(path)
    expect(listBox(/^Chest/).checked).toBe(false)
  })
  it('ticking the list marks the muscle selected in every view that shows it', async () => {
    const u = userEvent.setup()
    const { mapGroups, listBox } = setup()
    await u.click(listBox(/^Shoulders/))
    const groups = mapGroups('shoulders')
    expect(groups).toHaveLength(2) // front and back
    for (const g of groups) {
      expect(g.getAttribute('aria-checked')).toBe('true')
      expect(g.getAttribute('data-state')).toBe('selected')
    }
  })
  it('selecting on one view highlights the same muscle on the other view', async () => {
    const u = userEvent.setup()
    const { mapGroups } = setup()
    await u.click(mapGroups('forearms')[0].querySelector('path')!)
    for (const g of mapGroups('forearms')) expect(g.getAttribute('aria-checked')).toBe('true')
  })
  it('reflects an existing selection on both controls', () => {
    const { mapGroups, listBox } = setup(ALL, ['calves'])
    expect(listBox(/^Calves/).checked).toBe(true)
    expect(mapGroups('calves')[0].getAttribute('aria-checked')).toBe('true')
  })
})

describe('keyboard', () => {
  it('map muscles are focusable and toggle with Enter and Space', async () => {
    const u = userEvent.setup()
    const { mapGroups, listBox } = setup()
    const g = mapGroups('quadriceps')[0]
    expect(g.getAttribute('tabindex')).toBe('0')
    g.focus()
    await u.keyboard('{Enter}')
    expect(listBox(/^Quads/).checked).toBe(true)
    await u.keyboard(' ')
    expect(listBox(/^Quads/).checked).toBe(false)
  })
  it('can be reached by Tab', async () => {
    const u = userEvent.setup()
    const { container } = setup()
    await u.tab() // first focusable in document (mobile Front/Back toggle button)
    for (let i = 0; i < 4 && !(document.activeElement as Element).closest('[data-muscle]'); i++) await u.tab()
    expect((document.activeElement as Element).closest('[data-muscle]')).not.toBeNull()
    expect(container.contains(document.activeElement)).toBe(true)
  })
})

describe('name on hover and focus', () => {
  it('shows the muscle name and count on hover, and clears on leave', async () => {
    const u = userEvent.setup()
    const { mapGroups, getByTestId } = setup()
    await u.hover(mapGroups('biceps')[0])
    expect(getByTestId('map-caption').textContent).toMatch(/Biceps.*exercises/)
    await u.unhover(mapGroups('biceps')[0])
    expect(getByTestId('map-caption').textContent).toMatch(/Tap or click/)
  })
  it('shows it on keyboard focus too, and gives each muscle an accessible name', () => {
    const { mapGroups, getByTestId } = setup()
    const g = mapGroups('triceps')[0]
    expect(g.getAttribute('aria-label')).toMatch(/^Triceps,/)
    fireEvent.focus(g)
    expect(getByTestId('map-caption').textContent).toMatch(/Triceps/)
  })
})

describe('muscles with no exercises', () => {
  it('look different and show the same hint as the list', async () => {
    const u = userEvent.setup()
    const { mapGroups, listBox, getByTestId, list } = setup(['bodyweight', 'dumbbell', 'pullup-bar'])
    const g = mapGroups('forearms')[0]
    expect(g.getAttribute('data-state')).toBe('none')
    expect(g.querySelector('path:not([data-hit])')!.getAttribute('fill')).toMatch(/^url\(#hatch-/) // hatched, not the plain fill
    expect(mapGroups('biceps')[0].getAttribute('data-state')).toBe('idle')
    expect(mapGroups('biceps')[0].querySelector('path:not([data-hit])')!.getAttribute('fill')).toBeNull()

    await u.hover(g)
    const caption = getByTestId('map-caption').textContent!
    const listRow = list.getAllByText(/No exercises for your equipment\. Add/).find((n) => n.id === 'm-forearms-info')!
    const listHint = listRow.textContent!.trim()
    expect(caption).toContain(listHint)
    expect(caption).toMatch(/Bench|Barbell|Plate/)
    expect(listBox(/^Forearms/)).toBeTruthy()
  })
  it('remain selectable (the warning banner explains)', async () => {
    const u = userEvent.setup()
    const { mapGroups, getByRole } = setup(['bodyweight'])
    await u.click(mapGroups('forearms')[0].querySelector('path')!)
    expect(mapGroups('forearms')[0].getAttribute('aria-checked')).toBe('true')
    expect(getByRole('alert').textContent).toMatch(/Forearms/)
  })
})
