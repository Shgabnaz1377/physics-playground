import { describe, expect, it } from 'vitest'
import { mulberry32 } from '@/lib/random'
import {
  createOutbreak,
  finalSize,
  herdThreshold,
  peakInfected,
  runToEnd,
  seedOutbreak,
  sirCurve,
  State,
} from '@/physics/epidemic'

describe('SIR epidemics', () => {
  it('solves the final-size equation z = 1 − exp(−R0 z)', () => {
    expect(finalSize(0.9)).toBe(0)
    expect(finalSize(1)).toBe(0)
    expect(finalSize(2)).toBeCloseTo(0.796812, 5)
    for (const R0 of [1.2, 1.5, 2.5, 4, 8]) {
      const z = finalSize(R0)
      expect(z).toBeCloseTo(1 - Math.exp(-R0 * z), 12)
    }
    // Vaccinating 40 % at R0 = 2.5 leaves effective R0 = 1.5.
    expect(finalSize(2.5, 0.6)).toBeCloseTo(finalSize(1.5), 12)
    expect(herdThreshold(2.5)).toBeCloseTo(0.6, 12)
  })

  it('has mean-field curves that keep s + i + r = 1, peak and end where the formulas say', () => {
    const R0 = 3
    const curve = sirCurve({ s: 1 - 1e-6, i: 1e-6, r: 0 }, R0, 0.2, 400)
    for (const x of curve) expect(x.s + x.i + x.r).toBeCloseTo(1, 12)
    const peak = Math.max(...curve.map((x) => x.i))
    expect(peak).toBeCloseTo(peakInfected(R0), 2)
    expect(curve.at(-1)!.r).toBeCloseTo(finalSize(R0), 3)
    // The peak comes when s falls to 1/R0: herd immunity reached, but the epidemic overshoots it.
    const iPeak = curve.findIndex((x) => x.i === peak)
    expect(curve[iPeak]!.s).toBeCloseTo(1 / R0, 1)
    expect(curve.at(-1)!.s).toBeLessThan(1 / R0)
    // Below the threshold an outbreak only shrinks.
    const low = sirCurve({ s: 0.3, i: 1e-3, r: 0.699 }, R0, 0.2, 50)
    for (let d = 1; d < low.length; d++) expect(low[d]!.i).toBeLessThan(low[d - 1]!.i)
  })

  it('matches the mean-field final size when everyone mixes', () => {
    const R0 = 2
    const rates = { R0, gamma: 0.2, mixing: 1, contacts: 4 }
    const sizes: number[] = []
    const rnd = mulberry32(11)
    for (let t = 0; t < 12; t++) {
      const o = createOutbreak(120, 0, rnd)
      seedOutbreak(o, 20, rnd)
      sizes.push(runToEnd(o, rates, rnd))
    }
    // Every seeded run takes off with 20 seeds; average attack rate within 2 % of 0.797.
    const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length
    expect(mean).toBeGreaterThan(finalSize(R0) - 0.02)
    expect(mean).toBeLessThan(finalSize(R0) + 0.02)
  })

  it('spreads less when contacts stay local, and stops above the herd-immunity threshold', () => {
    const rnd = mulberry32(5)
    let days = 0
    const run = (mixing: number, vaccinated: number, R0 = 2.5) => {
      const o = createOutbreak(120, vaccinated, rnd)
      seedOutbreak(o, 20, rnd)
      const z = runToEnd(o, { R0, gamma: 0.2, mixing, contacts: 4 }, rnd)
      days = o.day
      return z
    }
    // Local contacts keep meeting the same, already infected, people: a slower and (at R0 = 2) smaller epidemic.
    const mixed = run(1, 0, 2)
    const mixedDays = days
    const local = run(0, 0, 2)
    expect(mixed).toBeCloseTo(finalSize(2), 1)
    expect(local).toBeLessThan(mixed - 0.1)
    expect(days).toBeGreaterThan(2 * mixedDays)
    // Vaccinate 70 % (threshold 60 %): effective R0 = 0.75, so the 20 seeds cause about
    // 20 / (1 − 0.75) = 80 cases in all among 4 320 unvaccinated people, under 2 %.
    expect(run(1, 0.7)).toBeLessThan(0.04)
    // Vaccinate 40 %: the outbreak still takes off, but smaller, as the effective R0 predicts.
    expect(run(1, 0.4)).toBeCloseTo(finalSize(2.5, 0.6), 1)
  })

  it('keeps the counts consistent with the grid and never re-infects anyone', () => {
    const rnd = mulberry32(2)
    const o = createOutbreak(50, 0.2, rnd)
    seedOutbreak(o, 5, rnd)
    const vacc = o.counts[State.V]
    let lastR = 0
    while (o.active.length) {
      runToEnd(o, { R0: 3, gamma: 0.25, mixing: 0.1, contacts: 4 }, rnd, o.day + 1)
      const tally = [0, 0, 0, 0]
      for (const s of o.state) tally[s]!++
      expect(tally).toEqual([...o.counts])
      expect(o.counts[State.I]).toBe(o.active.length)
      expect(o.counts[State.R]).toBeGreaterThanOrEqual(lastR)
      expect(o.counts[State.V]).toBe(vacc)
      lastR = o.counts[State.R]
    }
    for (let c = 0; c < o.state.length; c++) expect(o.state[c] === State.R).toBe(o.infectedOn[c]! >= 0)
  })
})
