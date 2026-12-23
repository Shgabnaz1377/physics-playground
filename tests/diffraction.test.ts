import { describe, expect, it } from 'vitest'
import { fft } from '@/lib/fft'
import { mulberry32 } from '@/lib/random'
import { AIRY_FIRST_ZERO, DX, N, aperture, besselJ1, farField, frequencyAt, sample, sampleGrid, theory, type ApertureParams } from '@/physics/diffraction'

/** Intensity along the horizontal axis through the centre, with its spatial frequencies. */
function axis(I: Float64Array): { s: number; v: number }[] {
  const out = []
  for (let k = 0; k < N; k++) out.push({ s: frequencyAt(k), v: I[(N / 2) * N + k]! })
  return out
}

describe('Fraunhofer diffraction', () => {
  it('has an FFT that matches the direct DFT and keeps Parseval', () => {
    const n = 64
    const rand = mulberry32(4)
    const re = Float64Array.from({ length: n }, () => rand() - 0.5)
    const im = Float64Array.from({ length: n }, () => rand() - 0.5)
    const r2 = Float64Array.from(re)
    const i2 = Float64Array.from(im)
    fft(r2, i2)
    for (const k of [0, 1, 7, 31, 63]) {
      let sr = 0
      let si = 0
      for (let j = 0; j < n; j++) {
        const a = (-2 * Math.PI * j * k) / n
        sr += re[j]! * Math.cos(a) - im[j]! * Math.sin(a)
        si += re[j]! * Math.sin(a) + im[j]! * Math.cos(a)
      }
      expect(r2[k]).toBeCloseTo(sr, 10)
      expect(i2[k]).toBeCloseTo(si, 10)
    }
    let e1 = 0
    let e2 = 0
    for (let j = 0; j < n; j++) {
      e1 += re[j]! ** 2 + im[j]! ** 2
      e2 += r2[j]! ** 2 + i2[j]! ** 2
    }
    expect(e2 / n).toBeCloseTo(e1, 10)
    // Inverse brings it back.
    fft(r2, i2, true)
    for (let j = 0; j < n; j++) expect(r2[j]! / n).toBeCloseTo(re[j]!, 12)
  })

  it('gives the sinc² of a single slit, zeros at sin θ = mλ/a', () => {
    const p: ApertureParams = { shape: 'slit', a: 120, d: 0, slits: 1 }
    const I = farField(aperture(p))
    for (const { s, v } of axis(I)) {
      if (Math.abs(s) > 3 / p.a) continue
      expect(Math.abs(v - theory(p, s))).toBeLessThan(1e-3)
    }
    expect(sample(I, 1 / p.a, 0)).toBeLessThan(0.002)
    expect(sample(I, 2 / p.a, 0)).toBeLessThan(0.002)
    // The first side lobe is 4.7 % of the centre.
    expect(sample(I, 1.4303 / p.a, 0)).toBeCloseTo(0.0472, 2)
  })

  it('adds cos² fringes for two slits and sharp orders for a grating', () => {
    const dbl: ApertureParams = { shape: 'double', a: 60, d: 300, slits: 2 }
    const I2 = farField(aperture(dbl))
    for (const { s, v } of axis(I2)) if (Math.abs(s) < 2 / dbl.a) expect(Math.abs(v - theory(dbl, s))).toBeLessThan(2e-3)
    // Dark fringes halfway between orders, at sin θ = (m + ½) λ/d. (Sampling between grid points
    // interpolates linearly across the quadratic minimum, so it isn't exactly zero.)
    expect(sample(I2, 0.5 / dbl.d, 0)).toBeLessThan(0.015)
    expect(sample(I2, 0.5 / dbl.d, 0)).toBeLessThan(sample(I2, 0.4 / dbl.d, 0) / 10)
    const gr: ApertureParams = { shape: 'grating', a: 40, d: 120, slits: 8 }
    const Ig = farField(aperture(gr))
    // Principal maxima at sin θ = m λ/d with the single-slit envelope: sinc²(π a m/d).
    // (The peak is only a few grid points wide, so interpolating onto it loses a little height.)
    expect(Math.abs(sample(Ig, 1 / gr.d, 0) - theory(gr, 1 / gr.d))).toBeLessThan(0.03)
    expect(theory(gr, 1 / gr.d)).toBeCloseTo((Math.sin(Math.PI / 3) / (Math.PI / 3)) ** 2, 10)
    // N − 1 = 7 zeros between neighbouring orders: the first at sin θ = λ/(N d).
    expect(sample(Ig, 1 / (gr.slits * gr.d), 0)).toBeLessThan(0.015)
  })

  it('forms an Airy disc with its first dark ring at 1.22 λ/D', () => {
    expect(besselJ1(3.8317059702)).toBeCloseTo(0, 9)
    expect(besselJ1(1)).toBeCloseTo(0.4400505857, 9)
    expect(besselJ1(15)).toBeCloseTo(0.2051040386, 6)
    const D = 400
    const I = farField(aperture({ shape: 'circle', a: D, d: 0, slits: 1 }))
    // Radial average: find the first minimum.
    let prev = Infinity
    let zero = NaN
    for (let s = 0.2 / D; s < 2 / D; s += 0.005 / D) {
      let v = 0
      for (let k = 0; k < 16; k++) v += sample(I, s * Math.cos((k * Math.PI) / 8), s * Math.sin((k * Math.PI) / 8))
      if (v > prev) {
        zero = s - 0.005 / D
        break
      }
      prev = v
    }
    expect(zero * D).toBeCloseTo(AIRY_FIRST_ZERO, 1)
    expect(Math.abs(zero * D - 1.2197) / 1.2197).toBeLessThan(0.02)
    // And the 2D pattern matches (2 J1(x)/x)² along a diagonal too.
    const s = 0.8 / D
    expect(sample(I, s / Math.SQRT2, s / Math.SQRT2)).toBeCloseTo(theory({ shape: 'circle', a: D, d: 0, slits: 1 }, s), 2)
  })

  it('uses cells of DX µm across the grid', () => {
    expect(frequencyAt(N / 2 + 1)).toBeCloseTo(1 / (N * DX), 15)
  })

  it('samples a whole grid exactly as point by point', () => {
    const I = farField(aperture({ shape: 'circle', a: 200, d: 300, slits: 2 }))
    const fx = Array.from({ length: 37 }, (_, k) => (k - 18) * 0.0031 - 0.0004)
    // Include frequencies beyond the grid on both sides.
    fx.push(0.2, -0.2)
    const fy = Array.from({ length: 23 }, (_, k) => (k - 11) * 0.0047 + 0.0002)
    fy.push(0.3)
    const out = sampleGrid(I, fx, fy, new Float64Array(fx.length * fy.length))
    for (let y = 0; y < fy.length; y++)
      for (let x = 0; x < fx.length; x++) expect(out[y * fx.length + x]).toBe(sample(I, fx[x]!, fy[y]!))
  })
})
