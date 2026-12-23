import { describe, expect, it } from 'vitest'
import { energy, extent, radiusContaining, legendre, meanRadius, orbitalName, psi, radial, realYlm, samplePoints } from '@/physics/hydrogen'
import { mulberry32 } from '@/lib/random'

/** ∫₀^R f(r) dr by the midpoint rule. */
function integrate(f: (r: number) => number, R: number, n = 20_000): number {
  let s = 0
  const h = R / n
  for (let i = 0; i < n; i++) s += f((i + 0.5) * h)
  return s * h
}

/** ∫ f over the unit sphere by a product midpoint rule. */
function sphere(f: (ct: number, phi: number) => number, n = 200): number {
  let s = 0
  for (let i = 0; i < n; i++) {
    const ct = -1 + ((i + 0.5) * 2) / n
    for (let j = 0; j < 2 * n; j++) s += f(ct, ((j + 0.5) * Math.PI) / n)
  }
  return (s * (2 / n) * Math.PI) / n
}

const STATES: [number, number][] = [[1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [3, 2], [4, 3], [5, 2]]

describe('hydrogen atom eigenstates', () => {
  it('has normalised radial functions with ⟨r⟩ = (3n² − l(l+1))/2', () => {
    for (const [n, l] of STATES) {
      const R = extent(n, l) * 3
      expect(integrate((r) => (r * radial(n, l, r)) ** 2, R)).toBeCloseTo(1, 6)
      expect(integrate((r) => r ** 3 * radial(n, l, r) ** 2, R)).toBeCloseTo(meanRadius(n, l), 4)
    }
    // Known closed forms: R₁₀ = 2e^{−r}, R₂₁ = r e^{−r/2}/(2√6).
    expect(radial(1, 0, 0.7)).toBeCloseTo(2 * Math.exp(-0.7), 12)
    expect(radial(2, 1, 1.3)).toBeCloseTo((1.3 * Math.exp(-0.65)) / (2 * Math.sqrt(6)), 12)
  })

  it('has n − l − 1 radial nodes and orthogonal radial functions for the same l', () => {
    for (const [n, l] of STATES) {
      let nodes = 0
      let prev = radial(n, l, 1e-3)
      for (let r = 0.01; r < extent(n, l) * 2; r += 0.01) {
        const v = radial(n, l, r)
        if (v * prev < 0) nodes++
        prev = v
      }
      expect(nodes).toBe(n - l - 1)
    }
    expect(integrate((r) => r * r * radial(2, 0, r) * radial(3, 0, r), 80)).toBeCloseTo(0, 6)
    expect(integrate((r) => r * r * radial(3, 1, r) * radial(4, 1, r), 100)).toBeCloseTo(0, 6)
  })

  it('has orthonormal real spherical harmonics', () => {
    const lm: [number, number][] = [[0, 0], [1, -1], [1, 0], [1, 1], [2, -2], [2, 0], [2, 1], [3, -3]]
    for (const [l, m] of lm) expect(sphere((ct, ph) => realYlm(l, m, ct, ph) ** 2)).toBeCloseTo(1, 3)
    expect(sphere((ct, ph) => realYlm(1, 1, ct, ph) * realYlm(1, -1, ct, ph))).toBeCloseTo(0, 4)
    expect(sphere((ct, ph) => realYlm(2, 0, ct, ph) * realYlm(0, 0, ct, ph))).toBeCloseTo(0, 4)
    expect(legendre(2, 0, 0.5)).toBeCloseTo(0.5 * (3 * 0.25 - 1), 12)
  })

  it('names and orients the chemistry orbitals', () => {
    expect(orbitalName(2, 1, 1)).toEqual(['2p', 'x'])
    expect(orbitalName(3, 2, 0)).toEqual(['3d', 'z²'])
    // p_x is positive along +x and zero on the y axis; d_xy is positive in the first quadrant.
    expect(psi(2, 1, 1, 2, 0, 0)).toBeGreaterThan(0)
    expect(psi(2, 1, 1, 0, 2, 0)).toBeCloseTo(0, 12)
    expect(psi(3, 2, -2, 2, 2, 0)).toBeGreaterThan(0)
    expect(energy(2)).toBe(-0.125)
  })

  it('samples points distributed as |ψ|²', () => {
    const pts = samplePoints(3, 1, 0, 40_000, mulberry32(7))
    let sumR = 0
    let up = 0
    for (let k = 0; k < pts.length; k += 4) {
      sumR += Math.hypot(pts[k]!, pts[k + 1]!, pts[k + 2]!)
      if (pts[k + 2]! > 0) up++
    }
    const N = pts.length / 4
    expect(sumR / N).toBeCloseTo(meanRadius(3, 1), 0)
    expect(Math.abs(sumR / N - meanRadius(3, 1)) / meanRadius(3, 1)).toBeLessThan(0.02)
    expect(up / N).toBeCloseTo(0.5, 1)
    // ⟨cos²θ⟩ = 3/5 for a p_z orbital.
    let c2 = 0
    for (let k = 0; k < pts.length; k += 4) {
      const r = Math.hypot(pts[k]!, pts[k + 1]!, pts[k + 2]!)
      c2 += (pts[k + 2]! / r) ** 2
    }
    expect(c2 / N).toBeCloseTo(0.6, 1)
  })

  it('finds the radius that holds a given probability', () => {
    // 1s: P(r < ρ) = 1 − e^{−2ρ}(1 + 2ρ + 2ρ²), so half the probability lies inside ρ = 1.3370.
    expect(radiusContaining(1, 0, 0.5)).toBeCloseTo(1.337, 1)
    const p = (r: number) => 1 - Math.exp(-2 * r) * (1 + 2 * r + 2 * r * r)
    expect(p(radiusContaining(1, 0, 0.95))).toBeCloseTo(0.95, 2)
    // It grows with the fraction and roughly as n² for the outermost lobe.
    expect(radiusContaining(4, 0, 0.99)).toBeGreaterThan(radiusContaining(4, 0, 0.95))
    expect(radiusContaining(6, 0, 0.95) / radiusContaining(3, 0, 0.95)).toBeGreaterThan(3.3)
  })
})
