import { describe, expect, it } from 'vitest'
import { criticalCoupling, erf, frequencies, incoherent, order, steadyR, step, workspace } from '@/physics/kuramoto'
import { mulberry32 } from '@/lib/random'

function run(n: number, dist: 'lorentzian' | 'gaussian' | 'uniform', w: number, K: number, T: number, dt = 0.05) {
  const omega = frequencies(n, dist, w)
  const theta = incoherent(n, mulberry32(11))
  const work = workspace(n)
  let rSum = 0
  let count = 0
  for (let t = 0; t < T; t += dt) {
    step(theta, omega, K, dt, work)
    if (t > T / 2) {
      rSum += order(theta)[0]
      count++
    }
  }
  return { r: rSum / count, theta, omega }
}

describe('Kuramoto synchronisation', () => {
  it('places natural frequencies at the quantiles of each distribution', () => {
    expect(erf(0.5)).toBeCloseTo(0.5204998778, 9)
    expect(erf(-1.2)).toBeCloseTo(-0.9103139782, 9)
    expect(erf(3.5)).toBeCloseTo(0.9999992569, 9)
    const g = frequencies(20_000, 'gaussian', 1.5)
    const mean = g.reduce((a, b) => a + b, 0) / g.length
    const sd = Math.sqrt(g.reduce((a, b) => a + b * b, 0) / g.length)
    expect(mean).toBeCloseTo(0, 10)
    expect(sd).toBeCloseTo(1.5, 2)
    // Half the Lorentzian's mass lies within ±γ.
    const l = frequencies(1000, 'lorentzian', 0.7)
    expect(l.filter((x) => Math.abs(x) < 0.7).length).toBe(500)
    expect(criticalCoupling('lorentzian', 0.5)).toBeCloseTo(1, 12)
    expect(criticalCoupling('gaussian', 1)).toBeCloseTo(Math.sqrt(8 / Math.PI), 12)
  })

  it('stays incoherent below K_c and synchronises to r = √(1 − 2γ/K) above it (Lorentzian)', () => {
    const gamma = 0.5
    expect(run(2000, 'lorentzian', gamma, 0.6, 60).r).toBeLessThan(0.08)
    for (const K of [1.5, 2, 3]) {
      expect(Math.abs(run(2000, 'lorentzian', gamma, K, 80).r - Math.sqrt(1 - (2 * gamma) / K))).toBeLessThan(0.03)
    }
  })

  it('matches the self-consistent r for a Gaussian, and the self-consistency solver agrees with the Lorentzian formula', () => {
    // Solving r = K r ∫cos²θ g(Kr sinθ) dθ numerically for the Lorentzian reproduces √(1 − 2γ/K).
    const K = 2.4
    const g = (om: number) => 0.5 / Math.PI / (0.25 + om * om)
    let lo = 1e-6
    let hi = 1
    for (let k = 0; k < 50; k++) {
      const r = (lo + hi) / 2
      let s = 0
      for (let i = 0; i < 4000; i++) {
        const th = -Math.PI / 2 + ((i + 0.5) * Math.PI) / 4000
        s += Math.cos(th) ** 2 * g(K * r * Math.sin(th))
      }
      if ((K * s * Math.PI) / 4000 > 1) lo = r
      else hi = r
    }
    expect(lo).toBeCloseTo(Math.sqrt(1 - 1 / K), 5)
    const sigma = 1
    const Kg = 2.2
    expect(Math.abs(run(2000, 'gaussian', sigma, Kg, 80).r - steadyR('gaussian', sigma, Kg))).toBeLessThan(0.03)
    expect(steadyR('gaussian', sigma, 1.5)).toBe(0)
  })

  it('locks exactly the oscillators with |ω| ≤ K r, which then share one frequency', () => {
    const K = 2
    const { theta, omega } = run(1000, 'lorentzian', 0.5, K, 80)
    const r = order(theta)[0]
    const before = Float64Array.from(theta)
    const work = workspace(1000)
    const T = 20
    for (let t = 0; t < T; t += 0.05) step(theta, omega, K, 0.05, work)
    for (let i = 0; i < 1000; i++) {
      const rate = (theta[i]! - before[i]!) / T
      if (Math.abs(omega[i]!) < 0.95 * K * r) expect(Math.abs(rate)).toBeLessThan(0.01)
      if (Math.abs(omega[i]!) > 1.05 * K * r) expect(Math.abs(rate)).toBeGreaterThan(0.1)
    }
  })

  it('synchronises identical oscillators completely for any positive coupling', () => {
    const { theta } = run(200, 'uniform', 0, 0.2, 200)
    expect(order(theta)[0]).toBeGreaterThan(0.9999)
  })
})
