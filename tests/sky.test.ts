import { describe, expect, it } from 'vitest'
import { airMass, chromaticity, cosAngle, phase, rayleighDepth, skyRadiance, transmitted } from '@/physics/sky'

describe('why the sky is blue', () => {
  it('scatters blue about six times more than red', () => {
    expect(rayleighDepth(550)).toBeCloseTo(0.097, 2)
    expect(rayleighDepth(450) / rayleighDepth(700)).toBeGreaterThan(5.8)
    expect(rayleighDepth(450) / rayleighDepth(700)).toBeLessThan(6.6)
  })

  it('has an air mass of 1 overhead, 2 at 30° and about 38 on the horizon', () => {
    expect(airMass(90)).toBeCloseTo(1, 3)
    expect(airMass(30)).toBeCloseTo(2, 1)
    expect(airMass(0)).toBeGreaterThan(37)
    expect(airMass(0)).toBeLessThan(39)
  })

  it('makes the noon sky blue and the setting sun red', () => {
    const white = chromaticity(() => 1)
    const sky = chromaticity((l) => skyRadiance(l, 90, 60, cosAngle(90, 0, 60, 0)))
    const noonSun = chromaticity((l) => transmitted(l, 70))
    const sunset = chromaticity((l) => transmitted(l, 1))
    // Bluer: lower x than the white point; the low sun is far redder.
    expect(sky[0]).toBeLessThan(white[0] - 0.04)
    expect(noonSun[0]).toBeGreaterThan(white[0])
    expect(sunset[0]).toBeGreaterThan(noonSun[0] + 0.1)
  })

  it('without the 1/λ⁴ law the sky would be white', () => {
    const white = chromaticity(() => 1)
    const grey = chromaticity((l) => skyRadiance(l, 90, 60, 0.5, 'grey'))
    expect(Math.abs(grey[0] - white[0])).toBeLessThan(1e-9)
    expect(Math.abs(grey[1] - white[1])).toBeLessThan(1e-9)
  })

  it('brightens towards the horizon and keeps light in the sky at sunset', () => {
    expect(skyRadiance(550, 10, 60, 0.3)).toBeGreaterThan(skyRadiance(550, 80, 60, 0.3))
    // Forward and backward scattering are twice as strong as sideways.
    expect(skyRadiance(500, 45, 45, 1) / skyRadiance(500, 45, 45, 0)).toBeCloseTo(2, 9)
  })

  it('factors into the phase function times a spectrum of elevation alone (what the panorama relies on)', () => {
    for (const [nm, e, sun, c] of [[420, 5, 30, -0.7], [650, 70, 2, 0.95], [500, 40, 40, 0.1]] as const) {
      for (const law of ['rayleigh', 'grey'] as const) {
        const direct = skyRadiance(nm, e, sun, c, law, 2)
        const factored = (phase(c) / phase(0)) * skyRadiance(nm, e, sun, 0, law, 2)
        expect(factored / direct).toBeCloseTo(1, 12)
      }
    }
  })
})
