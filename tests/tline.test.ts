import { describe, expect, it } from 'vitest'
import { createLine, current, reflection, stepLine, voltage, vswr } from '@/physics/tline'

describe('a transmission line as two travelling waves', () => {
  it('reflects by Γ = (R − Z)/(R + Z): +1 open, −1 short, 0 matched', () => {
    expect(reflection(50, Infinity)).toBe(1)
    expect(reflection(50, 0)).toBe(-1)
    expect(reflection(50, 50)).toBe(0)
    expect(reflection(50, 150)).toBeCloseTo(0.5, 12)
    expect(vswr(0.5)).toBeCloseTo(3, 12)
    expect(vswr(1)).toBe(Infinity)
  })

  it('a pulse travels without changing shape and comes back from the load scaled by Γ', () => {
    const N = 50
    for (const RL of [0, 50, 150, Infinity]) {
      const line = createLine(N, 50, 50, 50, RL)
      // A one-step pulse from a matched source: it launches half the EMF.
      stepLine(line, 2)
      for (let k = 0; k < 2 * N - 1; k++) stepLine(line, 0)
      expect(line.a[2 * N - 1]).toBeCloseTo(1, 12) // still the full launched height at the far end
      for (let k = 0; k < 2 * N; k++) stepLine(line, 0)
      // Back at the source, which is matched and so absorbs it.
      expect(line.b[0]).toBeCloseTo(reflection(50, RL), 12)
      for (let k = 0; k < 4 * N; k++) stepLine(line, 0)
      expect(Math.max(...Array.from(line.a, Math.abs), ...Array.from(line.b, Math.abs))).toBeLessThan(1e-12)
    }
  })

  it('at a join the voltage is continuous and the power splits as Γ² + (Z₁/Z₂)T² = 1', () => {
    const N = 40
    const line = createLine(N, 50, 100, 50, 100)
    stepLine(line, 2)
    for (let k = 0; k < N; k++) stepLine(line, 0)
    const g = reflection(50, 100)
    const T = 1 + g
    // The pulse has split: transmitted just past the join, reflected just before it.
    expect(line.a[N]).toBeCloseTo(T, 12)
    expect(line.b[N - 1]).toBeCloseTo(g, 12)
    expect(g * g + (50 / 100) * T * T).toBeCloseTo(1, 12)
  })

  it('a step from a battery settles to the resistive divider after the reflections die out', () => {
    const N = 30
    for (const [Rs, RL] of [
      [10, 200],
      [100, 20],
      [50, Infinity],
    ] as const) {
      const line = createLine(N, 50, 75, Rs, RL)
      for (let k = 0; k < 6000; k++) stepLine(line, 1)
      const expected = RL === Infinity ? 1 : RL / (Rs + RL)
      for (const i of [0, N - 1, N, 2 * N - 1]) expect(voltage(line, i)).toBeCloseTo(expected, 6)
      const I = RL === Infinity ? 0 : 1 / (Rs + RL)
      expect(current(line, 5)).toBeCloseTo(I, 6)
      expect(current(line, 2 * N - 5)).toBeCloseTo(I, 6)
    }
  })

  it('a sine wave on a mismatched line has standing-wave peaks and dips in the ratio VSWR', () => {
    const N = 200
    const RL = 150
    const line = createLine(N, 50, 50, 50, RL)
    const period = 120
    const max = new Float64Array(2 * N)
    for (let k = 0; k < 8000; k++) {
      stepLine(line, Math.sin((2 * Math.PI * k) / period))
      if (k > 4000) for (let i = 0; i < 2 * N; i++) max[i] = Math.max(max[i]!, Math.abs(voltage(line, i)))
    }
    const hi = Math.max(...max)
    const lo = Math.min(...max)
    // Within a percent: the line is sampled at whole cells, so the exact dip can fall between two.
    expect(hi / lo / vswr(reflection(50, RL))).toBeCloseTo(1, 2)
  })
})
