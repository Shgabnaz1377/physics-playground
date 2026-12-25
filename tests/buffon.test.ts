import { describe, expect, it } from 'vitest'
import { crossingProbability, drop, estimatePi, expectedCrossings } from '@/physics/buffon'
import { mulberry32 } from '@/lib/random'

describe("Buffon's needle", () => {
  it('a needle as long as the gap crosses with probability 2/π', () => {
    expect(crossingProbability(1, 1)).toBeCloseTo(2 / Math.PI, 12)
    expect(crossingProbability(0.5, 1)).toBeCloseTo(1 / Math.PI, 12)
  })

  it('matches the direct integral over position and angle, for short and long needles', () => {
    for (const l of [0.3, 1, 1.7, 3]) {
      // P = (2/π) ∫₀^{π/2} min(1, l sin θ) dθ, with d = 1.
      const n = 200000
      let s = 0
      for (let i = 0; i < n; i++) s += Math.min(1, l * Math.sin(((i + 0.5) / n) * (Math.PI / 2)))
      expect(crossingProbability(l, 1)).toBeCloseTo((2 / Math.PI) * s * (Math.PI / 2 / n), 6)
    }
    // Continuous at l = d, and tends to certainty for very long needles.
    expect(crossingProbability(1 + 1e-9, 1)).toBeCloseTo(crossingProbability(1, 1), 6)
    expect(crossingProbability(100, 1)).toBeGreaterThan(0.99)
  })

  it('counts crossings by the lines between the ends', () => {
    const rnd = mulberry32(2)
    for (let k = 0; k < 500; k++) {
      const nd = drop(2.5, 10, 10, rnd)
      const half = 1.25 * Math.abs(Math.sin(nd.theta))
      let count = 0
      for (let line = -3; line <= 13; line++) if (line >= nd.y - half && line <= nd.y + half) count++
      expect(nd.crossings).toBe(count)
    }
  })

  it('estimates π within its statistical error', () => {
    for (const l of [0.6, 1, 2.2]) {
      const rnd = mulberry32(5)
      const n = 200000
      let crossings = 0
      let squares = 0
      let hits = 0
      for (let i = 0; i < n; i++) {
        const c = drop(l, 20, 20, rnd).crossings
        crossings += c
        squares += c * c
        if (c > 0) hits++
      }
      expect(crossings / n).toBeCloseTo(expectedCrossings(l, 1), 2)
      const p = crossingProbability(l, 1)
      expect(Math.abs(hits / n - p)).toBeLessThan(4 * Math.sqrt((p * (1 - p)) / n))
      // The estimate's standard error, from the spread of the crossing counts.
      const mean = crossings / n
      const sd = Math.sqrt(squares / n - mean * mean)
      const err = (Math.PI * sd) / (mean * Math.sqrt(n))
      expect(err).toBeLessThan(0.012)
      expect(Math.abs(estimatePi(l, n, crossings) - Math.PI)).toBeLessThan(4 * err)
    }
  })
})
