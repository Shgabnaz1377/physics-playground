import { describe, expect, it } from 'vitest'
import { advanceTo, angle, countCollisions, predictedCount, setup } from '@/physics/piblocks'

describe('colliding blocks count π', () => {
  it('spells out the digits of π', () => {
    expect([1, 2, 3, 4, 5, 6].map(countCollisions)).toEqual([3, 31, 314, 3141, 31415, 314159])
  })

  it('matches the phase-space angle argument', () => {
    for (const d of [1, 2, 3, 4, 5, 6]) expect(predictedCount(1, 100 ** (d - 1))).toBe(countCollisions(d))
    expect(angle(1, 1)).toBeCloseTo(Math.PI / 4, 15)
  })

  it('keeps energy and ends with both blocks moving away', () => {
    const b = setup(3)
    const E0 = 0.5 * b.m1 * b.v1 ** 2 + 0.5 * b.m2 * b.v2 ** 2
    advanceTo(b, 50)
    expect(b.collisions).toBe(314)
    expect(0.5 * b.m1 * b.v1 ** 2 + 0.5 * b.m2 * b.v2 ** 2).toBeCloseTo(E0, 9)
    expect(b.v1).toBeGreaterThanOrEqual(0)
    expect(b.v2).toBeGreaterThanOrEqual(b.v1)
    expect(b.x1).toBeGreaterThanOrEqual(0)
    expect(b.x2).toBeGreaterThanOrEqual(b.x1 + b.w1 - 1e-9)
  })
})
