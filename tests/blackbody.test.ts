import { describe, expect, it } from 'vitest'
import { mulberry32 } from '@/lib/random'
import {
  C,
  H,
  KB,
  SIGMA,
  WIEN_B,
  bandFraction,
  bandRadiance,
  blackbodyRGB,
  chromaticity,
  meanPhotonEnergy,
  peakWavelength,
  planck,
  rayleighJeans,
  samplePhotonWavelength,
  samplePhotonX,
  totalRadiance,
  wienApprox,
} from '@/physics/blackbody'

describe('Planck spectrum', () => {
  it('matches the measured constants', () => {
    expect(SIGMA).toBeCloseTo(5.670374419e-8, 15)
    expect(WIEN_B).toBeCloseTo(2.897771955e-3, 11)
  })

  it('integrates to σT⁴/π and peaks at b/T', () => {
    for (const T of [300, 3000, 5772, 20000]) {
      const lp = peakWavelength(T)
      expect(bandRadiance(lp / 100, lp * 2000, T, 4000) / totalRadiance(T)).toBeCloseTo(1, 5)
      // The derivative changes sign at the peak.
      expect(planck(lp, T)).toBeGreaterThan(planck(lp * 0.995, T))
      expect(planck(lp, T)).toBeGreaterThan(planck(lp * 1.005, T))
    }
    // The tabulated fraction emitted below λ, as a function of λT (µm K): 25.0 % below the peak.
    expect(bandFraction(1e-9, peakWavelength(5000), 5000)).toBeCloseTo(0.2501, 3)
    for (const [lt, f] of [[2200, 0.10088], [4000, 0.48087], [6000, 0.73779]]) {
      expect(bandFraction(1e-9, (lt! * 1e-6) / 5000, 5000)).toBeCloseTo(f!, 4)
    }
  })

  it('reduces to Rayleigh–Jeans at long and Wien at short wavelengths', () => {
    const T = 5000
    const lp = peakWavelength(T)
    expect(planck(lp * 1000, T) / rayleighJeans(lp * 1000, T)).toBeCloseTo(1, 2)
    expect(planck(lp / 20, T) / wienApprox(lp / 20, T)).toBeCloseTo(1, 6)
    // The classical law overshoots everywhere, and without bound at short wavelengths.
    expect(rayleighJeans(lp, T)).toBeGreaterThan(planck(lp, T))
    expect(rayleighJeans(lp / 10, T) / planck(lp / 10, T)).toBeGreaterThan(1e10)
  })
})

describe('photons', () => {
  it('samples hν/kT from x²/(eˣ − 1): mean 2.701, energy-weighted mean 3.832', () => {
    const rnd = mulberry32(3)
    const n = 200_000
    let s = 0
    let s2 = 0
    let below1 = 0
    for (let i = 0; i < n; i++) {
      const x = samplePhotonX(rnd)
      s += x
      s2 += x * x
      if (x < 1) below1++
    }
    expect(s / n).toBeCloseTo(2.701, 1)
    expect(Math.abs(s / n - 2.701178) / 2.701178).toBeLessThan(0.005)
    // ⟨x²⟩/⟨x⟩ = π⁴/(25.98…) = 3.8322: the mean energy per unit of energy.
    expect(Math.abs(s2 / s - 3.83223) / 3.83223).toBeLessThan(0.01)
    // P(x < 1) = (1/2ζ(3)) ∫₀¹ x²/(eˣ − 1) dx = 0.3539/2.4041 = 0.1472.
    expect(below1 / n).toBeCloseTo(0.1472, 2)
  })

  it('gives wavelengths whose energy histogram follows B_λ', () => {
    const T = 4000
    const rnd = mulberry32(11)
    const lp = peakWavelength(T)
    const edges = [0.5, 0.8, 1, 1.25, 2, 4].map((f) => f * lp)
    const w = new Float64Array(edges.length - 1)
    let total = 0
    for (let i = 0; i < 200_000; i++) {
      const l = samplePhotonWavelength(T, rnd)
      const e = (H * C) / l
      total += e
      for (let b = 0; b < w.length; b++) if (l >= edges[b]! && l < edges[b + 1]!) w[b] += e
    }
    for (let b = 0; b < w.length; b++) {
      const expected = bandFraction(edges[b]!, edges[b + 1]!, T)
      expect(Math.abs(w[b]! / total - expected)).toBeLessThan(0.006)
    }
    expect(meanPhotonEnergy(T) / (KB * T)).toBeCloseTo(2.701, 3)
  })
})

describe('colour', () => {
  it('follows the Planckian locus from red through white to blue', () => {
    // Published chromaticities of the Planckian locus (CIE 1931 2°).
    const locus: [number, number, number][] = [
      [2000, 0.5267, 0.4133],
      [3000, 0.4369, 0.4041],
      [5000, 0.3451, 0.3516],
      [6500, 0.3135, 0.3236],
      [10000, 0.2807, 0.2884],
    ]
    for (const [T, x, y] of locus) {
      const [cx, cy] = chromaticity(T)
      expect(Math.abs(cx - x)).toBeLessThan(0.006)
      expect(Math.abs(cy - y)).toBeLessThan(0.006)
    }
    const [r1, g1, b1] = blackbodyRGB(1800)
    expect(r1).toBeCloseTo(1, 9)
    expect(g1).toBeGreaterThan(b1)
    const [r6, g6, b6] = blackbodyRGB(6500)
    expect(Math.min(r6, g6, b6)).toBeGreaterThan(0.9)
    const [r2, , b2] = blackbodyRGB(20000)
    expect(b2).toBeCloseTo(1, 9)
    expect(r2).toBeLessThan(0.85)
  })
})
