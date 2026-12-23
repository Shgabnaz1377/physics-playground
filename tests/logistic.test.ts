import { describe, expect, it } from 'vitest'
import {
  FEIGENBAUM_DELTA,
  R_INFINITY,
  attractor,
  bifurcationDensity,
  feigenbaumRatios,
  lyapunov,
  orbit,
  period,
  superstableSequence,
} from '@/physics/logistic'

describe('logistic map', () => {
  it('settles on the fixed point 1 − 1/r below r = 3, with λ = ln |2 − r|', () => {
    for (const r of [1.5, 2.5, 2.9]) {
      const a = attractor(r, 5000, 10)
      for (const x of a) expect(x).toBeCloseTo(1 - 1 / r, 8)
      expect(period(r)).toBe(1)
      expect(lyapunov(r)).toBeCloseTo(Math.log(Math.abs(2 - r)), 3)
    }
  })

  it('doubles its period at r = 3 and again at 1 + √6', () => {
    expect(period(2.99)).toBe(1)
    expect(period(3.01, 64, 200_000)).toBe(2)
    const r2 = 1 + Math.sqrt(6)
    expect(period(r2 - 0.01)).toBe(2)
    expect(period(r2 + 0.01)).toBe(4)
    expect(period(3.55)).toBe(8)
    // The period-2 cycle is the pair of roots of r²x² − r(r+1)x + (r+1) = 0.
    const r = 3.2
    const a = attractor(r, 5000, 2)
    const disc = Math.sqrt((r + 1) * (r - 3))
    const roots = [(r + 1 - disc) / (2 * r), (r + 1 + disc) / (2 * r)]
    expect([...a].sort()).toEqual([expect.closeTo(roots[0]!, 9), expect.closeTo(roots[1]!, 9)])
  })

  it('finds the superstable parameters and the Feigenbaum constant', () => {
    const R = superstableSequence(10)
    expect(R[0]).toBe(2)
    expect(R[1]).toBeCloseTo(1 + Math.sqrt(5), 12)
    expect(R[2]).toBeCloseTo(3.498561699327702, 10)
    for (let k = 1; k < R.length; k++) expect(R[k]!).toBeGreaterThan(R[k - 1]!)
    expect(R[R.length - 1]!).toBeLessThan(R_INFINITY)
    expect(R_INFINITY - R[R.length - 1]!).toBeLessThan(1e-5)
    const ratios = feigenbaumRatios(R)
    expect(Math.abs(ratios[ratios.length - 1]! - FEIGENBAUM_DELTA)).toBeLessThan(2e-4)
    // Each ratio is closer than the one before it.
    for (let k = 3; k < ratios.length; k++) {
      expect(Math.abs(ratios[k]! - FEIGENBAUM_DELTA)).toBeLessThan(Math.abs(ratios[k - 1]! - FEIGENBAUM_DELTA))
    }
  })

  it('is fully chaotic at r = 4 with λ = ln 2, and has a period-3 window', () => {
    expect(lyapunov(4, 200_000)).toBeCloseTo(Math.LN2, 2)
    expect(period(4)).toBe(0)
    expect(lyapunov(3.7)).toBeGreaterThan(0.2)
    expect(period(3.835)).toBe(3)
    expect(lyapunov(3.835)).toBeLessThan(0)
    // At r = 4 the invariant density is 1/(π√(x(1−x))): the fraction in [0, ¼] is 1/3.
    const a = attractor(4, 100, 200_000, 0.2)
    const frac = a.filter((x) => x < 0.25).length / a.length
    expect(frac).toBeCloseTo(1 / 3, 2)
  })

  it('separates nearby starts exponentially in chaos and not in a cycle', () => {
    const gap = (r: number) => {
      const a = orbit(r, 0.3, 30)
      const b = orbit(r, 0.3 + 1e-10, 30)
      return Math.abs(a[30]! - b[30]!)
    }
    expect(gap(3.9)).toBeGreaterThan(1e-4)
    expect(gap(3.2)).toBeLessThan(1e-10)
  })

  it('bins the attractor for the bifurcation diagram', () => {
    const { counts, max } = bifurcationDensity(2.5, 4, 0, 1, 50, 40, 200, 100)
    let total = 0
    for (const c of counts) total += c
    expect(total).toBe(50 * 100)
    // At r ≈ 2.5 everything piles into one bin, so the max is the whole column.
    expect(max).toBe(100)
  })
})
