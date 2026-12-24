import { describe, expect, it } from 'vitest'
import { effectivePotential, floquet, kapitzaThreshold, rk4, type KState } from '@/physics/kapitza'

const base = { g: 9.81, l: 0.2, a: 0.01, w: 0, gamma: 0 }

describe("Kapitza's pendulum", () => {
  it('is stable hanging down and unstable upside down when the pivot is still', () => {
    expect(floquet({ ...base, a: 0, w: 1 }, 'down').stable).toBe(true)
    expect(floquet({ ...base, a: 0, w: 1 }, 'up').stable).toBe(false)
  })

  it('holds itself upside down above the threshold a²ω² > 2gl, matching the Floquet multipliers', () => {
    const wc = kapitzaThreshold(base)
    expect(wc).toBeCloseTo(Math.sqrt(2 * 9.81 * 0.2) / 0.01, 9)
    // The averaging argument is exact as a/l → 0; with a/l = 0.05 it is good to a few percent.
    expect(floquet({ ...base, w: wc * 0.95 }, 'up').stable).toBe(false)
    expect(floquet({ ...base, w: wc * 1.06 }, 'up').stable).toBe(true)
    expect(floquet({ ...base, w: wc * 2 }, 'up').stable).toBe(true)
  })

  it('has an effective potential with a minimum at the top only above the threshold', () => {
    const wc = kapitzaThreshold(base)
    const top = (w: number) => {
      const P = { ...base, w }
      const e = 1e-3
      return effectivePotential(Math.PI + e, P) + effectivePotential(Math.PI - e, P) - 2 * effectivePotential(Math.PI, P)
    }
    expect(top(wc * 0.9)).toBeLessThan(0)
    expect(top(wc * 1.1)).toBeGreaterThan(0)
  })

  it('keeps a full simulation upright above the threshold, and lets it fall below', () => {
    const run = (w: number) => {
      const P = { ...base, a: 0.02, w, gamma: 0.3 }
      const s: KState = { theta: Math.PI - 0.2, omega: 0, t: 0 }
      let worst = 0
      const dt = (2 * Math.PI) / w / 60
      while (s.t < 10) {
        rk4(s, dt, P)
        worst = Math.max(worst, Math.abs(s.theta - Math.PI))
      }
      return worst
    }
    const wc = kapitzaThreshold({ g: 9.81, l: 0.2, a: 0.02 })
    expect(run(wc * 2)).toBeLessThan(0.35)
    expect(run(wc * 0.7)).toBeGreaterThan(1.5)
  })

  it('shakes a hanging pendulum loose at twice its natural frequency (parametric resonance)', () => {
    const w0 = Math.sqrt(9.81 / 0.2)
    // Mathieu's first tongue: instability at ω ≈ 2ω₀ even for a small shake; away from it the bottom stays stable.
    expect(floquet({ ...base, a: 0.01, w: 2 * w0 }, 'down').stable).toBe(false)
    expect(floquet({ ...base, a: 0.01, w: 1.5 * w0 }, 'down').stable).toBe(true)
    expect(floquet({ ...base, a: 0.01, w: 3 * w0 }, 'down').stable).toBe(true)
  })
})
