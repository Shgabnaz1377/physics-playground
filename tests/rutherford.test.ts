import { describe, expect, it } from 'vitest'
import {
  advance,
  asymptotes,
  closestApproach,
  crossSection,
  deflection,
  fractionBetween,
  impactFor,
  launchVelocity,
  scatteringAngle,
  type Alpha,
} from '@/physics/rutherford'

function fire(model: 'nucleus' | 'pudding', d: number, b: number, A = 200, run = 4000): Alpha {
  const p: Alpha = { x: -2000, y: b, vx: 1, vy: 0 }
  advance(p, model, d, A, run)
  return p
}

describe('Rutherford scattering', () => {
  it('gives Geiger and Marsden their 45 fm closest approach for 5 MeV alphas on gold', () => {
    expect(closestApproach(2, 79, 5)).toBeCloseTo(45.5, 1)
  })

  it('integrated orbits match tan(θ/2) = d/2b, and energy is conserved', () => {
    const d = 45
    for (const b of [2, 10, 22.5, 60, 200]) {
      const p = fire('nucleus', d, b)
      // The alpha starts 2000 fm out, slightly slowed and bent: compare with its true asymptote.
      const a = asymptotes(p, d)
      expect(deflection(p, d, a.in)).toBeCloseTo(scatteringAngle(d / a.vInf ** 2, a.b), 6)
      expect(deflection(p, d)).toBeCloseTo(scatteringAngle(d, b), 1)
      const r = Math.hypot(p.x, p.y)
      expect(p.vx ** 2 + p.vy ** 2 + d / r).toBeCloseTo(1 + d / Math.hypot(2000, b), 6)
    }
    // b = d/2 turns the alpha through a right angle.
    expect(scatteringAngle(45, 22.5)).toBeCloseTo(Math.PI / 2, 12)
  })

  it('reads the final direction mid-flight from the Runge–Lenz vector', () => {
    const d = 30
    const p: Alpha = { x: -3000, y: 20, vx: 1, vy: 0 }
    advance(p, 'nucleus', d, 0, 2900)
    // Still near the nucleus, yet the predicted exit angle is already exact.
    expect(Math.hypot(p.x, p.y)).toBeLessThan(200)
    const a = asymptotes(p, d)
    expect(deflection(p, d, a.in)).toBeCloseTo(scatteringAngle(d / a.vInf ** 2, a.b), 8)
    advance(p, 'nucleus', d, 0, 100000)
    expect(Math.atan2(p.vy, p.vx)).toBeCloseTo(a.out, 4)
  })

  it('the beam fractions integrate the 1/sin⁴(θ/2) cross-section', () => {
    const d = 40
    const R = 150
    // Integrate dσ/dΩ · 2π sin θ dθ numerically between 30° and 90°.
    const lo = Math.PI / 6
    const hi = Math.PI / 2
    let s = 0
    const n = 20000
    for (let i = 0; i < n; i++) {
      const t = lo + ((i + 0.5) / n) * (hi - lo)
      s += crossSection(d, t) * 2 * Math.PI * Math.sin(t) * ((hi - lo) / n)
    }
    expect(fractionBetween(d, R, lo, hi)).toBeCloseTo(s / (Math.PI * R * R), 6)
    expect(fractionBetween(d, R, 0, Math.PI)).toBeCloseTo(1, 12)
    expect(fractionBetween(d, R, Math.PI / 2, Math.PI)).toBeCloseTo((d / 2 / R) ** 2, 12)
    expect(impactFor(d, scatteringAngle(d, 33))).toBeCloseTo(33, 10)
  })

  it("Thomson's spread-out charge never turns an alpha back", () => {
    const d = 45
    let worst = 0
    for (let b = 0.5; b < 260; b += 5) worst = Math.max(worst, deflection(fire('pudding', d, b), d))
    expect(worst).toBeLessThan(Math.PI / 6)
    // A head-on alpha passes straight through the pudding's centre.
    expect(deflection(fire('pudding', d, 0), d)).toBeLessThan(1e-6)
    // ...but bounces straight back off a point nucleus.
    expect(deflection(fire('nucleus', d, 1e-3), d)).toBeGreaterThan(Math.PI - 1e-3)
  })
  it('launches each alpha on the orbit of one that came from infinity', () => {
    const d = 110
    for (const b of [-100, -5, 0.3, 40, 119]) {
      const [vx, vy] = launchVelocity(-345, b, d)
      const a = asymptotes({ x: -345, y: b, vx, vy }, d)
      expect(a.vInf).toBeCloseTo(1, 12)
      expect(a.b).toBeCloseTo(Math.abs(b), 10)
      expect(Math.abs(a.in)).toBeLessThan(0.5)
    }
  })
})
