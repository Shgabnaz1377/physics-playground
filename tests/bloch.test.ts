import { describe, expect, it } from 'vitest'
import {
  NO_RELAX,
  blochStep,
  echoSequence,
  ensembleDetunings,
  normalQuantile,
  rabiFlip,
  ramseySequence,
  runSequence,
  sequenceLength,
  steadyState,
  type Relax,
  type Vec3,
} from '@/physics/bloch'

const flip = (M: Vec3) => (1 - M[2]) / 2
const norm = (M: Vec3) => Math.hypot(...M)

describe('Rabi oscillations', () => {
  it('follow Rabi’s formula exactly, on and off resonance, and keep |M| = 1', () => {
    for (const [omega, detuning] of [
      [2 * Math.PI, 0],
      [2 * Math.PI, 1.3 * 2 * Math.PI],
      [1, -0.4],
    ] as const) {
      let M: Vec3 = [0, 0, 1]
      const dt = 0.037
      for (let n = 1; n <= 2000; n++) {
        M = blochStep(M, { omega, phase: 0.7, detuning }, NO_RELAX, dt)
        expect(flip(M)).toBeCloseTo(rabiFlip(omega, detuning, n * dt), 10)
      }
      expect(norm(M)).toBeCloseTo(1, 12)
    }
  })

  it('a π pulse flips the spin and a 2π pulse brings it back', () => {
    const omega = 3
    const half = blochStep([0, 0, 1], { omega, phase: 0, detuning: 0 }, NO_RELAX, Math.PI / omega)
    expect(flip(half)).toBeCloseTo(1, 12)
    const full = blochStep([0, 0, 1], { omega, phase: 0, detuning: 0 }, NO_RELAX, (2 * Math.PI) / omega)
    expect(flip(full)).toBeCloseTo(0, 12)
  })
})

describe('relaxation', () => {
  it('pulls the vector back to (0, 0, M0) with time constants T1 and T2', () => {
    const r: Relax = { T1: 5, T2: 2, M0: 1 }
    let M: Vec3 = [1, 0, 0]
    const drive = { omega: 0, phase: 0, detuning: 0 }
    for (let n = 0; n < 100; n++) M = blochStep(M, drive, r, 0.02)
    // After t = 2: Mx = e^{−1}, Mz = 1 − e^{−0.4}.
    expect(M[0]).toBeCloseTo(Math.exp(-1), 12)
    expect(M[2]).toBeCloseTo(1 - Math.exp(-0.4), 12)
  })

  it('with a steady drive settles to the Bloch steady state', () => {
    const r: Relax = { T1: 4, T2: 1.5, M0: 1 }
    for (const [omega, detuning] of [
      [1, 0],
      [2, 0.8],
      [0.5, -1.5],
    ] as const) {
      let M: Vec3 = [0, 0, 1]
      for (let n = 0; n < 20000; n++) M = blochStep(M, { omega, phase: 0, detuning }, r, 0.005)
      const ss = steadyState(omega, detuning, r)
      for (let k = 0; k < 3; k++) expect(M[k]).toBeCloseTo(ss[k]!, 4)
    }
  })
})

describe('Ramsey fringes', () => {
  it('oscillate at the detuning: P = cos²(Δτ/2) for hard pulses', () => {
    const omega = 2 * Math.PI * 200
    const detuning = 2 * Math.PI * 0.8
    for (let tau = 0; tau < 3; tau += 0.13) {
      const seq = ramseySequence(omega, tau)
      const M = runSequence([0, 0, 1], seq, detuning, NO_RELAX, 0, sequenceLength(seq))
      expect(flip(M)).toBeCloseTo(Math.cos((detuning * tau) / 2) ** 2, 2)
    }
  })
})

describe('spin echo', () => {
  const n = 400
  const sigma = 2 * Math.PI * 0.5
  const omega = 2 * Math.PI * 100
  const tau = 2

  function ensemble(r: Relax, t: number): Vec3 {
    const seq = echoSequence(omega, tau, 1)
    const det = ensembleDetunings(n, 0, sigma)
    const sum: Vec3 = [0, 0, 0]
    for (const d of det) {
      const M = runSequence([0, 0, 1], seq, d, r, 0, t)
      for (let k = 0; k < 3; k++) sum[k] += M[k]! / n
    }
    return sum
  }

  it('dephases as exp(−σ²t²/2) and refocuses fully at 2τ', () => {
    const t90 = Math.PI / (2 * omega)
    const fid = ensemble(NO_RELAX, t90 + 0.5)
    expect(Math.hypot(fid[0], fid[1])).toBeCloseTo(Math.exp(-((sigma * 0.5) ** 2) / 2), 2)
    const lost = ensemble(NO_RELAX, t90 + tau)
    expect(Math.hypot(lost[0], lost[1])).toBeLessThan(0.01)
    const echo = ensemble(NO_RELAX, 3 * t90 + 2 * tau)
    expect(Math.hypot(echo[0], echo[1])).toBeGreaterThan(0.99)
  })

  it('cannot undo T2: the echo is smaller by exp(−2τ/T2)', () => {
    const r: Relax = { T1: Infinity, T2: 5, M0: 1 }
    const t90 = Math.PI / (2 * omega)
    const echo = ensemble(r, 3 * t90 + 2 * tau)
    expect(Math.hypot(echo[0], echo[1]) / Math.exp(-(2 * tau + 3 * t90) / 5)).toBeCloseTo(1, 2)
  })
})

describe('normal quantiles', () => {
  it('invert the normal CDF', () => {
    expect(normalQuantile(0.5)).toBeCloseTo(0, 12)
    expect(normalQuantile(0.975)).toBeCloseTo(1.959963985, 8)
    expect(normalQuantile(0.001)).toBeCloseTo(-3.090232306, 8)
    const d = ensembleDetunings(1000, 2, 0.5)
    const mean = d.reduce((a, b) => a + b, 0) / d.length
    const sd = Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length)
    expect(mean).toBeCloseTo(2, 10)
    expect(sd).toBeCloseTo(0.5, 2)
  })
})
