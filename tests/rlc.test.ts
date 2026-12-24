import { describe, expect, it } from 'vitest'
import { currentAmplitude, halfPower, meanPower, phase, qualityFactor, resonance, ringing, rk4, steadyVoltages, type CircuitState } from '@/physics/rlc'

const c = { R: 5, L: 0.01, C: 1e-5 }

describe('series RLC circuit', () => {
  it('peaks at ω₀ = 1/√(LC), where the current is in phase and only R limits it', () => {
    const w0 = resonance(c)
    expect(w0 / (2 * Math.PI)).toBeCloseTo(503.29, 1)
    expect(currentAmplitude(c, w0, 10)).toBeCloseTo(2, 12)
    expect(phase(c, w0)).toBeCloseTo(0, 12)
    for (const f of [0.5, 0.9, 0.99, 1.01, 1.1, 2]) expect(currentAmplitude(c, w0 * f, 10)).toBeLessThan(2)
    // Below resonance the capacitor dominates and the current leads; above, it lags.
    expect(phase(c, w0 * 0.5)).toBeLessThan(0)
    expect(phase(c, w0 * 2)).toBeGreaterThan(0)
  })

  it('halves the power at ω± that are R/L apart, so Q = ω₀/Δω', () => {
    const [lo, hi] = halfPower(c)
    const P0 = meanPower(c, resonance(c), 10)
    expect(meanPower(c, lo, 10)).toBeCloseTo(P0 / 2, 10)
    expect(meanPower(c, hi, 10)).toBeCloseTo(P0 / 2, 10)
    expect(hi - lo).toBeCloseTo(c.R / c.L, 9)
    expect(lo * hi).toBeCloseTo(resonance(c) ** 2, 3)
    expect(resonance(c) / (hi - lo)).toBeCloseTo(qualityFactor(c), 9)
  })

  it('adds the voltages round the loop, and the capacitor sees Q times the source at resonance', () => {
    const w = 2 * Math.PI * 420
    for (const t of [0, 1e-4, 7.3e-4, 2e-3]) {
      const v = steadyVoltages(c, w, 10, t)
      expect(v.R + v.L + v.C).toBeCloseTo(v.source, 10)
    }
    const w0 = resonance(c)
    let peak = 0
    for (let k = 0; k < 400; k++) peak = Math.max(peak, Math.abs(steadyVoltages(c, w0, 10, (k / 400) * ((2 * Math.PI) / w0)).C))
    expect(peak / 10).toBeCloseTo(qualityFactor(c), 3)
  })

  it('settles from rest onto the steady state, its transient dying at R/2L', () => {
    const w = 2 * Math.PI * 300
    const s: CircuitState = { q: 0, i: 0, t: 0 }
    const dt = 1e-6
    // After ten decay times the transient is e^-10 of its size.
    const tEnd = (10 * 2 * c.L) / c.R
    while (s.t < tEnd) rk4(s, dt, c, w, 10)
    const ss = steadyVoltages(c, w, 10, s.t)
    expect(s.i).toBeCloseTo(ss.i, 3)
  })

  it('rings freely at √(ω₀² − (R/2L)²)', () => {
    const s: CircuitState = { q: 1e-5, i: 0, t: 0 }
    const dt = 1e-7
    // Time the zero crossings of the charge.
    const crossings: number[] = []
    let last = s.q
    while (crossings.length < 6) {
      rk4(s, dt, c, 1, 0)
      if (last > 0 !== s.q > 0) crossings.push(s.t)
      last = s.q
    }
    const period = ((crossings[5]! - crossings[1]!) / 4) * 2
    expect((2 * Math.PI) / period).toBeCloseTo(ringing(c), -1)
    expect(Math.abs((2 * Math.PI) / period / ringing(c) - 1)).toBeLessThan(1e-3)
  })
})
