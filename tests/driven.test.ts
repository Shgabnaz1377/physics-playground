import { describe, expect, it } from 'vitest'
import { Driven, linearAmplitude, linearLag, qualityFactor, sweep, type DrivenParams } from '@/physics/driven'

const base: DrivenParams = { omega0: 1, gamma: 0.1, beta: 0, F: 0.3, omega: 1 }

describe('driven damped oscillator', { timeout: 30_000 }, () => {
  it('steady amplitude and phase lag match the linear response', () => {
    for (const omega of [0.4, 0.9, 1, 1.1, 2]) {
      const p = { ...base, omega }
      const o = new Driven(p)
      o.settle(120)
      const m = o.measure(4)
      expect(Math.abs(m.amplitude / linearAmplitude(p) - 1)).toBeLessThan(1e-4)
      expect(m.lag).toBeCloseTo(linearLag(p), 4)
    }
    expect(linearLag({ ...base, omega: 1 })).toBeCloseTo(Math.PI / 2, 12)
  })

  it('without a drive the energy decays like e^(−γt) on average', () => {
    const o = new Driven({ ...base, F: 0, gamma: 0.05 })
    o.y[0] = 1
    const e0 = o.energy()
    const h = 0.01
    for (let i = 0; i < 6000; i++) o.step(h)
    // Average over a period to remove the 2ω ripple.
    let e = 0
    for (let i = 0; i < 628; i++) {
      e += o.energy()
      o.step(h)
    }
    e /= 628
    expect(Math.log(e / e0) / 63.14).toBeCloseTo(-0.05, 3)
  })

  it('the resonance peak has full width γ at half power (Q = ω0/γ)', () => {
    const p = { ...base, gamma: 0.05 }
    const peak = linearAmplitude(p) ** 2
    const half = (w: number) => linearAmplitude({ ...p, omega: w }) ** 2 - peak / 2
    const root = (lo: number, hi: number) => {
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2
        if (half(lo) * half(mid) <= 0) hi = mid
        else lo = mid
      }
      return (lo + hi) / 2
    }
    const width = root(1, 1.5) - root(0.5, 1)
    expect(width).toBeCloseTo(p.gamma, 3)
    expect(qualityFactor(p)).toBe(20)
  })

  it('a hardening spring bends the peak to higher ω and the up and down sweeps disagree (hysteresis)', () => {
    const p = { ...base, gamma: 0.1, beta: 0.2, F: 0.3 }
    const omegas = Array.from({ length: 41 }, (_, i) => 0.8 + i * 0.02)
    const up = sweep(p, omegas, 60)
    const down = sweep(p, [...omegas].reverse(), 60, up.state)
    const downByOmega = [...down.amplitudes].reverse()
    const gap = Math.max(...up.amplitudes.map((a, i) => a - downByOmega[i]!))
    const peakAt = omegas[up.amplitudes.indexOf(Math.max(...up.amplitudes))]!
    expect(peakAt).toBeGreaterThan(1.15)
    expect(gap).toBeGreaterThan(0.8)
    // Far from the fold both sweeps sit on the same branch.
    expect(Math.abs(up.amplitudes[0]! - downByOmega[0]!)).toBeLessThan(1e-3)
    expect(Math.abs(up.amplitudes[40]! - downByOmega[40]!)).toBeLessThan(1e-3)
  })
})
