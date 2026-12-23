import { describe, expect, it } from 'vitest'
import {
  Chain,
  energyCentre,
  groupVelocity,
  modeEnergies,
  modeFrequency,
  modeMatrix,
  setMode,
  setPacket,
  setPluck,
} from '@/physics/chain'

const sum = (a: Float64Array) => a.reduce((s, x) => s + x, 0)

describe('harmonic chain', () => {
  it('mode shapes are orthonormal', () => {
    const s = modeMatrix(12)
    for (let a = 0; a < 12; a++)
      for (let b = 0; b < 12; b++) {
        let dot = 0
        for (let j = 0; j < 12; j++) dot += s[a]![j]! * s[b]![j]!
        expect(dot).toBeCloseTo(a === b ? 1 : 0, 12)
      }
  })

  it('a normal mode oscillates at ω_k = 2 sin(kπ/2(N+1))', () => {
    const n = 16
    for (const k of [1, 5, 16]) {
      const c = new Chain(n)
      setMode(c, k, 1)
      const w = modeFrequency(n, k)
      const dt = 0.002
      // Time the first return of x_1 through zero going up after starting at its maximum: 3/4 period.
      const j = 0
      let prev = c.x[j]!
      let crossings = 0
      let tCross = 0
      while (crossings < 2) {
        c.step(dt)
        const cur = c.x[j]!
        if (prev * cur < 0) {
          crossings++
          tCross = c.time - dt * (cur / (cur - prev))
        }
        prev = cur
      }
      expect(tCross).toBeCloseTo((3 * Math.PI) / (2 * w), 2)
    }
  })

  it('modes keep their energy when the springs are linear', () => {
    const c = new Chain(24)
    setPluck(c, 7, 0.8)
    const before = Float64Array.from(modeEnergies(c))
    for (let i = 0; i < 20000; i++) c.step(0.1)
    const after = modeEnergies(c)
    expect(sum(before)).toBeCloseTo(c.energy(), 2)
    for (let k = 0; k < 24; k++) expect(Math.abs(after[k]! - before[k]!)).toBeLessThan(2e-3 * sum(before))
  })

  it('mode energies add up to the total energy', () => {
    const c = new Chain(10)
    setPacket(c, 1.2, 2, 4, 0.5)
    expect(sum(modeEnergies(c))).toBeCloseTo(c.energy(), 12)
  })

  it('a wave packet travels at the group velocity cos(q/2)', () => {
    const n = 400
    for (const q of [0.4, 2.0]) {
      const c = new Chain(n)
      setPacket(c, q, 12, 100, 0.1)
      const x0 = energyCentre(c)
      const T = 120
      for (let t = 0; t < T; t += 0.05) c.step(0.05)
      const v = (energyCentre(c) - x0) / c.time
      expect(v).toBeCloseTo(groupVelocity(q), 1)
      expect(Math.abs(v / groupVelocity(q) - 1)).toBeLessThan(0.03)
    }
  })

  it('damping removes energy at rate γ on average', () => {
    const c = new Chain(8, { alpha: 0, beta: 0, damping: 0.01 })
    setMode(c, 3, 1)
    const e0 = c.energy()
    for (let i = 0; i < 5000; i++) c.step(0.1)
    // Energy of a lightly damped oscillator decays like e^{-γt}.
    expect(Math.log(c.energy() / e0) / c.time).toBeCloseTo(-0.01, 3)
  })
})

describe('FPUT chain', () => {
  it('conserves energy with nonlinear springs', () => {
    const c = new Chain(32, { alpha: 0.25, beta: 0.5, damping: 0 })
    setPluck(c, 10, 1)
    const e0 = c.energy()
    let worst = 0
    for (let i = 0; i < 40000; i++) {
      c.step(0.05)
      if (i % 100 === 0) worst = Math.max(worst, Math.abs(c.energy() / e0 - 1))
    }
    expect(worst).toBeLessThan(1e-3)
  })

  it(
    'energy leaves mode 1 and almost all of it comes back (the FPUT recurrence)',
    () => {
      const n = 32
      const c = new Chain(n, { alpha: 0.25, beta: 0, damping: 0 })
      setMode(c, 1, Math.sqrt((n + 1) / 2)) // peak displacement 1, as in the 1955 report
      const s = modeMatrix(n)
      const e = new Float64Array(n)
      let low = 1
      let best = 0
      let tBest = 0
      const dt = 0.1 / Math.sqrt(2) // the step the simulation page uses for these settings
      while (c.time < 11000) {
        for (let i = 0; i < 20; i++) c.step(dt)
        modeEnergies(c, s, e)
        const share = e[0]! / sum(e)
        if (c.time < 6000) low = Math.min(low, share)
        else if (share > best) {
          best = share
          tBest = c.time
        }
      }
      expect(low).toBeLessThan(0.15)
      expect(best).toBeGreaterThan(0.95)
      expect(tBest).toBeGreaterThan(9500)
      expect(tBest).toBeLessThan(10800)
    },
    30000,
  )
})
