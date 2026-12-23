import { describe, expect, it } from 'vitest'
import { Relaxer, add, clonePile, createPile, drop, grains, identity, powerLawFit, relax, relaxParallel } from '@/physics/sandpile'
import { mulberry32 } from '@/lib/random'

describe('toppling', () => {
  it('leaves a stable pile and accounts for every grain', () => {
    const s = createPile(31)
    s.h[15 * 31 + 15] = 5000
    relax(s)
    expect(Math.max(...s.h)).toBeLessThan(4)
    expect(grains(s) + s.lost).toBe(5000)
  })

  it('is abelian: any toppling order gives the same result', () => {
    const rnd = mulberry32(3)
    const a = createPile(24)
    for (let i = 0; i < a.h.length; i++) a.h[i] = Math.floor(rnd() * 9)
    const b = clonePile(a)
    const sizeA = relax(a).size
    const sizeB = relaxParallel(b)
    expect(Array.from(a.h)).toEqual(Array.from(b.h))
    expect(a.lost).toBe(b.lost)
    // Even the number of topplings is the same.
    expect(sizeA).toBe(sizeB)
  })

  it('adding grains in either order gives the same pile', () => {
    const s = createPile(20, 3)
    const t = clonePile(s)
    drop(s, 5)
    drop(s, 207)
    drop(t, 207)
    drop(t, 5)
    expect(Array.from(s.h)).toEqual(Array.from(t.h))
  })

  it('grows a pile from one site with the symmetry of the square', () => {
    const n = 61
    const s = createPile(n)
    const c = (n * n - 1) / 2
    s.h[c] = 4096
    relax(s)
    expect(s.lost).toBe(0)
    const at = (x: number, y: number) => s.h[y * n + x]!
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        expect(at(x, y)).toBe(at(n - 1 - x, y))
        expect(at(x, y)).toBe(at(y, x))
      }
  })
})

describe('the sandpile group', () => {
  it('has an identity e with e + e = e and e + c = c for the all-3 pile', () => {
    const e = identity(17)
    expect(Array.from(add(e, e).h)).toEqual(Array.from(e.h))
    const max = createPile(17, 3)
    expect(Array.from(add(e, max).h)).toEqual(Array.from(max.h))
    // And it is not trivial: it has every height 0–3 in it.
    expect(new Set(e.h).size).toBe(4)
  })
})

describe('self-organised criticality', () => {
  const n = 48
  const s = createPile(n)
  const rnd = mulberry32(11)
  // Drive to the critical state, then record.
  for (let k = 0; k < 40000; k++) drop(s, Math.floor(rnd() * n * n))
  const sizes: number[] = []
  let heightSum = 0
  const samples = 60000
  for (let k = 0; k < samples; k++) {
    sizes.push(drop(s, Math.floor(rnd() * n * n)).size)
    if (k % 100 === 0) heightSum += grains(s) / (n * n)
  }

  it('settles at a mean height near 17/8', () => {
    expect(heightSum / (samples / 100)).toBeGreaterThan(2.0)
    expect(heightSum / (samples / 100)).toBeLessThan(2.125 + 0.01)
  })

  it('has avalanches of all sizes with a power-law distribution, P(s) ∝ s^−τ, τ ≈ 1.1–1.3', () => {
    const fit = powerLawFit(sizes, 1, 14)
    expect(-fit.slope).toBeGreaterThan(1.0)
    expect(-fit.slope).toBeLessThan(1.4)
    expect(Math.max(...sizes)).toBeGreaterThan(n * n)
  })
})

describe('resumable relaxation', () => {
  it('gives the same pile as relaxing in one go, however it is split', () => {
    const a = createPile(41)
    a.h[20 * 41 + 20] = 3000
    const b = clonePile(a)
    relax(a)
    const r = new Relaxer(b)
    let calls = 0
    while (!r.run(37)) calls++
    expect(calls).toBeGreaterThan(10)
    expect(Array.from(b.h)).toEqual(Array.from(a.h))
  })
})
