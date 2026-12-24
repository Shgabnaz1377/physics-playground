import { describe, expect, it } from 'vitest'
import { colourTable, cmf, newtonDarkRing, quarterWave, reflectance, spectrumXYZ, xyzToSrgb } from '@/physics/thinfilm'

const soap = { nOut: 1, nFilm: 1.33, nSub: 1 }

describe('thin-film interference', () => {
  it('reduces to the Fresnel reflectance of one surface, and vanishes for a film of zero thickness', () => {
    // Film index equal to the substrate: one interface, R = ((n−1)/(n+1))².
    expect(reflectance(550, 123, { nOut: 1, nFilm: 1.5, nSub: 1.5 })).toBeCloseTo(0.04, 12)
    // A free soap film thinner than light reflects nothing: the two reflections cancel (the black film).
    expect(reflectance(550, 0, soap)).toBeCloseTo(0, 12)
    expect(reflectance(550, 5, soap)).toBeLessThan(0.002)
  })

  it('peaks at a quarter wave, with the two-surface maximum 4r²/(1+r²)²', () => {
    const r = 0.33 / 2.33
    const peak = (4 * r * r) / (1 + r * r) ** 2
    const d = quarterWave(550, 1.33)
    expect(reflectance(550, d, soap)).toBeCloseTo(peak, 10)
    expect(reflectance(550, 2 * d, soap)).toBeCloseTo(0, 10)
    for (let dd = 0; dd < 2000; dd += 7) {
      const R = reflectance(550, dd, soap)
      expect(R).toBeGreaterThanOrEqual(-1e-12)
      expect(R).toBeLessThanOrEqual(peak + 1e-12)
    }
  })

  it('makes a perfect antireflection coating with n = √n_glass at a quarter wave', () => {
    const n = Math.sqrt(1.52)
    const L = { nOut: 1, nFilm: n, nSub: 1.52 }
    expect(reflectance(550, quarterWave(550, n), L)).toBeCloseTo(0, 12)
    // Magnesium fluoride (1.38) cuts glass's 4.3% to about 1.3% at the design wavelength.
    const mgf2 = { nOut: 1, nFilm: 1.38, nSub: 1.52 }
    expect(reflectance(550, quarterWave(550, 1.38), mgf2)).toBeCloseTo(0.0126, 3)
    expect(reflectance(550, 0, mgf2)).toBeCloseTo(0.0426, 3)
  })

  it('shifts colours to the blue when tilted, and matches Fresnel for s and p at an interface', () => {
    // The peak moves to shorter wavelengths: cos θ_t shrinks the path difference.
    const d = quarterWave(600, 1.33)
    const tilted = { ...soap, theta: (50 * Math.PI) / 180 }
    let best = 0
    let bestL = 0
    for (let l = 400; l <= 700; l++) {
      const R = reflectance(l, d, tilted)
      if (R > best) {
        best = R
        bestL = l
      }
    }
    const ct = Math.sqrt(1 - (Math.sin((50 * Math.PI) / 180) / 1.33) ** 2)
    expect(bestL).toBeCloseTo(600 * ct, -1)
    // Brewster's angle for n = 1.5: no p reflection, so unpolarised R is half the s reflectance.
    const tb = Math.atan(1.5)
    const R = reflectance(550, 0, { nOut: 1, nFilm: 1.5, nSub: 1.5, theta: tb })
    const ct2 = Math.cos(Math.asin(Math.sin(tb) / 1.5))
    const rs = (Math.cos(tb) - 1.5 * ct2) / (Math.cos(tb) + 1.5 * ct2)
    expect(R).toBeCloseTo(0.5 * rs * rs, 12)
  })

  it("gets colours right: white for a mirror, black for nothing, Newton's rings at √(kλR)", () => {
    const white = xyzToSrgb(spectrumXYZ(() => 1))
    for (const c of white) expect(c).toBeGreaterThan(0.95)
    expect(xyzToSrgb(spectrumXYZ(() => 0))).toEqual([0, 0, 0])
    // The colour-matching functions peak near 600, 555 and 445 nm.
    expect(cmf(555)[1]).toBeGreaterThan(cmf(500)[1])
    expect(cmf(445)[2]).toBeGreaterThan(1.5)
    // A soap film's first-order colours: thin film black, then white, yellow…, the table starts black.
    const t = colourTable(soap, 1000, 100, 10)
    expect(t[0]! + t[1]! + t[2]!).toBe(0)
    expect(t[3 * 10]! + t[3 * 10 + 1]! + t[3 * 10 + 2]!).toBeGreaterThan(300)
    expect(newtonDarkRing(1, 550e-9, 1)).toBeCloseTo(7.416e-4, 6)
    // At that radius the air gap is λ/2, a dark ring in reflection.
    const r = newtonDarkRing(3, 550e-9, 1)
    expect(reflectance(550, (r * r) / 2 / 1e-9, { nOut: 1.52, nFilm: 1, nSub: 1.52 })).toBeCloseTo(0, 10)
  })
})
