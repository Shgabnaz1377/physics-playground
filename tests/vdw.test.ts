import { describe, expect, it } from 'vitest'
import { dpdv, equilibriumPressure, liquidFraction, maxwell, pressure, spinodals, work } from '@/physics/vdw'

describe('van der Waals gas', () => {
  it('has its critical point at p = v = t = 1, an inflection of the isotherm', () => {
    expect(pressure(1, 1)).toBeCloseTo(1, 12)
    expect(dpdv(1, 1)).toBeCloseTo(0, 12)
    const h = 1e-4
    expect((dpdv(1 + h, 1) - dpdv(1 - h, 1)) / (2 * h)).toBeCloseTo(0, 6)
    // Above it the isotherms fall all the way; below they have a loop.
    for (let v = 0.4; v < 10; v += 0.01) expect(dpdv(v, 1.05)).toBeLessThan(0)
    expect(spinodals(1.05)).toBeNull()
    const sp = spinodals(0.9)!
    expect(dpdv(sp[0], 0.9)).toBeCloseTo(0, 9)
    expect(dpdv(sp[1], 0.9)).toBeCloseTo(0, 9)
  })

  it("draws Maxwell's line with equal areas, matching tabulated values at t = 0.9", () => {
    const c = maxwell(0.9)!
    expect(c.p).toBeCloseTo(0.647, 3)
    expect(c.vl).toBeCloseTo(0.603, 2)
    expect(c.vg).toBeCloseTo(2.349, 2)
    expect(pressure(c.vl, 0.9)).toBeCloseTo(c.p, 9)
    expect(pressure(c.vg, 0.9)).toBeCloseTo(c.p, 9)
    expect(work(c.vg, 0.9) - work(c.vl, 0.9)).toBeCloseTo(c.p * (c.vg - c.vl), 9)
    // Chemical potentials match: the Gibbs energies of the two phases are equal.
  })

  it('narrows the coexistence region to the critical point, and raises the boiling pressure with t', () => {
    let lastP = 0
    let lastWidth = Infinity
    for (const t of [0.7, 0.8, 0.9, 0.95, 0.99, 0.999]) {
      const c = maxwell(t)!
      expect(c.p).toBeGreaterThan(lastP)
      expect(c.vg - c.vl).toBeLessThan(lastWidth)
      expect(c.vl).toBeLessThan(1)
      expect(c.vg).toBeGreaterThan(1)
      lastP = c.p
      lastWidth = c.vg - c.vl
    }
    expect(lastWidth).toBeLessThan(0.25)
    expect(lastP).toBeCloseTo(1, 2)
  })

  it('applies the lever rule and the flat equilibrium isotherm', () => {
    const t = 0.85
    const c = maxwell(t)!
    expect(liquidFraction(c.vl * 0.99, t)).toBe(1)
    expect(liquidFraction(c.vg * 1.01, t)).toBe(0)
    const v = c.vl + 0.25 * (c.vg - c.vl)
    expect(liquidFraction(v, t)).toBeCloseTo(0.75, 12)
    expect(equilibriumPressure(v, t)).toBe(c.p)
    expect(equilibriumPressure(5, t)).toBeCloseTo(pressure(5, t), 12)
    expect(liquidFraction(1, 1.2)).toBeNaN()
  })

  it('becomes an ideal gas at large volume: p v → 8t/3', () => {
    for (const t of [0.8, 1, 1.5]) expect(pressure(1e5, t) * 1e5).toBeCloseTo((8 * t) / 3, 3)
  })
})
