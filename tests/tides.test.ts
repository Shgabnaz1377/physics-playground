import { describe, expect, it } from 'vitest'
import {
  EARTH,
  equilibriumRange,
  G,
  MOON,
  SEMIDIURNAL,
  SUN,
  SYNODIC_MONTH,
  tidalAccel,
  townTide,
} from '@/physics/tides'

describe('tides', () => {
  it('stretches along the line to the Moon and squeezes across it', () => {
    const R = EARTH.radius
    const { mass: M, distance: d } = MOON
    const k = (G * M * R) / d ** 3
    const [near] = tidalAccel(M, d, R, 0)
    const [far] = tidalAccel(M, d, -R, 0)
    const [, side] = tidalAccel(M, d, 0, R)
    // Two bulges: towards the Moon on the near side and away from it on the far side.
    expect(near / (2 * k)).toBeCloseTo(1, 1)
    expect(far / (-2 * k)).toBeCloseTo(1, 1)
    expect(side / -k).toBeCloseTo(1, 2)
  })

  it('makes the Moon’s tide about twice the Sun’s, despite the Sun’s far stronger pull', () => {
    const moon = equilibriumRange(MOON.mass, MOON.distance)
    const sun = equilibriumRange(SUN.mass, SUN.distance)
    expect(moon).toBeCloseTo(0.535, 2)
    expect(sun / moon).toBeCloseTo(0.46, 2)
    // ...while the Sun pulls on the Earth about 180 times harder than the Moon.
    expect((SUN.mass / SUN.distance ** 2) / (MOON.mass / MOON.distance ** 2)).toBeGreaterThan(170)
  })

  it('brings high water every 12 h 25 min, and spring tides at new and full moon', () => {
    expect(SEMIDIURNAL).toBeCloseTo(12.42, 1)
    expect(SYNODIC_MONTH / 24).toBeCloseTo(29.53, 1)
    // Count high tides over ten days.
    let highs = 0
    let prev = townTide(0)
    let rising = false
    for (let t = 0.05; t < 240; t += 0.05) {
      const h = townTide(t)
      if (rising && h < prev) highs++
      rising = h > prev
      prev = h
    }
    expect(highs).toBeGreaterThanOrEqual(19)
    expect(highs).toBeLessThanOrEqual(20)
    const range = (t0: number) => {
      let lo = Infinity
      let hi = -Infinity
      for (let t = t0; t < t0 + 25; t += 0.05) {
        const h = townTide(t)
        lo = Math.min(lo, h)
        hi = Math.max(hi, h)
      }
      return hi - lo
    }
    const spring = range(0)
    const neap = range(SYNODIC_MONTH / 4)
    expect(spring / neap).toBeGreaterThan(2.3)
    expect(spring / neap).toBeLessThan(2.9)
  })
})
