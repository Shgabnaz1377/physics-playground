import { describe, expect, it } from 'vitest'
import {
  FIGURE8_PERIOD,
  NBody,
  ROUTH_LIMIT,
  YOSHIDA_W0,
  YOSHIDA_W1,
  figureEight,
  kepler,
  keplerPeriod,
  toRotatingFrame,
  trojan,
  type Integrator,
} from '@/physics/orbits'

function run(sc: ReturnType<typeof kepler>, method: Integrator, h: number, t: number): NBody {
  const b = new NBody(sc.m, sc.state)
  const n = Math.round(t / h)
  for (let i = 0; i < n; i++) b.step(h, method)
  return b
}

/** Position error of the planet relative to the star after one exact Kepler period. */
function keplerError(method: Integrator, h: number): number {
  const sc = kepler(0.5)
  const T = keplerPeriod(1, 1 + 1e-3)
  const b = run(sc, method, T / Math.round(T / h), T)
  const rx = b.s[4]! - b.s[0]!
  const ry = b.s[5]! - b.s[1]!
  return Math.hypot(rx - 0.5, ry)
}

describe('N-body integrators', () => {
  it('Yoshida weights sum to one and the middle step goes backwards', () => {
    expect(2 * YOSHIDA_W1 + YOSHIDA_W0).toBeCloseTo(1, 14)
    expect(YOSHIDA_W0).toBeLessThan(0)
  })

  for (const [method, order] of [
    ['euler', 1],
    ['verlet', 2],
    ['rk4', 4],
    ['yoshida', 4],
  ] as const) {
    it(`${method} converges at order ${order} on a Kepler orbit`, () => {
      const h = method === 'euler' ? 2e-5 : method === 'verlet' ? 4e-3 : 2e-2
      const e1 = keplerError(method, h)
      const e2 = keplerError(method, h / 2)
      const observed = Math.log2(e1 / e2)
      expect(observed).toBeGreaterThan(order - 0.3)
      expect(observed).toBeLessThan(order + 0.3)
    })
  }

  it("closes the orbit after Kepler's period T = 2π√(a³/GM)", () => {
    expect(keplerError('yoshida', 1e-3)).toBeLessThan(1e-7)
  })

  it('conserves momentum and angular momentum to rounding error with leapfrog', () => {
    const sc = figureEight()
    const b = new NBody(sc.m, sc.state)
    const L0 = b.angularMomentum()
    for (let i = 0; i < 20000; i++) b.step(1e-3, 'verlet')
    const [px, py] = b.momentum()
    expect(Math.abs(px) + Math.abs(py)).toBeLessThan(1e-12)
    expect(Math.abs(b.angularMomentum() - L0)).toBeLessThan(1e-12)
  })

  it('keeps the leapfrog energy error bounded over 300 orbits while Euler and RK4 drift', () => {
    const sc = kepler(0.6)
    const T = sc.period
    const h = T / 400
    const drift = (method: Integrator) => {
      const b = new NBody(sc.m, sc.state)
      const e0 = b.energy()
      // Worst relative energy error over the next orbit.
      const worstOverOneOrbit = () => {
        let worst = 0
        for (let k = 0; k < 400; k++) {
          b.step(h, method)
          worst = Math.max(worst, Math.abs(b.energy() / e0 - 1))
        }
        return worst
      }
      const early = worstOverOneOrbit()
      for (let i = 0; i < 298 * 400; i++) b.step(h, method)
      const late = worstOverOneOrbit()
      return { early, late }
    }
    const v = drift('verlet')
    expect(v.late).toBeLessThan(v.early * 1.5)
    const r = drift('rk4')
    expect(r.late).toBeGreaterThan(r.early * 20)
    const eu = drift('euler')
    expect(eu.late).toBeGreaterThan(0.1)
  })

  it('returns the figure-eight choreography to its start after one period', () => {
    const sc = figureEight()
    const b = new NBody(sc.m, sc.state)
    const n = 20000
    for (let i = 0; i < n; i++) b.step(FIGURE8_PERIOD / n, 'yoshida')
    let err = 0
    for (let i = 0; i < 12; i++) err = Math.max(err, Math.abs(b.s[i]! - sc.state[i]!))
    expect(err).toBeLessThan(1e-6)
  })

  it('has the three figure-eight bodies swap places every third of a period', () => {
    const sc = figureEight()
    const b = new NBody(sc.m, sc.state)
    const n = 9000
    for (let i = 0; i < n; i++) b.step(FIGURE8_PERIOD / 3 / n, 'yoshida')
    // Body 0 moves to where body 2 started (choreography: each follows the next along the curve).
    const where = [0, 1, 2].map((j) =>
      [0, 1, 2].map((k) => Math.hypot(b.s[4 * k]! - sc.state[4 * j]!, b.s[4 * k + 1]! - sc.state[4 * j + 1]!)),
    )
    for (const row of where) expect(Math.min(...row)).toBeLessThan(1e-5)
  })

  it('agrees with Routh: Trojans librate around L4 below μ ≈ 0.0385 and escape above it', () => {
    expect(ROUTH_LIMIT).toBeCloseTo(0.03852, 5)
    const maxWander = (mu: number) => {
      const sc = trojan(mu)
      const b = new NBody(sc.m, sc.state)
      const l4 = [0.5 - mu, Math.sqrt(3) / 2]
      let worst = 0
      for (let i = 0; i < 60 * 600; i++) {
        b.step((2 * Math.PI) / 600, 'yoshida')
        if (i % 50 === 0) {
          const [x, y] = toRotatingFrame(b.s, 1, 2)
          worst = Math.max(worst, Math.hypot(x - l4[0]!, y - l4[1]!))
        }
      }
      return worst
    }
    expect(maxWander(0.001)).toBeLessThan(0.1)
    expect(maxWander(0.02)).toBeLessThan(0.1)
    expect(maxWander(0.06)).toBeGreaterThan(0.5)
  })
})
