import { describe, expect, it } from 'vitest'
import {
  comptonEdge,
  electronAngle,
  electronBeta,
  electronEnergy,
  HC,
  kleinNishina,
  LAMBDA_C,
  ME,
  RE2_BARN,
  sampleAngle,
  scatteredEnergy,
  THOMSON,
  totalCrossSection,
} from '@/physics/compton'
import { mulberry32 } from '@/lib/random'

describe('Compton scattering', () => {
  it('shifts the wavelength by the Compton wavelength times (1 − cos θ), whatever the energy', () => {
    for (const E of [20, 662, 2000]) {
      for (const th of [0.3, Math.PI / 2, 2.5, Math.PI]) {
        const shift = HC / scatteredEnergy(E, th) - HC / E
        expect(shift).toBeCloseTo(LAMBDA_C * (1 - Math.cos(th)), 6)
      }
    }
  })

  it('conserves momentum: photon and electron momenta add up to the incoming photon\'s', () => {
    const E = 662
    for (const th of [0.4, 1.3, 2.8]) {
      const Ep = scatteredEnergy(E, th)
      const T = electronEnergy(E, th)
      const pe = Math.sqrt(T * T + 2 * T * ME) // electron momentum × c
      const phi = electronAngle(E, th)
      expect(Ep * Math.cos(th) + pe * Math.cos(phi)).toBeCloseTo(E, 6)
      expect(Ep * Math.sin(th) - pe * Math.sin(phi)).toBeCloseTo(0, 6)
    }
  })

  it('puts the Compton edge of caesium-137\'s 662 keV line at 477 keV', () => {
    expect(comptonEdge(661.657)).toBeCloseTo(477.3, 1)
    expect(electronEnergy(661.657, Math.PI)).toBeCloseTo(comptonEdge(661.657), 9)
    expect(electronBeta(comptonEdge(661.657))).toBeGreaterThan(0.8)
    expect(electronBeta(comptonEdge(661.657))).toBeLessThan(1)
  })

  it('reduces to Thomson scattering for soft photons, and the total matches the integral of dσ/dΩ', () => {
    expect(totalCrossSection(0.01) / THOMSON).toBeCloseTo(1, 4)
    expect(THOMSON * RE2_BARN).toBeCloseTo(0.6652, 4)
    expect(kleinNishina(0.001, Math.PI / 2)).toBeCloseTo(0.5, 5) // ½(1 + cos²θ)
    for (const E of [5, 100, 662, 3000]) {
      let sum = 0
      const n = 4000
      for (let i = 0; i < n; i++) {
        const th = ((i + 0.5) / n) * Math.PI
        sum += kleinNishina(E, th) * 2 * Math.PI * Math.sin(th) * (Math.PI / n)
      }
      expect(sum / totalCrossSection(E)).toBeCloseTo(1, 4)
    }
    // Harder photons scatter less, and mostly forwards. At 662 keV σ is 0.256 barn per electron.
    expect(totalCrossSection(661.657) * RE2_BARN).toBeCloseTo(0.2563, 3)
    expect(kleinNishina(3000, 0.2)).toBeGreaterThan(5 * kleinNishina(3000, 2))
  })

  it('samples angles with the Klein–Nishina distribution', () => {
    const rnd = mulberry32(7)
    const E = 662
    const n = 200000
    const bins = new Array(6).fill(0)
    for (let i = 0; i < n; i++) bins[Math.min(5, Math.floor((sampleAngle(E, rnd) / Math.PI) * 6))]++
    const total = totalCrossSection(E)
    bins.forEach((count, b) => {
      // Expected share: ∫ dσ/dΩ over the band of angles, by the midpoint rule.
      let share = 0
      const m = 400
      for (let i = 0; i < m; i++) {
        const th = ((b + (i + 0.5) / m) / 6) * Math.PI
        share += kleinNishina(E, th) * 2 * Math.PI * Math.sin(th) * (Math.PI / 6 / m)
      }
      share /= total
      // Within four standard errors of the binomial count.
      expect(Math.abs(count / n - share)).toBeLessThan(4 * Math.sqrt((share * (1 - share)) / n))
    })
  })
})
