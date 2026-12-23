import { describe, expect, it } from 'vitest'
import { bands, bandEnergy, blochD, blochWave, cellMatrix, finiteWellGround, fermi, nearlyFreeGap } from '@/physics/bands'

describe('Kronig–Penney bands', () => {
  it('the cell transfer matrix has determinant 1', () => {
    for (const E of [0.3, 5, 40, 123])
      for (const V0 of [0, 20, 200]) {
        const m = cellMatrix({ V0, b: 0.2 }, E)
        expect(m[0] * m[3] - m[1] * m[2]).toBeCloseTo(1, 6)
      }
  })

  it('with no barrier, D = cos(√(2E)) and the free parabola E = k²/2 comes back', () => {
    const l = { V0: 0, b: 0.2 }
    for (const E of [0.5, 3, 17]) expect(blochD(l, E)).toBeCloseTo(Math.cos(Math.sqrt(2 * E)), 10)
    const bs = bands(l, 60)
    // One band per zone, touching the next with no gap.
    expect(bs.length).toBe(Math.ceil(Math.sqrt(120) / Math.PI))
    expect(bs[1]!.lo - bs[0]!.hi).toBeLessThan(1e-6)
    expect(bs[0]!.hi).toBeCloseTo(Math.PI ** 2 / 2, 4)
    const k = 1.3
    expect(bandEnergy(l, bs[0]!, k)).toBeCloseTo((k * k) / 2, 6)
    expect(bandEnergy(l, bs[1]!, k)).toBeCloseTo((2 * Math.PI - k) ** 2 / 2, 6)
  })

  it('weak barriers open gaps at the zone boundary of size 2|V_n|', () => {
    const l = { V0: 2, b: 0.3 }
    const bs = bands(l, 60)
    for (const n of [1, 2]) {
      const gap = bs[n]!.lo - bs[n - 1]!.hi
      const free = (n * Math.PI) ** 2 / 2
      expect(Math.abs(0.5 * (bs[n]!.lo + bs[n - 1]!.hi) - free)).toBeLessThan(1)
      expect(gap).toBeGreaterThan(0.85 * nearlyFreeGap(l, n))
      expect(gap).toBeLessThan(1.15 * nearlyFreeGap(l, n))
    }
  })

  it('tall barriers shrink the lowest band towards the single-well bound state', () => {
    const widths = [60, 200, 600].map((V0) => {
      const bs = bands({ V0, b: 0.3 }, Math.min(V0, 20))
      return { w: bs[0]!.hi - bs[0]!.lo, mid: 0.5 * (bs[0]!.lo + bs[0]!.hi), V0 }
    })
    expect(widths[1]!.w).toBeLessThan(widths[0]!.w)
    expect(widths[2]!.w).toBeLessThan(widths[1]!.w / 10)
    const last = widths[2]!
    expect(last.mid).toBeCloseTo(finiteWellGround(0.7, last.V0), 2)
  })

  it('a Bloch wave picks up e^{ik} from one cell to the next', () => {
    const l = { V0: 30, b: 0.25 }
    const bs = bands(l, 40)
    const E = 0.5 * (bs[0]!.lo + bs[0]!.hi)
    const n = 4 * 200 + 1
    const { re, im, k } = blochWave(l, E, 4, n)
    for (const j of [37, 120, 333]) {
      const r1 = re[j]!
      const i1 = im[j]!
      const r2 = re[j + 200]!
      const i2 = im[j + 200]!
      expect(r2).toBeCloseTo(r1 * Math.cos(k) - i1 * Math.sin(k), 6)
      expect(i2).toBeCloseTo(r1 * Math.sin(k) + i1 * Math.cos(k), 6)
    }
  })

  it('in a gap the wave dies off by the same factor every cell', () => {
    const l = { V0: 30, b: 0.25 }
    const bs = bands(l, 40)
    const E = 0.5 * (bs[0]!.hi + bs[1]!.lo)
    const { re, decay, k } = blochWave(l, E, 4, 801)
    expect(k).toBeNaN()
    expect(decay).toBeLessThan(1)
    const D = blochD(l, E)
    expect(decay).toBeCloseTo(Math.abs(D) - Math.sqrt(D * D - 1), 10)
    for (const j of [50, 150, 270]) expect(re[j + 200]! / re[j]!).toBeCloseTo(Math.sign(D) * decay, 6)
  })

  it('one electron per cell makes a metal, two make an insulator', () => {
    const l = { V0: 30, b: 0.25 }
    const bs = bands(l, 80)
    expect(fermi(l, bs, 1).metal).toBe(true)
    const two = fermi(l, bs, 2)
    expect(two.metal).toBe(false)
    expect(two.gap).toBeCloseTo(bs[1]!.lo - bs[0]!.hi, 9)
    const half = fermi(l, bs, 1).E
    expect(half).toBeGreaterThan(bs[0]!.lo)
    expect(half).toBeLessThan(bs[0]!.hi)
  })
})
