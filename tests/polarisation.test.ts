import { describe, expect, it } from 'vitest'
import {
  apply,
  circular,
  describe as describeState,
  ellipse,
  fieldAt,
  intensity,
  linear,
  polariser,
  stokes,
  throughChain,
  wavePlate,
} from '@/physics/polarisation'

const deg = Math.PI / 180

describe('polarisation (Jones calculus)', () => {
  it("obeys Malus's law, and crossed polarisers block everything", () => {
    for (const a of [0, 20, 45, 60, 90, 135]) {
      const out = apply(polariser(a * deg), linear(0))
      expect(intensity(out)).toBeCloseTo(Math.cos(a * deg) ** 2, 12)
      // What gets through is polarised along the polariser.
      if (a % 180 !== 90) expect(((ellipse(out).psi / deg) % 180 + 180) % 180).toBeCloseTo(a % 180, 8)
    }
    // Unpolarised light: half through the first polariser, none through a crossed second.
    const chain = throughChain(0, [polariser(90 * deg)])
    expect(intensity(chain[0]!)).toBeCloseTo(0.5, 12)
    expect(intensity(chain[1]!)).toBeLessThan(1e-30)
  })

  it('lets light through crossed polarisers once a third is put between them', () => {
    const chain = throughChain(0, [polariser(45 * deg), polariser(90 * deg)])
    expect(intensity(chain.at(-1)!)).toBeCloseTo(0.5 / 4, 12)
    // N polarisers stepping evenly from 0° to 90°: (1/2) cos^{2N}(90°/N), which tends to 1/2.
    let last = 0
    for (const N of [2, 3, 5, 10, 30, 100]) {
      const steps = Array.from({ length: N }, (_, k) => polariser(((k + 1) * 90 * deg) / N))
      const I = intensity(throughChain(0, steps).at(-1)!)
      expect(I).toBeCloseTo(0.5 * Math.cos((90 * deg) / N) ** (2 * N), 12)
      expect(I).toBeGreaterThan(last)
      last = I
    }
    expect(last).toBeGreaterThan(0.48)
  })

  it('makes circular light with a quarter-wave plate at 45°, and rotates linear light with a half-wave plate', () => {
    const q = apply(wavePlate(Math.PI / 2, 45 * deg), linear(0))
    const s = stokes(q)
    expect(Math.abs(s.S3) / s.S0).toBeCloseTo(1, 12)
    expect(describeState(q)).toMatch(/^circular/)
    // Two quarter-wave plates make a half-wave plate: back to linear, mirrored about 45°.
    const back = apply(wavePlate(Math.PI / 2, 45 * deg), q)
    expect(describeState(back)).toBe('linear at 90°')
    // A half-wave plate at θ turns linear light at 0° to 2θ.
    for (const th of [10, 30, 45, 70]) {
      const h = apply(wavePlate(Math.PI, th * deg), linear(0))
      expect(ellipse(h).chi).toBeCloseTo(0, 10)
      expect(((ellipse(h).psi / deg) % 180 + 180) % 180).toBeCloseTo((2 * th) % 180, 8)
      expect(intensity(h)).toBeCloseTo(1, 12)
    }
  })

  it('turns circular light the way its name says, and a polariser passes half of it at any angle', () => {
    const v = circular(1)
    const [x0, y0] = fieldAt(v, 0)
    const [x1, y1] = fieldAt(v, 0.1)
    // Anticlockwise: the cross product of successive field vectors is positive.
    expect(x0 * y1 - y0 * x1).toBeGreaterThan(0)
    expect(ellipse(v).chi).toBeCloseTo(Math.PI / 4, 12)
    expect(ellipse(circular(-1)).chi).toBeCloseTo(-Math.PI / 4, 12)
    for (const a of [0, 33, 90, 150]) expect(intensity(apply(polariser(a * deg), v))).toBeCloseTo(0.5, 12)
  })

  it('never adds energy, and keeps the Stokes vector on the sphere for polarised light', () => {
    for (let k = 0; k < 50; k++) {
      const a = k * 0.37
      const v = apply(wavePlate(k * 0.21, a), linear(k * 0.13))
      const s = stokes(v)
      expect(s.S1 ** 2 + s.S2 ** 2 + s.S3 ** 2).toBeCloseTo(s.S0 ** 2, 10)
      expect(intensity(v)).toBeCloseTo(1, 12)
      expect(intensity(apply(polariser(a * 1.7), v))).toBeLessThanOrEqual(1 + 1e-12)
    }
  })
})
