import { describe, expect, it } from 'vitest'
import {
  CrankNicolson,
  buildPotential,
  createGrid,
  energy,
  freeWidth,
  meanX,
  norm,
  packetTransmission,
  probabilityIn,
  rectangularBarrierT,
  setAbsorbingEdges,
  setGaussian,
  setPotential,
  snapToGrid,
  transmission,
  widthX,
} from '@/physics/quantum'

describe('transfer-matrix transmission', () => {
  it('matches the closed form for a rectangular barrier, below and above the barrier top', () => {
    const p = buildPotential('barrier', 0, 1.3, 2, 0)
    for (const E of [0.05, 0.4, 0.9, 1.29, 1.31, 1.8, 3, 6]) {
      expect(transmission(p, E)).toBeCloseTo(rectangularBarrierT(1.3, 2, E), 10)
    }
  })

  it('is 1 at the above-barrier resonances q·a = nπ', () => {
    const V0 = 1
    const a = 3
    for (let n = 1; n <= 3; n++) {
      const q = (n * Math.PI) / a
      const E = V0 + (q * q) / 2
      expect(transmission(buildPotential('barrier', 0, V0, a, 0), E)).toBeCloseTo(1, 10)
    }
  })

  it('gives the textbook step result T = 4 k q / (k + q)² and total reflection below the step', () => {
    const p = buildPotential('step', 5, 1, 0, 0)
    const E = 2.5
    const k = Math.sqrt(2 * E)
    const q = Math.sqrt(2 * (E - 1))
    expect(transmission(p, E)).toBeCloseTo((4 * k * q) / (k + q) ** 2, 12)
    expect(transmission(p, 0.8)).toBe(0)
  })

  it('reaches T = 1 through a symmetric double barrier at a resonance, far above the single-barrier value', () => {
    const p = buildPotential('double', 0, 1, 2, 6)
    // Scan for the first resonance below the barrier top.
    let best = { E: 0, T: 0 }
    for (let E = 0.02; E < 1; E += 0.0005) {
      const T = transmission(p, E)
      if (T > best.T) best = { E, T }
    }
    // Refine by golden-section search on the peak.
    let lo = best.E - 0.001
    let hi = best.E + 0.001
    for (let i = 0; i < 80; i++) {
      const m1 = lo + (hi - lo) * 0.382
      const m2 = lo + (hi - lo) * 0.618
      if (transmission(p, m1) < transmission(p, m2)) lo = m1
      else hi = m2
    }
    const Tpeak = transmission(p, (lo + hi) / 2)
    expect(Tpeak).toBeGreaterThan(0.9999)
    // One of the two barriers on its own lets through less than a fifth at that energy.
    expect(rectangularBarrierT(1, 2, (lo + hi) / 2)).toBeLessThan(0.2)
  })

  it('conserves flux: T + R = 1 is implied by T ≤ 1 everywhere', () => {
    const p = buildPotential('double', 0, 2, 0.7, 3)
    for (let E = 0.01; E < 6; E += 0.013) {
      const T = transmission(p, E)
      expect(T).toBeGreaterThanOrEqual(0)
      expect(T).toBeLessThanOrEqual(1 + 1e-12)
    }
  })
})

describe('Crank–Nicolson wave packets', () => {
  it('conserves the norm to rounding error without absorbing edges', () => {
    const g = createGrid(1024, 0.1)
    setPotential(g, buildPotential('barrier', 51.2, 1.5, 2, 0))
    setGaussian(g, 30, 4, 1.5)
    const cn = new CrankNicolson(g, 0.05)
    for (let i = 0; i < 2000; i++) cn.step()
    expect(Math.abs(norm(g) - 1)).toBeLessThan(1e-12)
  })

  it('conserves the energy ⟨H⟩ to rounding error', () => {
    const g = createGrid(1024, 0.1)
    setPotential(g, buildPotential('double', 51.2, 1, 1, 5))
    setGaussian(g, 30, 4, 1.2)
    const cn = new CrankNicolson(g, 0.05)
    const e0 = energy(g)
    for (let i = 0; i < 1500; i++) cn.step()
    expect(Math.abs(energy(g) - e0) / e0).toBeLessThan(1e-11)
  })

  it('spreads a free packet as σ(t) = σ0 √(1 + (t/2σ0²)²) and moves it at the group velocity k0', () => {
    const g = createGrid(4096, 0.05)
    const sigma0 = 2
    const k0 = 1
    setGaussian(g, 50, sigma0, k0)
    const cn = new CrankNicolson(g, 0.01)
    const steps = 3000
    for (let i = 0; i < steps; i++) cn.step()
    const t = cn.time
    // Agreement to 0.3 % (the residual is the O(Δx²) dispersion of the finite-difference Laplacian).
    expect(Math.abs(widthX(g) / freeWidth(sigma0, t) - 1)).toBeLessThan(3e-3)
    expect(meanX(g)).toBeCloseTo(50 + k0 * t, 1)
  })

  it('accounts for every bit of probability with absorbing edges: |ψ|² + absorbed = 1', () => {
    const g = createGrid(2048, 0.1)
    setAbsorbingEdges(g, 20, 0.5)
    setPotential(g, buildPotential('barrier', 102.4, 1, 1.5, 0))
    setGaussian(g, 60, 5, 1.4)
    const cn = new CrankNicolson(g, 0.05)
    for (let i = 0; i < 5000; i++) cn.step()
    expect(norm(g)).toBeLessThan(1e-4)
    expect(Math.abs(norm(g) + cn.absorbedLeft + cn.absorbedRight - 1)).toBeLessThan(1e-12)
  })

  for (const [kind, V0, a, gap, k0] of [
    ['barrier', 1.3, 2, 0, 1.5],
    ['barrier', 0.8, 1, 0, 1.0],
    ['well', 1, 4, 0, 0.7],
    ['step', 0.9, 0, 0, 1.5],
    ['double', 1, 1, 5, 1.2],
  ] as const) {
    it(`simulated transmission through a ${kind} matches the packet-averaged exact T(E)`, () => {
      const dx = 0.05
      const g = createGrid(8192, dx)
      const xc = 204.8
      const pot = snapToGrid(buildPotential(kind, xc, V0, a, gap), dx)
      setPotential(g, pot)
      setAbsorbingEdges(g, 25, 0.4)
      const sigma = 10
      setGaussian(g, xc - 70, sigma, k0)
      const cn = new CrankNicolson(g, 0.1)
      // Run until the packet has left the scattering region in both directions.
      const right = pot.edges[pot.edges.length - 1]!
      const left = pot.edges[0]!
      let T = 0
      for (let i = 0; i < 40000; i++) {
        cn.step()
        if (i % 100 === 0 && i * 0.1 * k0 > 140) {
          const inside = probabilityIn(g, left - 3 * sigma, right + 3 * sigma)
          if (inside < 1e-6) break
        }
      }
      T = probabilityIn(g, right, Infinity) + cn.absorbedRight
      const expected = packetTransmission(pot, k0, sigma)
      expect(Math.abs(T - expected)).toBeLessThan(0.01 * Math.max(expected, 0.05))
    }, 30_000)
  }
})
