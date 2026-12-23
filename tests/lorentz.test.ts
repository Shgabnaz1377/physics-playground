import { describe, expect, it } from 'vitest'
import { borisStep, cyclotronPeriod, energy, exbDrift, gradBDrift, larmorRadius, type Fields, type Particle } from '@/physics/lorentz'

function run(p: Particle, f: Fields, T: number, dt: number) {
  const n = Math.round(T / dt)
  for (let i = 0; i < n; i++) borisStep(p, f, dt)
}

describe('charged particle in uniform fields (Boris pusher)', () => {
  it('gyrates on a closed circle of the Larmor radius, keeping its speed exactly', () => {
    const f: Fields = { Ex: 0, Ey: 0, Bz: 2 }
    const p: Particle = { x: 0, y: 0, vx: 1.5, vy: 0, qm: 1 }
    const T = cyclotronPeriod(1, 2)
    expect(T).toBeCloseTo(Math.PI, 12)
    const r = larmorRadius(1.5, 1, 2)
    // Positions over one period lie on a circle of radius r (its centre is found as their mean).
    const n = 2000
    const xs: number[] = []
    const ys: number[] = []
    for (let i = 0; i < n; i++) {
      borisStep(p, f, T / n)
      xs.push(p.x)
      ys.push(p.y)
    }
    const cx = xs.reduce((a, b) => a + b) / n
    const cy = ys.reduce((a, b) => a + b) / n
    // For positive q and B along +z the particle turns clockwise, so the centre is below the start.
    expect(cy).toBeCloseTo(-r, 2)
    let maxErr = 0
    for (let i = 0; i < n; i++) maxErr = Math.max(maxErr, Math.abs(Math.hypot(xs[i]! - cx, ys[i]! - cy) - r))
    expect(maxErr).toBeLessThan(1e-5)
    expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(1.5, 12)
    // After one period it is back where it started.
    expect(Math.hypot(p.x, p.y)).toBeLessThan(1e-5)
  })

  it('conserves speed even with a huge time step', () => {
    const p: Particle = { x: 0, y: 0, vx: 0.3, vy: 0.4, qm: -2 }
    run(p, { Ex: 0, Ey: 0, Bz: 5 }, 100, 0.7)
    expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(0.5, 12)
  })

  it('drifts at E/B perpendicular to both fields, whatever the charge and mass', () => {
    const f: Fields = { Ex: 0.3, Ey: 0, Bz: 1.5 }
    const [dx, dy] = exbDrift(f)
    expect(dx).toBeCloseTo(0, 12)
    expect(dy).toBeCloseTo(-0.2, 12)
    for (const qm of [1, -1, 3]) {
      const p: Particle = { x: 0, y: 0, vx: 0.5, vy: 0, qm }
      const T = 20 * cyclotronPeriod(qm, 1.5)
      run(p, f, T, T / 40_000)
      // Average velocity over whole gyrations is the drift.
      expect(p.x / T).toBeCloseTo(0, 3)
      expect(p.y / T).toBeCloseTo(-0.2, 3)
    }
  })

  it('conserves kinetic plus electric potential energy', () => {
    const f: Fields = { Ex: 0.4, Ey: -0.2, Bz: 1 }
    const p: Particle = { x: 0, y: 0, vx: 1, vy: 0.5, qm: 1 }
    const e0 = energy(p, f)
    let worst = 0
    for (let i = 0; i < 100_000; i++) {
      borisStep(p, f, 0.001)
      worst = Math.max(worst, Math.abs(energy(p, f) - e0))
    }
    expect(worst / Math.abs(e0)).toBeLessThan(1e-3)
  })

  it('drifts sideways in a field that gets stronger across it, opposite ways for ±q', () => {
    const f: Fields = { Ex: 0, Ey: 0, Bz: 2, gradB: 0.05 }
    for (const qm of [1, -1]) {
      const p: Particle = { x: 0, y: 0, vx: 0.4, vy: 0, qm }
      // Guiding centre: the position minus the gyration, r + (v × ẑ)/(qB).
      const centre = () => {
        const B = 2 + 0.05 * p.y
        return p.x + p.vy / (qm * B)
      }
      const x0 = centre()
      const T = 200 * cyclotronPeriod(qm, 2)
      run(p, f, T, T / 200_000)
      const measured = (centre() - x0) / T
      const predicted = gradBDrift(0.4, qm, f)
      expect(Math.sign(measured)).toBe(Math.sign(predicted))
      expect(Math.abs(measured - predicted) / Math.abs(predicted)).toBeLessThan(0.05)
    }
  })
})
