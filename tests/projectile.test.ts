import { describe, expect, it } from 'vitest'
import { BALLS, bestAngle, dragK, fly, G, terminalSpeed, vacuumRange } from '@/physics/projectile'

describe('projectiles with drag', () => {
  it('without drag: range v² sin 2θ / g, time 2v sin θ / g, height v² sin² θ / 2g', () => {
    for (const a of [20, 45, 70]) {
      const f = fly(30, a, 0)
      const th = (a * Math.PI) / 180
      expect(f.range).toBeCloseTo(vacuumRange(30, a), 6)
      expect(f.time).toBeCloseTo((2 * 30 * Math.sin(th)) / G, 6)
      expect(f.maxHeight).toBeCloseTo((30 * Math.sin(th)) ** 2 / (2 * G), 2)
      expect(f.landingSpeed).toBeCloseTo(30, 6)
    }
    expect(bestAngle(30, 0).angle).toBeCloseTo(45, 2)
  })

  it('a ball dropped from high up approaches the terminal speed √(g/k)', () => {
    const k = dragK(BALLS.baseball)
    const vt = terminalSpeed(k)
    expect(vt).toBeGreaterThan(30)
    expect(vt).toBeLessThan(45)
    const f = fly(0.001, -90, k, { h0: 3000 })
    expect(f.landingSpeed / vt).toBeCloseTo(1, 4)
  })

  it('drag shortens the range and lowers the best angle below 45°', () => {
    const k = dragK(BALLS.baseball)
    const f = fly(45, 40, k)
    expect(f.range).toBeLessThan(0.7 * vacuumRange(45, 40))
    const best = bestAngle(45, k)
    expect(best.angle).toBeLessThan(42)
    expect(best.angle).toBeGreaterThan(30)
    // Lighter, draggier balls drop the best angle further.
    expect(bestAngle(30, dragK(BALLS['ping-pong'])).angle).toBeLessThan(best.angle)
    // And the descent is steeper than the climb.
    expect(f.landingAngle).toBeGreaterThan(40)
    expect(f.landingSpeed).toBeLessThan(45)
  })

  it('RK4 converges at fourth order', () => {
    const k = dragK(BALLS.golf)
    const ref = fly(60, 30, k, { dt: 0.0005 }).range
    const e1 = Math.abs(fly(60, 30, k, { dt: 0.04 }).range - ref)
    const e2 = Math.abs(fly(60, 30, k, { dt: 0.02 }).range - ref)
    expect(e1 / e2).toBeGreaterThan(10)
  })

  it('the kinetic energy lost equals the work done by drag', () => {
    const b = BALLS.football
    const k = dragK(b)
    const f = fly(25, 35, k, { dt: 0.001 })
    // Work by drag: ∫ k m v³ dt, from the sampled path by finite differences.
    let work = 0
    const p = f.path
    for (let i = 2; i + 2 < p.length - 2; i += 2) {
      const vx = (p[i + 2]! - p[i - 2]!) / (2 * f.dt)
      const vy = (p[i + 3]! - p[i - 1]!) / (2 * f.dt)
      work += k * b.mass * Math.hypot(vx, vy) ** 3 * f.dt
    }
    const lost = 0.5 * b.mass * (25 * 25 - f.landingSpeed ** 2)
    expect(work / lost).toBeCloseTo(1, 2)
  })
})
