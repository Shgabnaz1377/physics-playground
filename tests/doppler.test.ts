import { describe, expect, it } from 'vitest'
import { arrivalTime, dopplerFrequency, heardFrequency, machAngle, retardedTime, sourceX, type Source } from '@/physics/doppler'

describe('Doppler effect and shock waves', () => {
  it('raises the pitch by 1/(1 − M) ahead and lowers it by 1/(1 + M) behind', () => {
    const s: Source = { x0: 0, v: 0.5, f: 2, c: 1 }
    // Observer far ahead on the axis: successive wavefronts arrive (1 − M)/f apart.
    const ahead = (k: number) => arrivalTime(s, k, 1000, 0)
    expect(1 / (ahead(11) - ahead(10))).toBeCloseTo(2 / (1 - 0.5), 9)
    const behind = (k: number) => arrivalTime(s, k, -1000, 0)
    expect(1 / (behind(11) - behind(10))).toBeCloseTo(2 / (1 + 0.5), 9)
    expect(dopplerFrequency(s, 1)).toBeCloseTo(4, 12)
    expect(dopplerFrequency(s, -1)).toBeCloseTo(4 / 3, 12)
  })

  it('matches the formula at the retarded time for an observer off the axis', () => {
    const s: Source = { x0: -10, v: 0.6, f: 3, c: 1 }
    const ox = 2
    const oy = 3
    for (const k of [10, 40, 70]) {
      const a0 = arrivalTime(s, k, ox, oy)
      const a1 = arrivalTime(s, k + 1, ox, oy)
      // Counting wavefronts: the heard frequency between two arrivals.
      const counted = 1 / (a1 - a0)
      expect(heardFrequency(s, 0.5 * (a0 + a1), ox, oy)).toBeCloseTo(counted, 2)
      // The retarded time of an arrival is the emission time of that wavefront.
      expect(retardedTime(s, a0, ox, oy)).toBeCloseTo(k / 3, 9)
    }
  })

  it('heard pitch falls smoothly from high to low as the source passes', () => {
    const s: Source = { x0: -20, v: 0.4, f: 1, c: 1 }
    let prev = Infinity
    for (let t = 25; t < 90; t += 1) {
      const f = heardFrequency(s, t, 0, 2)
      expect(f).toBeLessThan(prev)
      prev = f
    }
    // Early on the source is still far off and almost straight ahead: close to f/(1 − M).
    expect(heardFrequency(s, 25, 0, 2)).toBeGreaterThan(1.6)
  })

  it('makes a Mach cone with sin α = 1/M and a boom when it sweeps over', () => {
    const s: Source = { x0: -20, v: 2, f: 4, c: 1 }
    expect(machAngle(s)).toBeCloseTo(Math.PI / 6, 12)
    // Every wavefront circle is tangent to the cone through the current source position.
    const t = 12
    const xs = sourceX(s, t)
    for (const k of [5, 15, 30]) {
      const te = k / s.f
      const r = s.c * (t - te)
      const d = xs - sourceX(s, te)
      expect(Math.asin(r / d)).toBeCloseTo(machAngle(s), 12)
    }
    // Supersonic: wavefronts reach a downstream observer in reverse order at first, so the
    // arrival times have a minimum, the boom, where many arrive at once.
    const arrivals = Array.from({ length: 200 }, (_, k) => arrivalTime(s, k, 10, 5))
    const first = arrivals.indexOf(Math.min(...arrivals))
    expect(first).toBeGreaterThan(0)
    expect(first).toBeLessThan(199)
    expect(arrivals[0]!).toBeGreaterThan(arrivals[first]!)
    // At the boom the wavefront left where 1 − M cos θ = 0, i.e. cos θ = 1/M.
    const xe = sourceX(s, first / s.f)
    const cos = (10 - xe) / Math.hypot(10 - xe, 5)
    expect(cos).toBeCloseTo(0.5, 1)
    // Subsonic sources never do this.
    expect(machAngle({ ...s, v: 0.9 })).toBeNaN()
  })
})
