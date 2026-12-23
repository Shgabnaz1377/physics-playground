import { describe, expect, it } from 'vitest'
import { mulberry32 } from '@/lib/random'
import { assign, bestOf, initPlusPlus, initRandom, lloyd, makeData, update } from '@/physics/kmeans'

describe('k-means', () => {
  it('each Lloyd step never raises the inertia', () => {
    const p = makeData('uniform', 500, 2)
    const c = initRandom(p, 6, mulberry32(1))
    const labels = new Int32Array(500)
    let last = assign(p, c, labels)
    for (let s = 0; s < 30; s++) {
      update(p, labels, c)
      const now = assign(p, c, labels)
      expect(now).toBeLessThanOrEqual(last + 1e-12)
      last = now
    }
  })

  it('at convergence every centre is the mean of its points and every point sits with its nearest centre', () => {
    const p = makeData('blobs', 400, 3)
    const r = lloyd(p, initPlusPlus(p, 5, mulberry32(4)))
    const labels = new Int32Array(400)
    expect(assign(p, r.centres, labels)).toBeCloseTo(r.inertia, 12)
    expect([...labels]).toEqual([...r.labels])
    const c2 = Float64Array.from(r.centres)
    update(p, r.labels, c2)
    for (let j = 0; j < c2.length; j++) expect(c2[j]).toBeCloseTo(r.centres[j]!, 12)
  })

  it('k-means++ finds the five blobs far more often than random seeding', () => {
    const p = makeData('blobs', 500, 5)
    const target = bestOf(p, 5, 20, 1).inertia
    const rnd = mulberry32(9)
    let pp = 0
    let rr = 0
    for (let t = 0; t < 200; t++) {
      if (lloyd(p, initPlusPlus(p, 5, rnd)).inertia < target * 1.01) pp++
      if (lloyd(p, initRandom(p, 5, rnd)).inertia < target * 1.01) rr++
    }
    expect(pp).toBeGreaterThan(160)
    expect(pp).toBeGreaterThan(rr + 30)
  })

  it('the best inertia falls as k grows, and is zero with one centre per point', () => {
    const p = makeData('uniform', 60, 7)
    let last = Infinity
    for (let k = 1; k <= 8; k++) {
      const r = bestOf(p, k, 8, k)
      expect(r.inertia).toBeLessThan(last)
      last = r.inertia
    }
    expect(lloyd(p, Float64Array.from(p)).inertia).toBeCloseTo(0, 12)
  })

  it('k = 1 puts the centre at the mean and the inertia at n times the variance', () => {
    const p = makeData('moons', 300, 8)
    const r = lloyd(p, initRandom(p, 1, mulberry32(2)))
    let mx = 0
    let my = 0
    for (let i = 0; i < 300; i++) {
      mx += p[2 * i]! / 300
      my += p[2 * i + 1]! / 300
    }
    expect(r.centres[0]).toBeCloseTo(mx, 12)
    expect(r.centres[1]).toBeCloseTo(my, 12)
    let v = 0
    for (let i = 0; i < 300; i++) v += (p[2 * i]! - mx) ** 2 + (p[2 * i + 1]! - my) ** 2
    expect(r.inertia).toBeCloseTo(v, 10)
  })
})
