import { describe, expect, it } from 'vitest'
import { CLASSIC, LorenzCloud, deriv, divergence, fixedPoints, hopfRho, lyapunov } from '@/physics/lorenz'
import { mulberry32 } from '@/lib/random'

describe('Lorenz system', () => {
  it('has zero velocity at the origin and at C±', () => {
    const v = new Float64Array(3)
    for (const [x, y, z] of [[0, 0, 0] as [number, number, number], ...fixedPoints(CLASSIC)]) {
      deriv(CLASSIC, x, y, z, v)
      expect(Math.hypot(v[0]!, v[1]!, v[2]!)).toBeLessThan(1e-12)
    }
  })

  it('puts the Hopf bifurcation at ρ ≈ 24.74 for σ = 10, β = 8/3', () => {
    expect(hopfRho(CLASSIC)).toBeCloseTo(24.7368, 4)
  })

  it('settles onto a fixed point below the Hopf value and stays chaotic above it', () => {
    const run = (rho: number) => {
      const c = new LorenzCloud(1, { ...CLASSIC, rho })
      c.pts.set([1, 1, 1])
      for (let i = 0; i < 40000; i++) c.step(0.005)
      const [fp] = fixedPoints({ ...CLASSIC, rho }).sort(
        (a, b) => Math.hypot(a[0] - c.pts[0]!, a[1] - c.pts[1]!) - Math.hypot(b[0] - c.pts[0]!, b[1] - c.pts[1]!),
      )
      return Math.hypot(c.pts[0]! - fp![0], c.pts[1]! - fp![1], c.pts[2]! - fp![2])
    }
    expect(run(15)).toBeLessThan(1e-6)
    expect(run(28)).toBeGreaterThan(1)
  })

  it('decays to the origin for ρ < 1', () => {
    const c = new LorenzCloud(1, { ...CLASSIC, rho: 0.5 })
    c.pts.set([3, -2, 5])
    for (let i = 0; i < 20000; i++) c.step(0.005)
    expect(Math.hypot(c.pts[0]!, c.pts[1]!, c.pts[2]!)).toBeLessThan(1e-6)
  })

  it('shrinks phase-space volume at the rate σ + 1 + β', () => {
    // A tiny tetrahedron's volume follows V(t) = V0 e^{div·t} because the divergence is constant.
    const c = new LorenzCloud(4, CLASSIC)
    const e = 1e-6
    const base = [2, 3, 20]
    c.pts.set([...base, base[0]! + e, base[1]!, base[2]!, base[0]!, base[1]! + e, base[2]!, base[0]!, base[1]!, base[2]! + e])
    const vol = () => {
      const p = c.pts
      const a = [p[3]! - p[0]!, p[4]! - p[1]!, p[5]! - p[2]!]
      const b = [p[6]! - p[0]!, p[7]! - p[1]!, p[8]! - p[2]!]
      const d = [p[9]! - p[0]!, p[10]! - p[1]!, p[11]! - p[2]!]
      return Math.abs(
        a[0]! * (b[1]! * d[2]! - b[2]! * d[1]!) - a[1]! * (b[0]! * d[2]! - b[2]! * d[0]!) + a[2]! * (b[0]! * d[1]! - b[1]! * d[0]!),
      )
    }
    const v0 = vol()
    const t = 0.2
    for (let i = 0; i < 400; i++) c.step(t / 400)
    expect(Math.log(vol() / v0) / t).toBeCloseTo(divergence(CLASSIC), 2)
  })

  it('has largest Lyapunov exponent ≈ 0.906 on the classic attractor', () => {
    expect(lyapunov(CLASSIC, { time: 400 })).toBeGreaterThan(0.86)
    expect(lyapunov(CLASSIC, { time: 400 })).toBeLessThan(0.95)
  })

  it('has a negative largest exponent when the fixed points are stable', () => {
    expect(lyapunov({ ...CLASSIC, rho: 15 }, { time: 100 })).toBeLessThan(0)
  })

  it('spreads a tiny ball over the whole attractor', () => {
    const c = new LorenzCloud(200, CLASSIC)
    c.seedBall(1, 1, 20, 1e-6, mulberry32(1))
    const s0 = c.spread()
    for (let i = 0; i < 6000; i++) c.step(0.005)
    expect(c.spread() / s0).toBeGreaterThan(1e6)
  })
})
