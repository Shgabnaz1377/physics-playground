import { describe, expect, it } from 'vitest'
import { axisStability, energy, labL, makeBody, productsOfInertia, step, bodyL, type State, type Vec3 } from '@/physics/rigid'

const norm = (v: Vec3) => Math.hypot(v[0], v[1], v[2])

describe('inertia', () => {
  it('matches the cuboid formula and the parallel-axis theorem', () => {
    const b = makeBody([{ c: [0, 0, 0], s: [1, 2, 3] }])
    expect(b.I[0]).toBeCloseTo((6 * (4 + 9)) / 12, 12)
    expect(b.I[1]).toBeCloseTo((6 * (1 + 9)) / 12, 12)
    expect(b.I[2]).toBeCloseTo((6 * (1 + 4)) / 12, 12)
    // Two unit cubes side by side make a 2 × 1 × 1 box.
    const two = makeBody([
      { c: [-0.5, 0, 0], s: [1, 1, 1] },
      { c: [0.5, 0, 0], s: [1, 1, 1] },
    ])
    const box = makeBody([{ c: [0, 0, 0], s: [2, 1, 1] }])
    for (let k = 0; k < 3; k++) expect(two.I[k]).toBeCloseTo(box.I[k]!, 12)
    // A T shape: the centre of mass moves along the stem, and the axes stay principal.
    const t = makeBody([
      { c: [0, 0, 0], s: [3, 0.4, 0.4] },
      { c: [0, 0, -1], s: [0.4, 0.4, 1.6] },
    ])
    expect(t.com[2]).toBeLessThan(0)
    expect(productsOfInertia(t).every((x) => Math.abs(x) < 1e-12)).toBe(true)
  })
})

describe('free rotation', () => {
  const I: Vec3 = [1, 2, 3]

  it('conserves energy, |L| and the direction of L in the lab', () => {
    let s: State = { w: [0.3, 2, 0.4], q: [1, 0, 0, 0] }
    const E0 = energy(I, s.w)
    const L0 = labL(I, s)
    for (let i = 0; i < 20000; i++) s = step(I, s, 0.005)
    expect(Math.abs(energy(I, s.w) - E0) / E0).toBeLessThan(1e-8)
    expect(Math.abs(norm(bodyL(I, s.w)) - norm(L0)) / norm(L0)).toBeLessThan(1e-8)
    const L1 = labL(I, s)
    for (let k = 0; k < 3; k++) expect(L1[k]).toBeCloseTo(L0[k]!, 6)
  })

  it('flips about the intermediate axis, growing at the predicted rate', () => {
    const w0 = 2
    const eps = 1e-6
    let s: State = { w: [eps, w0, 0], q: [1, 0, 0, 0] }
    const { growth } = axisStability(I, 1, w0)
    // λ = ω √((I2 − I1)(I3 − I2)/(I1 I3)) = 2/√3.
    expect(growth).toBeCloseTo(2 / Math.sqrt(3), 12)
    const dt = 0.001
    let t = 0
    // Measure the growth of the off-axis components while they are still small.
    let a1 = 0
    let t1 = 0
    while (t < 12) {
      s = step(I, s, dt)
      t += dt
      const a = Math.hypot(s.w[0], s.w[2])
      if (!t1 && a > 1e-4) {
        a1 = a
        t1 = t
      }
      if (a > 1e-2) {
        expect(Math.log(a / a1) / (t - t1)).toBeCloseTo(growth, 2)
        break
      }
    }
    // Then it turns over completely: ω about the intermediate axis reverses.
    let flipped = false
    for (let i = 0; i < 20000 && !flipped; i++) {
      s = step(I, s, dt)
      if (s.w[1] < -0.99 * w0) flipped = true
    }
    expect(flipped).toBe(true)
  })

  it('wobbles stably about the largest and smallest axes at the predicted frequency', () => {
    for (const k of [0, 2] as const) {
      const w0 = 2
      const w: Vec3 = [0, 0, 0]
      w[k] = w0
      w[1] = 1e-3
      let s: State = { w, q: [1, 0, 0, 0] }
      const { growth, freq } = axisStability(I, k, w0)
      expect(growth).toBe(0)
      // Count zero crossings of the intermediate component over a long run.
      let crossings = 0
      let prev = s.w[1]
      let maxDev = 0
      const T = 60
      const dt = 0.002
      for (let t = 0; t < T; t += dt) {
        s = step(I, s, dt)
        if (Math.sign(s.w[1]) !== Math.sign(prev)) crossings++
        prev = s.w[1]
        maxDev = Math.max(maxDev, Math.abs(s.w[1]))
      }
      expect(maxDev).toBeLessThan(5e-3)
      expect(Math.abs((crossings * Math.PI) / T - freq) / freq).toBeLessThan(0.03)
    }
  })
})
