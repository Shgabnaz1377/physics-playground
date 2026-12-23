import { describe, expect, it } from 'vitest'
import { mulberry32, gaussian } from '@/lib/random'
import {
  banana,
  correlatedGaussian,
  createChain,
  effectiveSampleSize,
  hamiltonian,
  hmc,
  leapfrog,
  metropolis,
  twoModes,
  type Target,
} from '@/physics/mcmc'

function gradCheck(t: Target) {
  const g: [number, number] = [0, 0]
  const h = 1e-5
  for (const [x, y] of [
    [0.3, -0.7],
    [1.9, 2.2],
    [-2.4, 0.5],
  ] as const) {
    t.grad(x, y, g)
    expect(g[0]).toBeCloseTo((t.logp(x + h, y) - t.logp(x - h, y)) / (2 * h), 4)
    expect(g[1]).toBeCloseTo((t.logp(x, y + h) - t.logp(x, y - h)) / (2 * h), 4)
  }
}

function moments(xs: number[]) {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length
  return [m, xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length] as const
}

describe('MCMC', () => {
  it('gradients match finite differences on every target', () => {
    gradCheck(correlatedGaussian(0.9))
    gradCheck(banana())
    gradCheck(twoModes())
  })

  it('Metropolis recovers the mean and variance of a correlated Gaussian', () => {
    const t = correlatedGaussian(0.8)
    const c = createChain(t, 0, 0)
    const rnd = mulberry32(3)
    const xs: number[] = []
    const ys: number[] = []
    for (let i = 0; i < 200_000; i++) {
      metropolis(c, t, 0.8, rnd)
      xs.push(c.x)
      ys.push(c.y)
    }
    const [mx, vx] = moments(xs)
    const [my, vy] = moments(ys)
    expect(Math.abs(mx)).toBeLessThan(0.05)
    expect(Math.abs(my)).toBeLessThan(0.05)
    expect(vx).toBeCloseTo(1, 1)
    expect(vy).toBeCloseTo(1, 1)
    let cov = 0
    for (let i = 0; i < xs.length; i++) cov += (xs[i]! - mx) * (ys[i]! - my)
    expect(cov / xs.length).toBeCloseTo(0.8, 1)
  })

  it('leapfrog is time-reversible and its energy error falls as eps²', () => {
    const t = banana()
    const q: [number, number] = [1.2, -0.3]
    const m: [number, number] = [0.4, 0.9]
    const end = leapfrog(t, q, m, 0.05, 40)
    const back = leapfrog(t, end.q, [-end.m[0], -end.m[1]], 0.05, 40)
    expect(back.q[0]).toBeCloseTo(q[0], 9)
    expect(back.q[1]).toBeCloseTo(q[1], 9)
    const H0 = hamiltonian(t, q, m)
    const err = (eps: number) => {
      const e = leapfrog(t, q, m, eps, Math.round(1 / eps))
      return Math.abs(hamiltonian(t, e.q, e.m) - H0)
    }
    const ratio = err(0.02) / err(0.01)
    expect(ratio).toBeGreaterThan(3)
    expect(ratio).toBeLessThan(5)
  })

  it('HMC samples the banana with the right moments', () => {
    const t = banana()
    const c = createChain(t, 0, -1)
    const rnd = mulberry32(11)
    const xs: number[] = []
    const ys: number[] = []
    for (let i = 0; i < 40_000; i++) {
      hmc(c, t, 0.12, 20, rnd)
      xs.push(c.x)
      ys.push(c.y)
    }
    const [mx, vx] = moments(xs)
    const [my, vy] = moments(ys)
    expect(Math.abs(mx)).toBeLessThan(0.1)
    expect(Math.abs(my)).toBeLessThan(0.1)
    expect(vx).toBeGreaterThan(3.6)
    expect(vx).toBeLessThan(4.4)
    expect(vy).toBeGreaterThan(2.36 * 0.88)
    expect(vy).toBeLessThan(2.36 * 1.12)
    expect(c.accepted / c.steps).toBeGreaterThan(0.6)
  })

  it('HMC mixes far better than Metropolis on a narrow correlated Gaussian', () => {
    const t = correlatedGaussian(0.95)
    const rnd = mulberry32(5)
    const a = createChain(t, 0, 0)
    const b = createChain(t, 0, 0)
    const xa: number[] = []
    const xb: number[] = []
    for (let i = 0; i < 20_000; i++) {
      metropolis(a, t, 0.5, rnd)
      hmc(b, t, 0.15, 12, rnd)
      xa.push(a.x)
      xb.push(b.x)
    }
    expect(effectiveSampleSize(xb)).toBeGreaterThan(5 * effectiveSampleSize(xa))
  })

  it('effective sample size: about n for independent draws, much less for a sticky chain', () => {
    const rnd = mulberry32(1)
    const iid = Array.from({ length: 20_000 }, () => gaussian(rnd))
    const ess = effectiveSampleSize(iid)
    expect(ess).toBeGreaterThan(16_000)
    expect(ess).toBeLessThan(24_000)
    // AR(1) with φ = 0.9 has τ = (1 + φ)/(1 − φ) = 19.
    const ar: number[] = [0]
    for (let i = 1; i < 100_000; i++) ar.push(0.9 * ar[i - 1]! + gaussian(rnd))
    const tau = ar.length / effectiveSampleSize(ar)
    expect(tau).toBeGreaterThan(16)
    expect(tau).toBeLessThan(22)
  })
})
