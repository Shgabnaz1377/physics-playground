import { describe, expect, it } from 'vitest'
import { ellipticK, evolve, G, lengths, period, stretch } from '@/physics/pendulumwave'

describe('pendulum wave', () => {
  it('computes the elliptic integral and the exact pendulum period', () => {
    expect(ellipticK(0)).toBeCloseTo(Math.PI / 2, 14)
    expect(ellipticK(Math.SQRT1_2)).toBeCloseTo(1.854074677301372, 12)
    expect(period(1, 1e-6)).toBeCloseTo(2 * Math.PI * Math.sqrt(1 / G), 9)
    // A swing to 60° takes about 7.3% longer than a small one.
    expect(stretch(Math.PI / 3)).toBeCloseTo(1.0732, 4)
  })

  it('RK4 swings match the exact period, small or large', () => {
    for (const th of [0.05, Math.PI / 3, 2.5]) {
      const T = period(0.5, th)
      const [a, w] = evolve(th, 0, 0.5, T)
      expect(a).toBeCloseTo(th, 6)
      expect(w).toBeCloseTo(0, 5)
    }
  })

  it('tunes the lengths so pendulum n makes n0 + n swings per cycle', () => {
    const L = lengths(15, 60, 51)
    L.forEach((l, n) => expect(60 / period(l, 1e-6)).toBeCloseTo(51 + n, 6))
  })

  it('realigns after one cycle, stretched by the amplitude', () => {
    const cycle = 30
    const L = lengths(8, cycle, 20)
    // Small swings: all back in line after the cycle time, and in anti-phase halfway.
    const small = L.map((l) => evolve(0.02, 0, l, cycle, 1 / 400)[0])
    for (const a of small) expect(a).toBeCloseTo(0.02, 3)
    const half = L.map((l) => evolve(0.02, 0, l, cycle / 2, 1 / 400)[0])
    half.forEach((a, n) => expect(Math.sign(a)).toBe(n % 2 ? -1 : 1))
    // Wide swings all slow by the same factor, so the line re-forms later, not never.
    const th = 0.7
    const big = L.map((l) => evolve(th, 0, l, cycle * stretch(th), 1 / 400)[0])
    for (const a of big) expect(a).toBeCloseTo(th, 3)
    const early = L.map((l) => evolve(th, 0, l, cycle, 1 / 400)[0])
    expect(Math.max(...early) - Math.min(...early)).toBeGreaterThan(0.5)
  })
})
