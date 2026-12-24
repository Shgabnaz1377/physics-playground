import { describe, expect, it } from 'vitest'
import { bateman, count, daughterPeak, lambda, stepNuclei } from '@/physics/decay'
import { mulberry32 } from '@/lib/random'

describe('radioactive decay', () => {
  it('halves every half-life', () => {
    const l = lambda(5)
    expect(bateman(1000, l, 1, 5)[0]).toBeCloseTo(500, 9)
    expect(bateman(1000, l, 1, 15)[0]).toBeCloseTo(125, 9)
  })

  it('Bateman conserves nuclei and its daughter peaks where predicted', () => {
    const l1 = lambda(6)
    const l2 = lambda(2)
    const tp = daughterPeak(l1, l2)
    const [, bPeak] = bateman(1, l1, l2, tp)
    expect(bateman(1, l1, l2, tp - 0.01)[1]).toBeLessThan(bPeak)
    expect(bateman(1, l1, l2, tp + 0.01)[1]).toBeLessThan(bPeak)
    for (const t of [0, 1, 7, 30]) {
      const [a, b, c] = bateman(1, l1, l2, t)
      expect(a + b + c).toBeCloseTo(1, 12)
      expect(b).toBeGreaterThanOrEqual(0)
    }
    // Equal half-lives use the limiting form.
    expect(bateman(1, 0.3, 0.3, 2)[1]).toBeCloseTo(bateman(1, 0.3, 0.3 * (1 + 1e-7), 2)[1], 6)
  })

  it('reaches secular equilibrium when the parent lives much longer', () => {
    const l1 = lambda(1000)
    const l2 = lambda(1)
    const [a, b] = bateman(1e6, l1, l2, 20)
    // Equal activities: the daughter decays as fast as it is made.
    expect((l2 * b) / (l1 * a)).toBeCloseTo(1, 2)
  })

  it('memoryless dice for each nucleus reproduce the Bateman curves', () => {
    const N = 40000
    const s = new Uint8Array(N)
    const rnd = mulberry32(9)
    const l1 = lambda(3)
    const l2 = lambda(1.5)
    const dt = 0.01
    for (let i = 0; i < 400; i++) stepNuclei(s, l1, l2, dt, rnd, true)
    const [a, b, c] = count(s)
    const [ea, eb, ec] = bateman(N, l1, l2, 4)
    expect(a / ea).toBeCloseTo(1, 1)
    expect(b / eb).toBeCloseTo(1, 1)
    expect(c / ec).toBeCloseTo(1, 1)
    expect(Math.abs(a - ea)).toBeLessThan(5 * Math.sqrt(ea))
  })
})
