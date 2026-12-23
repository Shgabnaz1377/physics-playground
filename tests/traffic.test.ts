import { describe, expect, it } from 'vitest'
import { averageFlow, createRoad, deterministicFlow, measure, occupancy, stepRoad } from '@/physics/traffic'

describe('the Nagel–Schreckenberg rules', () => {
  it('never lose a car, never let two share a cell, never exceed the speed limit', () => {
    const r = createRoad(300, 90, 5, 7, 'jam')
    for (let k = 0; k < 2000; k++) {
      stepRoad(r, 0.3)
      expect(new Set(r.x).size).toBe(90)
      for (let i = 0; i < 90; i++) {
        expect(r.v[i]).toBeGreaterThanOrEqual(0)
        expect(r.v[i]).toBeLessThanOrEqual(5)
        // Driving order is kept.
        if (i > 0) expect(r.x[i]!).toBeGreaterThan(r.x[i - 1]!)
      }
    }
  })

  it('without dawdling settle to the exact flow min(ρ·vmax, 1 − ρ)', () => {
    for (const rho of [0.05, 0.1, 0.16, 0.25, 0.5, 0.8]) {
      const J = averageFlow(600, rho, 5, 0, 1500, 500)
      expect(J).toBeCloseTo(deterministicFlow(rho, 5), 3)
    }
  })

  it('with dawdling carry less traffic, and peak at a lower density', () => {
    const rhos = [0.06, 0.08, 0.1, 0.12, 0.14, 0.16, 0.2, 0.3]
    const J = rhos.map((rho) => averageFlow(800, rho, 5, 0.25, 1000, 2000, 3))
    for (let i = 0; i < rhos.length; i++) expect(J[i]!).toBeLessThan(deterministicFlow(rhos[i]!, 5))
    const best = rhos[J.indexOf(Math.max(...J))]!
    expect(best).toBeLessThan(1 / 6)
  })
})

describe('phantom jams', () => {
  it('move backwards, against the traffic', () => {
    const L = 1000
    const r = createRoad(L, 0.2 * L, 5, 11)
    for (let k = 0; k < 1000; k++) stepRoad(r, 0.25)
    const occ = new Int8Array(L)
    const frames: Uint8Array[] = []
    for (let k = 0; k < 400; k++) {
      stepRoad(r, 0.25)
      occupancy(r, occ)
      frames.push(Uint8Array.from(occ, (v) => (v === 0 ? 1 : 0)))
    }
    // Shift d (cells per 10 steps) that best matches the pattern of stopped cars 10 steps later.
    let best = 0
    let bestScore = -1
    for (let d = -15; d <= 15; d++) {
      let score = 0
      for (let t = 0; t + 10 < frames.length; t++)
        for (let x = 0; x < L; x++) score += frames[t]![x]! * frames[t + 10]![(x + d + L) % L]!
      if (score > bestScore) [bestScore, best] = [score, d]
    }
    expect(best).toBeLessThan(0)
    expect(best).toBeGreaterThan(-10)
    expect(measure(r).stopped).toBeGreaterThan(0.05)
  })
})
