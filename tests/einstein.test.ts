import { describe, expect, it } from 'vitest'
import { createSolids, energyA, exchange, lnGamma, lnOmega, splitProbabilities, temperature } from '@/physics/einstein'
import { mulberry32 } from '@/lib/random'

describe('two Einstein solids', () => {
  it('counts arrangements: Ω(N, q) = C(q + N − 1, q)', () => {
    expect(Math.exp(lnGamma(6))).toBeCloseTo(120, 9)
    expect(Math.exp(lnOmega(3, 3))).toBeCloseTo(10, 9)
    expect(Math.exp(lnOmega(4, 2))).toBeCloseTo(10, 9)
    expect(Math.exp(lnOmega(1, 7))).toBeCloseTo(1, 9)
    expect(lnOmega(50, 0)).toBeCloseTo(0, 12)
    // Pascal's rule: Ω(N, q) = Ω(N − 1, q) + Ω(N, q − 1).
    const om = (N: number, q: number) => Math.exp(lnOmega(N, q))
    expect(om(7, 9)).toBeCloseTo(om(6, 9) + om(7, 8), 6)
  })

  it('the likeliest split shares the energy in proportion to size, where the temperatures match', () => {
    const NA = 300
    const NB = 200
    const q = 500
    const P = splitProbabilities(NA, NB, q)
    let sum = 0
    let best = 0
    for (let a = 0; a <= q; a++) {
      sum += P[a]!
      if (P[a]! > P[best]!) best = a
    }
    expect(sum).toBeCloseTo(1, 12)
    expect(Math.abs(best - (q * NA) / (NA + NB))).toBeLessThanOrEqual(2)
    expect(temperature(NA, best) / temperature(NB, q - best)).toBeCloseTo(1, 2)
    // Everything back in one solid is absurdly unlikely.
    expect(Math.log10(P[q]!)).toBeLessThan(-50)
  })

  it('1/T = dS/dq', () => {
    const N = 800
    const q = 1200
    const dS = (lnOmega(N, q + 1) - lnOmega(N, q - 1)) / 2
    expect(1 / dS).toBeCloseTo(temperature(N, q), 2)
  })

  it('random swaps keep the total and settle into the counted distribution', () => {
    const rnd = mulberry32(5)
    const NA = 6
    const NB = 4
    const q = 10
    const s = createSolids(NA, NB, q, 0, rnd)
    const P = splitProbabilities(NA, NB, q)
    const hist = new Float64Array(q + 1)
    exchange(s, 2000, rnd)
    const samples = 60000
    for (let k = 0; k < samples; k++) {
      exchange(s, 20, rnd)
      hist[energyA(s)]!++
    }
    expect(s.quanta.reduce((a, b) => a + b, 0)).toBe(q)
    for (let a = 0; a <= q; a++) expect(Math.abs(hist[a]! / samples - P[a]!)).toBeLessThan(0.01)
  })

  it('heat flows from the hot solid to the cold one, and not at all when they are kept apart', () => {
    const rnd = mulberry32(9)
    const s = createSolids(300, 200, 400, 0, rnd)
    exchange(s, 400000, rnd, false)
    expect(energyA(s)).toBe(400)
    exchange(s, 400000, rnd, true)
    const qA = energyA(s)
    expect(Math.abs(qA - 240)).toBeLessThan(40)
    expect(lnOmega(300, qA) + lnOmega(200, 400 - qA)).toBeGreaterThan(lnOmega(300, 400) + 50)
  })
})
