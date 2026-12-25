import { describe, expect, it } from 'vitest'
import { downAlong, exitFractions, measure, probUp, runAtom, upAlong } from '@/physics/sterngerlach'
import { mulberry32 } from '@/lib/random'

const deg = Math.PI / 180

describe('Stern–Gerlach magnets in a row', () => {
  it('up and down along an axis are opposite states, and a turned magnet passes cos²(Δθ/2)', () => {
    for (const th of [0, 0.7, 2]) {
      expect(probUp(upAlong(th), th)).toBeCloseTo(1, 12)
      expect(probUp(downAlong(th), th)).toBeCloseTo(0, 12)
    }
    expect(probUp(upAlong(0), 90 * deg)).toBeCloseTo(0.5, 12)
    expect(probUp(upAlong(0), 60 * deg)).toBeCloseTo(0.75, 12)
    expect(probUp(upAlong(0), 180 * deg)).toBeCloseTo(0, 12) // up along −z is down along z
  })

  it('a measurement leaves the atom in the state it found', () => {
    const rnd = mulberry32(1)
    for (let i = 0; i < 50; i++) {
      const m = measure(upAlong(0.3), 1.2, rnd)
      expect(probUp(m.state, 1.2)).toBeCloseTo(m.up ? 1 : 0, 12)
    }
  })

  it('z then x then z: the middle magnet brings back the spin-down atoms the first one removed', () => {
    const zz = exitFractions([0, 0])
    expect(zz).toEqual([0.5, 0, 0.5])
    const zxz = exitFractions([0, 90 * deg, 0])
    expect(zxz[0]).toBeCloseTo(0.5, 12)
    expect(zxz[1]).toBeCloseTo(0.25, 12)
    expect(zxz[2]).toBeCloseTo(0.125, 12)
    expect(zxz[3]).toBeCloseTo(0.125, 12)
    for (const f of [zz, zxz, exitFractions([10 * deg, 80 * deg, 200 * deg])]) {
      expect(f.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12)
    }
  })

  it('many small turns carry the spin round with hardly any loss (the quantum Zeno trick)', () => {
    const steps = 60
    const angles = Array.from({ length: steps + 1 }, (_, k) => (k * Math.PI) / steps)
    const through = exitFractions(angles).at(-1)!
    // Without the middle magnets, z then −z would pass nothing.
    expect(exitFractions([0, Math.PI]).at(-1)).toBeCloseTo(0, 12)
    expect(through).toBeCloseTo(0.5 * Math.cos(Math.PI / (2 * steps)) ** (2 * steps), 12)
    expect(through).toBeGreaterThan(0.47)
  })

  it('simulated atoms land in the predicted proportions', () => {
    const rnd = mulberry32(9)
    const angles = [0, 50 * deg, 130 * deg]
    const n = 100000
    const counts = new Array(angles.length + 1).fill(0)
    for (let i = 0; i < n; i++) counts[runAtom(angles, rnd)]++
    exitFractions(angles).forEach((f, k) => {
      expect(Math.abs(counts[k] / n - f)).toBeLessThan(4 * Math.sqrt((f * (1 - f)) / n) + 1e-9)
    })
  })
})
