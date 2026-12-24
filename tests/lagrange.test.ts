import { describe, expect, it } from 'vitest'
import { advance, gradOmega, jacobi, lagrangePoints, ROUTH, trojansStable, type Body } from '@/physics/lagrange'

describe('restricted three-body problem', () => {
  it('finds five points where gravity and the centrifugal pull balance', () => {
    const mu = 0.0121 // Earth and Moon
    const L = lagrangePoints(mu)
    for (const [x, y] of L) {
      const [gx, gy] = gradOmega(mu, x, y)
      expect(Math.hypot(gx, gy)).toBeLessThan(1e-9)
    }
    // Earth–Moon L1 sits about 0.849 of the way to the Moon, L2 at 1.156; L3 just beyond the far side.
    expect(L[0]![0]).toBeCloseTo(0.8369, 3)
    expect(L[1]![0]).toBeCloseTo(1.1557, 3)
    expect(L[2]![0]).toBeCloseTo(-1.0051, 3)
    // L1 and L2 close in on the small mass as μ shrinks, as the Hill radius (μ/3)^(1/3).
    const tiny = 3e-6
    const Lt = lagrangePoints(tiny)
    expect((1 - tiny - Lt[0]![0]) / Math.cbrt(tiny / 3)).toBeCloseTo(1, 2)
  })

  it('conserves the Jacobi constant along a chaotic orbit', () => {
    const mu = 0.1
    const b: Body = { x: 0.5, y: 0.5, vx: 0, vy: 0 }
    const C0 = jacobi(mu, b)
    advance(mu, b, 30)
    expect(jacobi(mu, b)).toBeCloseTo(C0, 6)
  })

  it('keeps Trojans near L4 below Routh’s mass ratio, and loses them above it', () => {
    expect(ROUTH).toBeCloseTo(0.03852, 5)
    expect(trojansStable(0.03)).toBe(true)
    expect(trojansStable(0.05)).toBe(false)
    const drift = (mu: number) => {
      const [x0, y0] = lagrangePoints(mu)[3]!
      const b: Body = { x: x0 + 0.005, y: y0, vx: 0, vy: 0 }
      let far = 0
      for (let i = 0; i < 100; i++) {
        advance(mu, b, 1)
        far = Math.max(far, Math.hypot(b.x - x0, b.y - y0))
      }
      return far
    }
    expect(drift(0.01)).toBeLessThan(0.1)
    expect(drift(0.1)).toBeGreaterThan(0.3)
  })
})
