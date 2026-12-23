import { describe, expect, it } from 'vitest'
import { mulberry32 } from '@/lib/random'
import { correlation, exactS, measurePair, runBellTest, type Source } from '@/physics/bell'

const deg = Math.PI / 180
const CHSH = { a: 0, a2: 90 * deg, b: 45 * deg, b2: 135 * deg }

function sampleE(source: Source, a: number, b: number, n: number, seed: number) {
  const rnd = mulberry32(seed)
  let s = 0
  for (let k = 0; k < n; k++) {
    const o = measurePair(source, a, b, rnd)
    s += o.A * o.B
  }
  return s / n
}

describe("Bell's theorem", () => {
  it('sampled correlations match the exact ones for both sources', () => {
    const n = 200_000
    for (const source of ['quantum', 'hidden'] as const)
      for (const d of [0, 30, 60, 90, 150, 180]) {
        const E = sampleE(source, 0.3, 0.3 + d * deg, n, d + 1)
        expect(Math.abs(E - correlation(source, 0.3, 0.3 + d * deg))).toBeLessThan(4 / Math.sqrt(n))
      }
  })

  it('the singlet gives perfect anticorrelation at equal angles and −cos(a − b) between', () => {
    expect(sampleE('quantum', 1, 1, 10_000, 3)).toBe(-1)
    expect(correlation('quantum', 0, 60 * deg)).toBeCloseTo(-0.5, 12)
    expect(correlation('hidden', 0, 60 * deg)).toBeCloseTo(-1 / 3, 12)
  })

  it('quantum mechanics reaches |S| = 2√2 at the CHSH angles; hidden variables stay at 2', () => {
    expect(Math.abs(exactS('quantum', CHSH.a, CHSH.a2, CHSH.b, CHSH.b2))).toBeCloseTo(2 * Math.SQRT2, 12)
    expect(Math.abs(exactS('hidden', CHSH.a, CHSH.a2, CHSH.b, CHSH.b2))).toBeCloseTo(2, 12)
    const q = runBellTest('quantum', CHSH, 400_000, mulberry32(9))
    expect(Math.abs(q.S())).toBeGreaterThan(2 + 10 * q.SError())
    expect(Math.abs(Math.abs(q.S()) - 2 * Math.SQRT2)).toBeLessThan(4 * q.SError())
  })

  it('no choice of angles lets the hidden-variable model beat 2', () => {
    const rnd = mulberry32(17)
    let worst = 0
    for (let k = 0; k < 20_000; k++) {
      const [a, a2, b, b2] = [rnd(), rnd(), rnd(), rnd()].map((x) => x * 2 * Math.PI) as [number, number, number, number]
      worst = Math.max(worst, Math.abs(exactS('hidden', a, a2, b, b2)))
    }
    expect(worst).toBeLessThanOrEqual(2 + 1e-12)
    expect(worst).toBeGreaterThan(1.99)
  })

  it('no signalling: Alice’s results look the same whatever Bob chooses', () => {
    const t = runBellTest('quantum', CHSH, 400_000, mulberry32(5))
    for (const i of [0, 1] as const) {
      const p0 = t.aliceUp[i]![0]! / t.n[i]![0]!
      const p1 = t.aliceUp[i]![1]! / t.n[i]![1]!
      expect(Math.abs(p0 - 0.5)).toBeLessThan(0.01)
      expect(Math.abs(p0 - p1)).toBeLessThan(0.01)
    }
  })
})
