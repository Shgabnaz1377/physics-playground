import { describe, expect, it } from 'vitest'
import { canonicalOccupancy, chemicalPotential, createGas, occupancy, sweep, type Stats } from '@/physics/quantumstats'
import { mulberry32 } from '@/lib/random'

const sum = (a: ArrayLike<number>) => Array.from(a).reduce((s, x) => s + x, 0)

describe('fermions, bosons and classical particles on a ladder of levels', () => {
  it('starts in the ground state: a filled Fermi sea, or everyone in the lowest level', () => {
    const f = createGas(20, 6, 'fermions')
    expect(Array.from(f.n.slice(0, 7))).toEqual([1, 1, 1, 1, 1, 1, 0])
    expect(f.energy).toBe(15)
    const b = createGas(20, 6, 'bosons')
    expect(b.n[0]).toBe(6)
    expect(b.energy).toBe(0)
  })

  it('the Metropolis walk keeps N and the energy bookkeeping, and never doubles up fermions', () => {
    const rnd = mulberry32(2)
    for (const stats of ['fermions', 'bosons', 'classical'] as Stats[]) {
      const g = createGas(30, 10, stats)
      sweep(g, 4, 20000, rnd)
      expect(sum(g.n)).toBe(10)
      expect(g.energy).toBe(Array.from(g.n).reduce((s, x, i) => s + x * i, 0))
      if (stats === 'fermions') expect(Math.max(...g.n)).toBe(1)
    }
  })

  it('samples the exact canonical occupations for each kind of particle', () => {
    const L = 14
    const N = 5
    const T = 2
    for (const stats of ['fermions', 'bosons', 'classical'] as Stats[]) {
      const rnd = mulberry32(11)
      const g = createGas(L, N, stats)
      sweep(g, T, 20000, rnd)
      const avg = new Float64Array(L)
      const samples = 30000
      for (let s = 0; s < samples; s++) {
        sweep(g, T, 40, rnd)
        for (let i = 0; i < L; i++) avg[i]! += g.n[i]!
      }
      const exact = canonicalOccupancy(stats, L, N, T)
      expect(sum(exact)).toBeCloseTo(N, 9)
      for (let i = 0; i < 5; i++) expect(avg[i]! / samples).toBeCloseTo(exact[i]!, 1)
    }
  })

  it('bosons crowd the lowest level far more than classical particles; fermions never exceed one', () => {
    const L = 30
    const N = 10
    const T = 1.5
    const bose = canonicalOccupancy('bosons', L, N, T)
    const boltz = canonicalOccupancy('classical', L, N, T)
    const fermi = canonicalOccupancy('fermions', L, N, T)
    expect(bose[0]!).toBeGreaterThan(boltz[0]! * 1.5)
    expect(Math.max(...fermi)).toBeLessThanOrEqual(1 + 1e-9)
    expect(fermi[0]!).toBeGreaterThan(0.99) // deep in the Fermi sea
  })

  it('the grand-canonical Fermi–Dirac, Bose–Einstein and Boltzmann laws hold N with the fitted μ', () => {
    for (const stats of ['fermions', 'bosons', 'classical'] as Stats[]) {
      const mu = chemicalPotential(stats, 40, 12, 3)
      let s = 0
      for (let i = 0; i < 40; i++) s += occupancy(stats, i, mu, 3)
      expect(s).toBeCloseTo(12, 6)
    }
    // Fermions: μ sits halfway into the gap between the last full level and the first empty one at low T.
    expect(chemicalPotential('fermions', 40, 12, 0.2)).toBeCloseTo(11.5, 3)
    expect(occupancy('fermions', 5, 5, 1)).toBeCloseTo(0.5, 12)
    // At high temperature and low density all three agree.
    expect(occupancy('bosons', 10, -5, 50) / occupancy('classical', 10, -5, 50)).toBeGreaterThan(1)
    const hot = (st: Stats) => canonicalOccupancy(st, 200, 3, 80)[0]!
    expect(hot('bosons') / hot('classical')).toBeCloseTo(1, 1)
    expect(hot('fermions') / hot('classical')).toBeCloseTo(1, 1)
  })
})
