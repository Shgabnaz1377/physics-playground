import { describe, expect, it } from 'vitest'
import { band, cascade, level, NUCLEI, photonEV, seriesLimit, seriesName, wavelength } from '@/physics/spectra'
import { mulberry32 } from '@/lib/random'

const nuc = (id: string) => NUCLEI.find((n) => n.id === id)!
const H = nuc('H')

describe('hydrogen-like line spectra', () => {
  it('puts the hydrogen lines where they are measured (vacuum wavelengths)', () => {
    expect(wavelength(3, 2, H)).toBeCloseTo(656.47, 1) // H-alpha, red
    expect(wavelength(4, 2, H)).toBeCloseTo(486.27, 1) // H-beta, blue-green
    expect(wavelength(5, 2, H)).toBeCloseTo(434.17, 1) // H-gamma, violet
    expect(wavelength(2, 1, H)).toBeCloseTo(121.57, 1) // Lyman-alpha, ultraviolet
    expect(wavelength(4, 3, H)).toBeCloseTo(1875.6, 0) // Paschen-alpha, infrared
    expect(seriesLimit(2, H)).toBeCloseTo(364.7, 1)
  })

  it('binds the ground state by 13.6 eV, and a photon carries exactly the difference of two levels', () => {
    expect(level(1, H)).toBeCloseTo(-13.598, 3)
    for (const [u, l] of [[3, 2], [7, 1], [6, 4]] as const) {
      expect(photonEV(wavelength(u, l, H))).toBeCloseTo(level(u, H) - level(l, H), 6)
    }
  })

  it('scales as Z²: every other line of ionised helium falls almost on a hydrogen line', () => {
    const He = nuc('He')
    expect(wavelength(2, 1, He)).toBeCloseTo(30.38, 1)
    // He⁺ 2n → 2m matches hydrogen n → m, just a little bluer because helium recoils less.
    for (const [u, l] of [[4, 2], [6, 4], [8, 4]] as const) {
      const ratio = wavelength(u, l, He) / wavelength(u / 2, l / 2, H)
      expect(ratio).toBeLessThan(1)
      expect(ratio).toBeGreaterThan(0.999)
    }
  })

  it('the nucleus recoils: deuterium\'s lines sit 0.18 nm bluer than hydrogen\'s (how deuterium was found)', () => {
    const shift = wavelength(3, 2, H) - wavelength(3, 2, nuc('D'))
    expect(shift).toBeCloseTo(0.179, 2)
  })

  it('names the series and the band', () => {
    expect(seriesName(1)).toBe('Lyman')
    expect(seriesName(2)).toBe('Balmer')
    expect(seriesName(3)).toBe('Paschen')
    expect(band(121)).toBe('ultraviolet')
    expect(band(656)).toBe('visible')
    expect(band(1875)).toBe('infrared')
  })

  it('a cascade only ever steps down and ends in the ground state', () => {
    const rnd = mulberry32(4)
    for (let k = 0; k < 200; k++) {
      const path = cascade(2 + (k % 6), rnd)
      expect(path.at(-1)).toBe(1)
      for (let i = 1; i < path.length; i++) expect(path[i]!).toBeLessThan(path[i - 1]!)
    }
  })
})
