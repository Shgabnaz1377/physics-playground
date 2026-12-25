import { describe, expect, it } from 'vitest'
import {
  advance,
  createTop,
  energy,
  gyroscopicPrecession,
  makeIntegrator,
  precessionRate,
  sleepsUpright,
  turningPoints,
  type TopParams,
} from '@/physics/top'

const par: TopParams = { I1: 0.01, I3: 0.005, mgl: 0.2 }
const deg = Math.PI / 180

describe('the heavy symmetric top', () => {
  it('keeps its energy while it precesses and nods (the two momenta are built into the equations)', () => {
    const s = createTop(par, 30 * deg, 40, 0.3)
    const rk = makeIntegrator(par, s)
    const E0 = energy(par, s)
    for (let i = 0; i < 400; i++) advance(s, rk, 0.025)
    expect(energy(par, s) / E0).toBeCloseTo(1, 8)
  })

  it('nods between the two tilts where the effective potential meets the energy', () => {
    for (const [tilt, push] of [
      [30, 0],
      [45, 1.5],
      [60, -0.8],
    ] as const) {
      const s = createTop(par, tilt * deg, 25, push)
      const [lo, hi] = turningPoints(par, s)
      const rk = makeIntegrator(par, s)
      let mn = Infinity
      let mx = -Infinity
      for (let i = 0; i < 4000; i++) {
        advance(s, rk, 0.002)
        mn = Math.min(mn, s.y[0]!)
        mx = Math.max(mx, s.y[0]!)
      }
      expect(mn).toBeCloseTo(lo, 3)
      expect(mx).toBeCloseTo(hi, 3)
    }
  })

  it('a fast top dropped without a push dips a little, and precesses on average at M g l / p₃', () => {
    const s = createTop(par, 40 * deg, 120, 0)
    const rk = makeIntegrator(par, s)
    const T = 6
    advance(s, rk, T, 2e-4)
    const avg = s.y[2]! / T
    expect(avg / gyroscopicPrecession(par, s.p3)).toBeCloseTo(1, 1)
    const [lo, hi] = turningPoints(par, s)
    expect(lo).toBeCloseTo(40 * deg, 6) // released at rest in θ: the top of its nod
    expect(hi - lo).toBeLessThan(0.01)
  })

  it('released with no push, the axis stops dead at the top of each nod: the tip draws cusps', () => {
    const s = createTop(par, 35 * deg, 30, 0)
    expect(precessionRate(par, s)).toBeCloseTo(0, 12)
    const rk = makeIntegrator(par, s)
    let back = 0
    for (let i = 0; i < 3000; i++) {
      advance(s, rk, 0.001)
      if (precessionRate(par, s) < -1e-9) back++
    }
    expect(back).toBe(0) // φ never runs backwards
  })

  it('sleeps upright only when spun fast enough: p₃² > 4 I₁ M g l', () => {
    const crit = Math.sqrt(4 * par.I1 * par.mgl) / par.I3
    expect(crit).toBeCloseTo(17.89, 2)
    expect(sleepsUpright(par, crit * 1.01)).toBe(true)
    expect(sleepsUpright(par, crit * 0.99)).toBe(false)
  })
})
