import { describe, expect, it } from 'vitest'
import { layoutLegend } from '../src/lib/legend'

// A stand-in context: every character is 6 px wide.
const c = { measureText: (t: string) => ({ width: 6 * t.length }) } as unknown as CanvasRenderingContext2D

describe('layoutLegend', () => {
  it('keeps everything on one line when it fits', () => {
    const l = layoutLegend(c, 'Energy', [{ label: 'kinetic', color: 'red' }], 40, 400)
    expect(l.title).toEqual(['Energy'])
    expect(l.extra).toBe(0)
    expect(l.items[0]!.y).toBe(10)
  })

  it('wraps legend entries and the title so nothing passes the right edge', () => {
    const items = ['infectious', 'recovered', 'infectious, mean field', 'recovered, mean field'].map((label) => ({
      label,
      color: 'red',
    }))
    const l = layoutLegend(c, 'Fraction of the town infectious and recovered each day', items, 40, 300)
    for (const line of l.title) expect(40 + 6 * line.length).toBeLessThanOrEqual(300)
    for (const it of l.items) expect(it.x + 14 + 6 * it.label.length).toBeLessThanOrEqual(300)
    expect(l.extra).toBeGreaterThan(0)
  })
})
