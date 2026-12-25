import { describe, expect, it } from 'vitest'
import { besselJ, besselZero, discQuadrature, modeNorm, modeShape, modes, project, strike } from '@/physics/drum'

describe('circular drum', () => {
  it('Bessel functions match tabulated values', () => {
    expect(besselJ(0, 1)).toBeCloseTo(0.7651976865579666, 12)
    expect(besselJ(1, 2.5)).toBeCloseTo(0.4970941024642741, 12)
    expect(besselJ(3, 10)).toBeCloseTo(0.0583793793051868, 12)
    expect(besselJ(2, 0)).toBeCloseTo(0, 14)
  })

  it('Bessel zeros match tabulated values', () => {
    expect(besselZero(0, 1)).toBeCloseTo(2.404825557695773, 10)
    expect(besselZero(1, 1)).toBeCloseTo(3.831705970207512, 10)
    expect(besselZero(2, 1)).toBeCloseTo(5.135622301840683, 10)
    expect(besselZero(0, 2)).toBeCloseTo(5.520078110286311, 10)
    expect(besselZero(3, 3)).toBeCloseTo(13.01520072169843, 9)
  })

  it('each mode solves the wave equation: ∇²φ = −j² φ, and vanishes on the rim', () => {
    const h = 1e-4
    for (const md of modes(3, 3).slice(0, 10)) {
      const x = 0.31
      const y = -0.22
      const f = (x: number, y: number) => modeShape(md, Math.hypot(x, y), Math.atan2(y, x))
      const lap = (f(x + h, y) + f(x - h, y) + f(x, y + h) + f(x, y - h) - 4 * f(x, y)) / (h * h)
      expect(lap).toBeCloseTo(-md.j * md.j * f(x, y), 3)
      expect(Math.abs(modeShape(md, 1, 0.7))).toBeLessThan(1e-10)
    }
  })

  it('modes are orthogonal, with the closed-form norm', () => {
    const q = discQuadrature(120, 128)
    const ms = modes(2, 2)
    const inner = (a: number, b: number) => {
      let s = 0
      for (let i = 0; i < q.r.length; i++) s += modeShape(ms[a]!, q.r[i]!, q.th[i]!) * modeShape(ms[b]!, q.r[i]!, q.th[i]!) * q.w[i]!
      return s
    }
    for (let a = 0; a < ms.length; a++) {
      expect(inner(a, a) / modeNorm(ms[a]!)).toBeCloseTo(1, 3)
      for (let b = a + 1; b < ms.length; b++) expect(Math.abs(inner(a, b))).toBeLessThan(1e-3 * modeNorm(ms[a]!))
    }
  })

  it('projection recovers a known mix of modes', () => {
    const ms = modes(3, 3)
    const want = new Float64Array(ms.length)
    want[0] = 1
    want[3] = -0.5
    want[7] = 0.25
    const f = (r: number, th: number) => ms.reduce((s, md, k) => s + want[k]! * modeShape(md, r, th), 0)
    const got = project(f, ms, discQuadrature(120, 128))
    for (let k = 0; k < ms.length; k++) expect(got[k]).toBeCloseTo(want[k]!, 3)
  })

  it('a strike at the centre excites only the round (m = 0) modes; off-centre it excites the rest', () => {
    const ms = modes(4, 3)
    const centre = strike(ms, 0, 0, 0.08)
    ms.forEach((md, k) => {
      if (md.m > 0) expect(Math.abs(centre[k]!)).toBeLessThan(1e-6)
    })
    const off = strike(ms, 0.6, 0, 0.08)
    const k11 = ms.findIndex((md) => md.m === 1 && md.n === 1 && md.kind === 'c')
    const k11s = ms.findIndex((md) => md.m === 1 && md.n === 1 && md.kind === 's')
    expect(Math.abs(off[k11]!)).toBeGreaterThan(0.1 * Math.abs(off[0]!))
    // Struck on the x axis, the sin(θ) modes stay silent.
    expect(Math.abs(off[k11s]!)).toBeLessThan(1e-6)
  })

  it('the overtones are not harmonics of the fundamental', () => {
    const ms = modes(3, 2)
    const ratios = ms.filter((m) => m.kind === 'c').map((m) => m.j / ms[0]!.j)
    expect(ratios[1]).toBeCloseTo(1.5933, 3)
    expect(ratios[2]).toBeCloseTo(2.1355, 3)
    for (const r of ratios.slice(1)) expect(Math.abs(r - Math.round(r))).toBeGreaterThan(0.05)
  })
})

describe('tabulated drum basis', () => {
  it('fast strikes agree with the direct projection', async () => {
    const { DrumBasis } = await import('@/physics/drum')
    const b = new DrumBasis(3, 3)
    const fast = b.strike(0.45, 0.7, 0.1)
    const slow = strike(b.modes, 0.45, 0.7, 0.1)
    for (let k = 0; k < fast.length; k++) expect(fast[k]).toBeCloseTo(slow[k]!, 4)
  })
})

describe('besselJFast', () => {
  it('agrees with the integral form', async () => {
    const { besselJ, besselJFast } = await import('../src/physics/drum')
    for (const m of [0, 1, 2, 5, 6])
      for (const x of [0, 0.01, 0.7, 2.4048, 5, 11.3, 22.5, 30]) expect(besselJFast(m, x)).toBeCloseTo(besselJ(m, x), 9)
  })
})
