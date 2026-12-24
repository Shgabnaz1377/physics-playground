import { describe, expect, it } from 'vitest'
import {
  deviation,
  fractionAfter,
  rainbowAngle,
  rainbowImpact,
  rayPath,
  reflectance,
  skyAngle,
  skyProfile,
  waterIndex,
} from '@/physics/rainbow'

const deg = 180 / Math.PI

describe('rainbows', () => {
  it('puts the primary bow at about 42° and the secondary at about 51°', () => {
    const n = 4 / 3
    expect(rainbowAngle(n, 1) * deg).toBeCloseTo(42.0, 0)
    expect(rainbowAngle(n, 2) * deg).toBeCloseTo(50.9, 0)
    // The stationary-point formula agrees with a brute-force search for the extreme deviation.
    for (const k of [1, 2, 3]) {
      let best = Infinity
      let bBest = 0
      for (let j = 1; j < 200000; j++) {
        const b = j / 200000
        const D = deviation(b, n, k)
        if (D < best) {
          best = D
          bBest = b
        }
      }
      expect(bBest).toBeCloseTo(rainbowImpact(n, k), 3)
      expect(skyAngle(best)).toBeCloseTo(rainbowAngle(n, k), 6)
    }
  })

  it('has red outside the primary and inside the secondary', () => {
    const red = waterIndex(700)
    const blue = waterIndex(400)
    expect(red).toBeCloseTo(1.331, 2)
    expect(blue).toBeCloseTo(1.343, 2)
    expect(rainbowAngle(red, 1)).toBeGreaterThan(rainbowAngle(blue, 1))
    expect(rainbowAngle(red, 2)).toBeLessThan(rainbowAngle(blue, 2))
    // The primary is about 1.7° wide from violet to red.
    expect((rainbowAngle(red, 1) - rainbowAngle(blue, 1)) * deg).toBeGreaterThan(1.3)
    expect((rainbowAngle(red, 1) - rainbowAngle(blue, 1)) * deg).toBeLessThan(2.2)
  })

  it("leaves Alexander's dark band: no once- or twice-reflected light between the bows", () => {
    const n = 4 / 3
    const lo = rainbowAngle(n, 1)
    const hi = rainbowAngle(n, 2)
    for (let j = 0; j <= 1000; j++) {
      const b = j / 1000
      const t1 = skyAngle(deviation(b, n, 1))
      const t2 = skyAngle(deviation(b, n, 2))
      expect(t1).toBeLessThanOrEqual(lo + 1e-9)
      expect(t2).toBeGreaterThanOrEqual(hi - 1e-9)
    }
    // And the sky is brightest just inside the primary, at the bow itself.
    const bins = 360
    const prof = skyProfile(n, [1, 2], bins, 40000)
    const at = (a: number) => prof[Math.floor((a / 180) * bins)]!
    expect(at(41.5)).toBeGreaterThan(3 * at(30))
    expect(at(46)).toBeLessThan(at(41.5) / 20)
    expect(at(51.5)).toBeGreaterThan(5 * at(46))
  })

  it('conserves energy at each surface and over all the ways out', () => {
    for (const i of [0, 0.3, 0.8, 1.2, 1.5]) {
      const R = reflectance(i, 1, 1.333)
      expect(R).toBeGreaterThanOrEqual(0)
      expect(R).toBeLessThan(1)
    }
    expect(reflectance(0, 1, 1.333)).toBeCloseTo((0.333 / 2.333) ** 2, 10)
    // Outside reflection + all internal paths add up to 1.
    for (const b of [0.1, 0.5, 0.86, 0.99]) {
      const R = reflectance(Math.asin(b), 1, 1.333)
      let total = R
      for (let k = 0; k < 200; k++) total += fractionAfter(b, 1.333, k)
      expect(total).toBeCloseTo(1, 10)
    }
  })

  it('traces rays that stay on the drop and leave at the computed deviation', () => {
    const n = 1.333
    for (const k of [1, 2]) {
      const pts = rayPath(0.8, n, k)
      for (const p of pts.slice(1, -1)) expect(Math.hypot(p.x, p.y)).toBeCloseTo(1, 10)
      const a = pts.at(-2)!
      const b = pts.at(-1)!
      const D = deviation(0.8, n, k)
      expect(Math.atan2(b.y - a.y, b.x - a.x)).toBeCloseTo(Math.atan2(Math.sin(-D), Math.cos(-D)), 10)
    }
  })
})
