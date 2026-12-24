import { describe, expect, it } from 'vitest'
import { detectPeriod, linearAmplitude, runPeriods, strobe, wrap, type State } from '@/physics/drivenpendulum'

describe('damped driven pendulum', () => {
  it('a gentle drive gives the linear steady response', () => {
    const g = 0.05
    const s: State = { phi: 0, w: 0, t: 0 }
    runPeriods(s, 40, { gamma: g })
    let max = 0
    for (let i = 0; i < 400; i++) {
      runPeriods(s, 1 / 200, { gamma: g })
      max = Math.max(max, Math.abs(s.phi))
    }
    expect(max / linearAmplitude(g)).toBeCloseTo(1, 2)
  })

  it("follows Taylor's period-doubling cascade", () => {
    expect(detectPeriod(strobe(1.06, 300))).toBe(1)
    expect(detectPeriod(strobe(1.07, 300))).toBe(2)
    expect(detectPeriod(strobe(1.081, 300))).toBe(4)
    expect(detectPeriod(strobe(1.0826, 300))).toBe(8)
    expect(detectPeriod(strobe(1.105, 300))).toBe(0)
  })

  it('is sensitive to its start once chaotic, and not before', () => {
    const run = (g: number, d: number) => {
      const s: State = { phi: -Math.PI / 2 + d, w: 0, t: 0 }
      runPeriods(s, 40, { gamma: g })
      return s.phi
    }
    expect(Math.abs(run(1.06, 1e-6) - run(1.06, 0))).toBeLessThan(1e-5)
    expect(Math.abs(wrap(run(1.105, 1e-6) - run(1.105, 0)))).toBeGreaterThan(1e-2)
  })
})
