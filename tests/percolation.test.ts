import { describe, expect, it } from 'vitest'
import { DisjointSets, P_C, clusters, meanClusterSize, randomField, spanningThreshold } from '@/physics/percolation'
import { mulberry32 } from '@/lib/random'

/** Reference labelling by breadth-first flood fill. */
function floodSizes(u: Float64Array, L: number, p: number, tri: boolean): number[] {
  const seen = new Uint8Array(L * L)
  const sizes: number[] = []
  const nb = tri ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]]
  for (let s = 0; s < L * L; s++) {
    if (seen[s] || u[s]! >= p) continue
    let size = 0
    const queue = [s]
    seen[s] = 1
    while (queue.length) {
      const i = queue.pop()!
      size++
      const x = i % L
      const y = (i - x) / L
      for (const [dx, dy] of nb) {
        const nx = x + dx!
        const ny = y + dy!
        if (nx < 0 || nx >= L || ny < 0 || ny >= L) continue
        const j = ny * L + nx
        if (!seen[j] && u[j]! < p) {
          seen[j] = 1
          queue.push(j)
        }
      }
    }
    sizes.push(size)
  }
  return sizes.sort((a, b) => b - a)
}

describe('site percolation', () => {
  it('has a working union–find', () => {
    const ds = new DisjointSets(6)
    ds.union(0, 1)
    ds.union(2, 3)
    ds.union(1, 3)
    expect(ds.find(0)).toBe(ds.find(2))
    expect(ds.find(4)).not.toBe(ds.find(0))
    expect(ds.size[ds.find(0)]).toBe(4)
  })

  it('labels the same clusters as a flood fill, on both lattices', () => {
    const L = 40
    const u = randomField(L, mulberry32(3))
    for (const lattice of ['square', 'triangular'] as const) {
      for (const p of [0.3, 0.55, 0.6, 0.8]) {
        const c = clusters(u, L, p, lattice)
        const roots = new Map<number, number>()
        for (const r of c.label) if (r >= 0) roots.set(r, (roots.get(r) ?? 0) + 1)
        const sizes = [...roots.values()].sort((a, b) => b - a)
        expect(sizes).toEqual(floodSizes(u, L, p, lattice === 'triangular'))
        expect(c.count).toBe(sizes.length)
        expect(c.largest).toBe(sizes[0] ?? 0)
      }
    }
  })

  it('spans at p = 1 and not at p = 0; more sites never break a spanning cluster', () => {
    const L = 30
    const u = randomField(L, mulberry32(9))
    expect(clusters(u, L, 0, 'square').spanningRoot).toBe(-1)
    const full = clusters(u, L, 1, 'square')
    expect(full.count).toBe(1)
    expect(full.spanningRoot).toBeGreaterThanOrEqual(0)
    let spanned = false
    for (let p = 0; p <= 1; p += 0.01) {
      const s = clusters(u, L, p, 'square').spanningRoot >= 0
      if (spanned) expect(s).toBe(true)
      spanned ||= s
    }
  })

  it('finds the thresholds p_c ≈ 0.5927 (square) and exactly ½ (triangular) with Newman–Ziff', () => {
    const rand = mulberry32(2024)
    for (const lattice of ['square', 'triangular'] as const) {
      const samples = Array.from({ length: 200 }, () => spanningThreshold(64, lattice, rand))
      const mean = samples.reduce((a, b) => a + b, 0) / samples.length
      expect(Math.abs(mean - P_C[lattice])).toBeLessThan(0.01)
    }
  })

  it('has the largest cluster grow and the mean finite cluster size peak near p_c', () => {
    const L = 128
    const u = randomField(L, mulberry32(77))
    const ps = [0.4, 0.5, 0.57, 0.59, 0.61, 0.65, 0.75]
    const chi = ps.map((p) => meanClusterSize(clusters(u, L, p, 'square')))
    const peak = ps[chi.indexOf(Math.max(...chi))]!
    expect(Math.abs(peak - P_C.square)).toBeLessThan(0.04)
    const big = ps.map((p) => clusters(u, L, p, 'square').largest / (L * L))
    for (let i = 1; i < big.length; i++) expect(big[i]!).toBeGreaterThanOrEqual(big[i - 1]!)
    expect(big[0]!).toBeLessThan(0.01)
    expect(big[big.length - 1]!).toBeGreaterThan(0.7)
  })
})
