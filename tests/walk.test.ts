import { describe, expect, it } from 'vitest'
import { mulberry32 } from '@/lib/random'
import { Walkers, diffusionCoefficient, erf, histogram, normalMass, type WalkOptions } from '@/physics/walk'

const opts = (o: Partial<WalkOptions>): WalkOptions => ({ kind: 'lattice', drift: 0, alpha: 1.5, wall: Infinity, ...o })

// Monte Carlo over 20,000 walkers: a few seconds each, longer on a loaded CI machine.
describe('random walkers', { timeout: 30_000 }, () => {
  it('erf matches known values', () => {
    expect(erf(0)).toBe(0)
    expect(erf(1)).toBeCloseTo(0.8427007929, 6)
    expect(erf(-0.5)).toBeCloseTo(-0.5204998778, 6)
  })

  for (const kind of ['lattice', 'gaussian'] as const) {
    it(`${kind}: mean squared distance grows as 4Dt (Einstein)`, () => {
      const w = new Walkers(20000)
      const rnd = mulberry32(1)
      for (let t = 0; t < 200; t++) w.step(rnd, opts({ kind }))
      const D = diffusionCoefficient(kind)
      expect(Math.abs(w.msd() / (4 * D * w.t) - 1)).toBeLessThan(0.03)
    })
  }

  it('the distribution of x tends to a Gaussian (central limit theorem)', () => {
    const w = new Walkers(40000)
    const rnd = mulberry32(2)
    for (let t = 0; t < 400; t++) w.step(rnd, opts({ kind: 'lattice' }))
    const variance = 2 * 0.25 * w.t // per-axis variance 2Dt
    const bins = 30
    const half = 4 * Math.sqrt(variance)
    // Lattice positions are integers: use bins an even number of sites wide so parity doesn't matter.
    const width = 2 * Math.round(half / bins)
    const lo = -width * (bins / 2)
    const h = histogram(w.x, bins, lo, lo + width * bins)
    let tv = 0
    for (let k = 0; k < bins; k++) tv += Math.abs(h[k]! - normalMass(lo + k * width - 0.5, lo + (k + 1) * width - 0.5, 0, variance))
    expect(tv / 2).toBeLessThan(0.02)
  })

  it('drift moves the mean at velocity v without changing the spread', () => {
    const w = new Walkers(20000)
    const rnd = mulberry32(3)
    for (let t = 0; t < 100; t++) w.step(rnd, opts({ kind: 'gaussian', drift: 0.3 }))
    expect(w.meanX() / w.t).toBeCloseTo(0.3, 2)
    expect(Math.abs(w.varianceX() / w.t - 1)).toBeLessThan(0.03)
  })

  it('reflecting walls keep everyone inside and flatten the distribution', () => {
    const w = new Walkers(20000)
    const rnd = mulberry32(4)
    for (let t = 0; t < 1000; t++) w.step(rnd, opts({ kind: 'gaussian', wall: 10 }))
    let worst = 0
    for (let i = 0; i < w.n; i++) worst = Math.max(worst, Math.abs(w.x[i]!), Math.abs(w.y[i]!))
    expect(worst).toBeLessThanOrEqual(10)
    // Uniform on [−L, L]² has ⟨r²⟩ = 2L²/3.
    expect(Math.abs(w.msd() / ((2 * 100) / 3) - 1)).toBeLessThan(0.03)
  })

  it('Lévy flights spread like t^(1/α), faster than diffusion', () => {
    for (const alpha of [1.3, 1.7]) {
      const w = new Walkers(20000)
      const rnd = mulberry32(5)
      for (let t = 0; t < 40; t++) w.step(rnd, opts({ kind: 'levy', alpha }))
      const r1 = w.medianDistance()
      for (let t = 40; t < 640; t++) w.step(rnd, opts({ kind: 'levy', alpha }))
      const r2 = w.medianDistance()
      const exponent = Math.log(r2 / r1) / Math.log(640 / 40)
      expect(exponent).toBeGreaterThan(1 / alpha - 0.05)
      expect(exponent).toBeLessThan(1 / alpha + 0.05)
    }
  })
})
