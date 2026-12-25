import { describe, expect, it } from 'vitest'
import { steadyR } from '@/physics/kuramoto'

// Reference: the same self-consistency equation, integrated with a fine midpoint rule.
function reference(dist: 'gaussian' | 'uniform', w: number, K: number): number {
  const g = (om: number) =>
    dist === 'gaussian' ? Math.exp(-(om * om) / (2 * w * w)) / (w * Math.sqrt(2 * Math.PI)) : Math.abs(om) <= w ? 1 / (2 * w) : 0
  const rhs = (r: number) => {
    const m = 20000
    let s = 0
    for (let i = 0; i < m; i++) {
      const th = -Math.PI / 2 + ((i + 0.5) * Math.PI) / m
      s += Math.cos(th) ** 2 * g(K * r * Math.sin(th))
    }
    return (K * s * Math.PI) / m
  }
  if (rhs(1e-9) <= 1) return 0
  let lo = 1e-9
  let hi = 1
  if (rhs(hi) >= 1) return 1
  for (let k = 0; k < 50; k++) {
    const mid = (lo + hi) / 2
    if (rhs(mid) > 1) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

describe('steadyR', () => {
  it('matches a fine numerical solution for Gaussian and uniform spreads', () => {
    for (const dist of ['gaussian', 'uniform'] as const)
      for (const w of [0.2, 0.5, 1.2])
        for (const K of [0.5, 1, 1.5, 2.5, 4]) {
          // The uniform spread's closed form is exact; the reference's midpoint rule is only first order
          // across the edge of the uniform density, hence the looser match there.
          expect(steadyR(dist, w, K)).toBeCloseTo(reference(dist, w, K), dist === 'uniform' ? 2 : 3)
        }
  })
})
