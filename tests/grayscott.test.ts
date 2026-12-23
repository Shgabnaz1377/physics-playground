import { describe, expect, it } from 'vitest'
import {
  DIFFUSION,
  PRESETS,
  countSpots,
  coverage,
  createField,
  growthRate,
  mean,
  reaction,
  seed,
  seedRandom,
  step,
  uniformStates,
} from '@/physics/grayscott'
import { mulberry32 } from '@/lib/random'

const rates = (F: number, k: number, D = DIFFUSION) => ({ F, k, ...D })

describe('Gray–Scott reaction–diffusion', () => {
  it('leaves the empty dish (u = 1, v = 0) alone, and pure diffusion conserves each chemical', () => {
    const f = createField(32)
    const s = createField(32)
    step(f, s, rates(0.04, 0.06), 50)
    expect(Math.max(...f.u.map((x) => Math.abs(x - 1)))).toBeLessThan(1e-7)
    expect(Math.max(...f.v)).toBe(0)

    // With no feed, no removal and no catalyst there is no reaction: diffusion only moves food around.
    const g = createField(32)
    seed(g, 10, 20, 4)
    g.v.fill(0)
    const before = mean(g.u)
    step(g, createField(32), { F: 0, k: 0, Du: 0.2, Dv: 0.1 }, 200)
    expect(mean(g.u)).toBeCloseTo(before, 5)
    expect(Math.max(...g.u) - Math.min(...g.u)).toBeLessThan(0.5)
  })

  it('finds the uniform states as zeros of the reaction, and only above the saddle-node line', () => {
    for (const { F, k } of Object.values(PRESETS)) {
      const states = uniformStates(F, k)
      for (const st of states) {
        const [du, dv] = reaction(st.u, st.v, F, k)
        expect(Math.abs(du)).toBeLessThan(1e-12)
        expect(Math.abs(dv)).toBeLessThan(1e-12)
      }
      expect(states.length).toBe(F >= 4 * (F + k) ** 2 ? 3 : 1)
    }
    expect(uniformStates(0.01, 0.1)).toHaveLength(1)
  })

  it('shows Turing instability: a flat state that is stable to flat changes but grows ripples', () => {
    // At F = 0.058, k = 0.062 the upper uniform state is stable at q = 0 but ripples near q = 0.5 grow.
    const F = 0.058
    const k = 0.062
    const st = uniformStates(F, k)[1]!
    const qs = Array.from({ length: 200 }, (_, i) => (i + 1) * 0.01)
    const sigma = qs.map((q) => growthRate(st, q, rates(F, k)))
    const best = qs[sigma.indexOf(Math.max(...sigma))]!
    expect(growthRate(st, 0, rates(F, k))).toBeLessThan(0)
    expect(Math.max(...sigma)).toBeGreaterThan(0)
    expect(best).toBeGreaterThan(0.4)
    expect(best).toBeLessThan(0.6)
    // With equal diffusion the same state is stable for every ripple: Turing needs unequal rates.
    for (const q of qs) expect(growthRate(st, q, rates(F, k, { Du: 0.15, Dv: 0.15 }))).toBeLessThan(0)
    // The empty dish has a diagonal, negative Jacobian: never unstable.
    for (const q of [0, ...qs]) expect(growthRate({ u: 1, v: 0 }, q, rates(F, k))).toBeLessThan(0)

    // The simulation agrees: tiny noise on the flat state grows with Du = 2Dv and dies away with Du = Dv.
    const n = 64
    const spread = (D: { Du: number; Dv: number }) => {
      const f = createField(n)
      const rnd = mulberry32(5)
      for (let i = 0; i < n * n; i++) {
        f.u[i] = st.u + 1e-4 * (rnd() - 0.5)
        f.v[i] = st.v + 1e-4 * (rnd() - 0.5)
      }
      step(f, createField(n), rates(F, k, D), 3000)
      const m = mean(f.v)
      return Math.sqrt(f.v.reduce((acc, x) => acc + (x - m) ** 2, 0) / f.v.length)
    }
    expect(spread(DIFFUSION)).toBeGreaterThan(1e-3)
    expect(spread({ Du: 0.15, Dv: 0.15 })).toBeLessThan(1e-5)
  })

  it('grows a few seeds into many dividing spots, and fills the dish with a maze', () => {
    const n = 96
    const f = createField(n)
    seedRandom(f, 3, 5, mulberry32(3))
    const spots0 = countSpots(f)
    step(f, createField(n), rates(PRESETS.spots.F, PRESETS.spots.k), 8000)
    expect(countSpots(f)).toBeGreaterThan(5 * spots0)

    const m = createField(n)
    seedRandom(m, 3, 5, mulberry32(3))
    step(m, createField(n), rates(PRESETS.maze.F, PRESETS.maze.k), 8000)
    expect(coverage(m)).toBeGreaterThan(0.25)
    expect(countSpots(m)).toBeLessThan(countSpots(f))
  })

  it('keeps a symmetric seed symmetric, and dies out where the catalyst is removed too fast', () => {
    const n = 64
    const f = createField(n)
    seed(f, n / 2, n / 2, 6)
    step(f, createField(n), rates(PRESETS.coral.F, PRESETS.coral.k), 1500)
    let asym = 0
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        asym = Math.max(asym, Math.abs(f.v[y * n + x]! - f.v[y * n + (n - 1 - x)]!), Math.abs(f.v[y * n + x]! - f.v[x * n + y]!))
    expect(asym).toBeLessThan(1e-4)
    expect(coverage(f)).toBeGreaterThan(0.02)

    const d = createField(n)
    seed(d, n / 2, n / 2, 6)
    step(d, createField(n), rates(0.02, 0.075), 3000)
    expect(Math.max(...d.v)).toBeLessThan(1e-3)
  })
})
