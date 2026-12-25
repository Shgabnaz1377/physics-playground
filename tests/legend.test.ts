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

describe('fillTextCentredInside', () => {
  it('moves edge labels inside the canvas and leaves the rest centred on their tick', async () => {
    const { fillTextCentredInside } = await import('../src/lib/canvasText')
    const drawn: number[] = []
    const ctx = {
      textAlign: 'left',
      measureText: (t: string) => ({ width: 6 * t.length }),
      fillText: (_t: string, x: number) => drawn.push(x),
    } as unknown as CanvasRenderingContext2D
    fillTextCentredInside(ctx, '180°', 299, 0, 300)
    fillTextCentredInside(ctx, 'day 0', 1, 0, 300)
    fillTextCentredInside(ctx, '90°', 150, 0, 300)
    expect(drawn).toEqual([300 - 12 - 2, 15 + 2, 150])
    expect(ctx.textAlign).toBe('left')
  })
})
