import { describe, expect, it } from 'vitest'
import { areaEstimate, escape, inCardioidOrBulb, julia, logisticToC, mandelbrot, orbit, period } from '@/physics/mandelbrot'

describe('Mandelbrot and Julia sets', () => {
  it('knows its landmarks: the cardioid, the period-2 disc and the tip at −2', () => {
    for (const [x, y] of [
      [0, 0],
      [-1, 0],
      [-2, 0],
      [0.25, 0],
      [-0.75, 0],
      [0, 1],
    ])
      expect(mandelbrot(x!, y!, 2000)).toBe(-1)
    for (const [x, y] of [
      [0.26, 0],
      [-2.01, 0],
      [1, 1],
      [0.5, 0.5],
    ])
      expect(mandelbrot(x!, y!, 2000)).toBeGreaterThan(0)
    // The quick membership test agrees with iteration wherever it claims membership.
    for (let k = 0; k < 2000; k++) {
      const x = -2 + (k % 50) * 0.05
      const y = Math.floor(k / 50) * 0.03
      if (inCardioidOrBulb(x, y)) expect(escape(0, 0, x, y, 3000)).toBe(-1)
    }
    // The cardioid's cusp at 1/4 and its edge c = e^{iθ}/2 − e^{2iθ}/4.
    const th = 1.1
    const cx = Math.cos(th) / 2 - Math.cos(2 * th) / 4
    const cy = Math.sin(th) / 2 - Math.sin(2 * th) / 4
    expect(inCardioidOrBulb(cx * 0.999, cy * 0.999)).toBe(true)
    expect(inCardioidOrBulb(cx * 1.01, cy * 1.01)).toBe(false)
  })

  it('finds the periods of the bulbs', () => {
    expect(period(0, 0)).toBe(1)
    expect(period(-1, 0)).toBe(2)
    expect(period(-1.3, 0)).toBe(4)
    expect(period(-1.755, 0)).toBe(3)
    // The "rabbit" bulb on top of the cardioid has period 3.
    expect(period(-0.123, 0.745)).toBe(3)
    expect(period(0.5, 0)).toBe(0)
  })

  it('matches the logistic map: period doubling along the real axis', () => {
    // r = 2.8 settles to a point, 3.2 to a 2-cycle, 3.5 to a 4-cycle, 3.83 to the period-3 window.
    expect(period(logisticToC(2.8), 0)).toBe(1)
    expect(period(logisticToC(3.2), 0)).toBe(2)
    expect(period(logisticToC(3.5), 0)).toBe(4)
    expect(period(logisticToC(3.83), 0)).toBe(3)
    // r = 4 maps to c = −2, the tip of the set.
    expect(logisticToC(4)).toBe(-2)
  })

  it('gives connected Julia sets for c in M: the orbit of 0 decides', () => {
    // Inside M the critical point 0 stays bounded in J_c's filled set; outside it escapes.
    expect(julia(0, 0, -0.123, 0.745, 5000)).toBe(-1)
    expect(julia(0, 0, 0.3, 0.6, 5000)).toBeGreaterThan(0)
    // c = 0: the Julia set is the unit circle.
    expect(julia(0.999, 0, 0, 0, 3000)).toBe(-1)
    expect(julia(1.001, 0, 0, 0, 3000)).toBeGreaterThan(0)
    // Escape is certain past |z| = 2: an orbit through 2.01 runs away.
    const o = orbit(0.1, 0.1, 30, 2.01, 0)
    expect(Math.hypot(o.at(-1)!.x, o.at(-1)!.y)).toBeGreaterThan(1000)
  })

  it('has an area of about 1.506', () => {
    const a = areaEstimate(400, 800)
    expect(a).toBeGreaterThan(1.49)
    expect(a).toBeLessThan(1.54)
  })
})
