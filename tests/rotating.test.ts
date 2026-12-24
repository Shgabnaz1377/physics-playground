import { describe, expect, it } from 'vitest'
import {
  aimToHit,
  landingAngle,
  foucaultExact,
  foucaultPeriodHours,
  foucaultStep,
  rotatingStep,
  straightInRotatingFrame,
  swingAngle,
  toRotatingVelocity,
  type State2,
} from '@/physics/rotating'

describe('rotating frames', () => {
  it('turns a straight inertial path into the solution of the Coriolis + centrifugal equations', () => {
    const omega = 0.8
    const [x0, y0, vx, vy] = [0.2, -0.5, 1.1, 0.4]
    const [ux, uy] = toRotatingVelocity(x0, y0, vx, vy, omega)
    let s: State2 = { x: x0, y: y0, vx: ux, vy: uy }
    const dt = 1e-3
    for (let k = 1; k <= 2000; k++) {
      s = rotatingStep(s, omega, dt)
      if (k % 500 === 0) {
        const [ex, ey] = straightInRotatingFrame(x0, y0, vx, vy, omega, k * dt)
        expect(s.x).toBeCloseTo(ex, 9)
        expect(s.y).toBeCloseTo(ey, 9)
      }
    }
  })

  it('deflects to the right when the frame turns anticlockwise, and keeps the Jacobi energy', () => {
    const omega = 0.5
    let s: State2 = { x: 0, y: 0, vx: 1, vy: 0 }
    const E = (q: State2) => 0.5 * (q.vx ** 2 + q.vy ** 2) - 0.5 * omega ** 2 * (q.x ** 2 + q.y ** 2)
    const E0 = E(s)
    for (let k = 0; k < 1000; k++) s = rotatingStep(s, omega, 1e-3)
    expect(s.y).toBeLessThan(0)
    // Small-time Coriolis deflection ≈ −Ω v t².
    expect(s.y).toBeCloseTo(-omega * 1 * 1 ** 2, 1)
    expect(E(s)).toBeCloseTo(E0, 10)
  })

  it("matches Foucault's exact small-swing solution", () => {
    const w0 = 2
    const oz = 0.05
    let s: State2 = { x: 1, y: 0, vx: 0, vy: 0 }
    const dt = 2e-3
    for (let k = 1; k <= 20000; k++) {
      s = foucaultStep(s, w0, oz, dt)
      if (k % 5000 === 0) {
        const [ex, ey] = foucaultExact(1, w0, oz, k * dt)
        expect(s.x).toBeCloseTo(ex, 7)
        expect(s.y).toBeCloseTo(ey, 7)
      }
    }
  })

  it('turns the swing plane at Ω sin φ: clockwise in the north, one turn per sidereal day at the pole', () => {
    const w0 = 3
    const oz = 0.02
    const T = (2 * Math.PI) / Math.sqrt(w0 * w0 + oz * oz)
    for (const t of [10, 25, 50]) {
      // The plane over one swing around time t.
      const pts = Array.from({ length: 200 }, (_, i) => {
        const [x, y] = foucaultExact(1, w0, oz, t + (i / 200) * T)
        return { x, y }
      })
      // The plane keeps turning during the swing, so compare with its angle half a swing in.
      const expected = (((-oz * (t + T / 2)) % Math.PI) + Math.PI) % Math.PI
      expect(swingAngle(pts)).toBeCloseTo(expected, 2)
    }
    expect(foucaultPeriodHours(90)).toBeCloseTo(23.934, 2)
    // Paris, where Foucault hung his pendulum in 1851: about 31.8 hours.
    expect(foucaultPeriodHours(48.85)).toBeCloseTo(31.8, 1)
    expect(foucaultPeriodHours(0)).toBe(Infinity)
  })

  it('needs you to aim ahead of the catcher on a turning carousel', () => {
    // Not turning: aim straight across and hit.
    expect(landingAngle(2, 0, 6, 0, 'edge')).toBeCloseTo(0, 12)
    expect(aimToHit(2, 0, 6, 'edge')).toBeCloseTo(0, 9)
    // Turning anticlockwise, a straight-across throw lands to the right (clockwise) of the catcher.
    const omega = (8 * 2 * Math.PI) / 60
    expect(landingAngle(2, omega, 6, 0, 'edge')).toBeLessThan(-0.3)
    const a = aimToHit(2, omega, 6, 'edge')
    expect(a).toBeGreaterThan(0)
    expect(landingAngle(2, omega, 6, a, 'edge')).toBeCloseTo(0, 9)
    // Mirror image when it turns the other way.
    expect(aimToHit(2, -omega, 6, 'edge')).toBeCloseTo(-a, 9)
  })
})
