import { describe, expect, it } from 'vitest'
import { amplitude, onNodes, overlap, relativeFrequency, shake } from '@/physics/chladni'
import { mulberry32 } from '@/lib/random'

describe('Chladni figures', () => {
  it('has the symmetries of the square: the minus pattern vanishes on the diagonal, the plus pattern on the other one for odd n + m', () => {
    for (let t = 0; t <= 1; t += 0.05) expect(amplitude(3, 1, -1, t, t)).toBeCloseTo(0, 12)
    for (let t = 0; t <= 1; t += 0.05) expect(amplitude(3, 2, 1, t, 1 - t)).toBeCloseTo(0, 12)
    // Swapping x and y keeps the plus pattern and flips the minus pattern.
    expect(amplitude(4, 1, 1, 0.2, 0.7)).toBeCloseTo(amplitude(4, 1, 1, 0.7, 0.2), 12)
    expect(amplitude(4, 1, -1, 0.2, 0.7)).toBeCloseTo(-amplitude(4, 1, -1, 0.7, 0.2), 12)
  })

  it('pairs degenerate modes, and the patterns are orthogonal', () => {
    expect(relativeFrequency(3, 1)).toBe(relativeFrequency(1, 3))
    const a = (x: number, y: number) => amplitude(3, 1, 1, x, y)
    const b = (x: number, y: number) => amplitude(3, 1, -1, x, y)
    const c = (x: number, y: number) => amplitude(4, 2, 1, x, y)
    expect(overlap(a, b)).toBeCloseTo(0, 6)
    expect(overlap(a, c)).toBeCloseTo(0, 6)
    expect(overlap(a, a)).toBeCloseTo(0.5, 3)
  })

  it('collects shaken sand on the nodal lines', () => {
    const rnd = mulberry32(3)
    const N = 4000
    const xs = new Float32Array(N).map(() => rnd())
    const ys = new Float32Array(N).map(() => rnd())
    const before = onNodes(xs, ys, 3, 2, 1)
    for (let k = 0; k < 400; k++) shake(xs, ys, 3, 2, 1, 0.05, rnd)
    const after = onNodes(xs, ys, 3, 2, 1)
    expect(before).toBeLessThan(0.15)
    expect(after).toBeGreaterThan(0.75)
  })
})
