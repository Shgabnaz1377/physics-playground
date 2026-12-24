import { describe, expect, it } from 'vitest'
import {
  collectedFraction,
  current,
  frequency,
  H_EV,
  maxKinetic,
  METALS,
  photonEnergy,
  photonRate,
  reaches,
  stoppingVoltage,
  thresholdWavelength,
} from '@/physics/photoelectric'

describe('photoelectric effect', () => {
  it('gives each photon hf, and frees electrons only above the threshold frequency', () => {
    expect(photonEnergy(500)).toBeCloseTo(2.48, 2)
    const phi = METALS.sodium.phi
    expect(thresholdWavelength(phi)).toBeCloseTo(543.8, 1)
    expect(maxKinetic(560, phi)).toBe(0)
    // Bright red light on zinc does nothing, however bright.
    expect(current(1000, 650, METALS.zinc.phi, 0)).toBe(0)
    expect(current(0.01, 250, METALS.zinc.phi, 0)).toBeGreaterThan(0)
  })

  it("Millikan's plot: the stopping voltage rises with frequency at slope h/e, for every metal", () => {
    for (const m of Object.values(METALS)) {
      const a = 150
      const b = 180
      const slope = (stoppingVoltage(a, m.phi) - stoppingVoltage(b, m.phi)) / (frequency(a) - frequency(b))
      expect(slope / H_EV).toBeCloseTo(1, 6)
      // ...and its intercept on the voltage axis is −φ.
      expect(stoppingVoltage(a, m.phi) - slope * frequency(a)).toBeCloseTo(-m.phi, 6)
    }
  })

  it('brighter light gives more current but not faster electrons', () => {
    const phi = METALS.potassium.phi
    expect(current(2, 400, phi, 0)).toBeCloseTo(2 * current(1, 400, phi, 0), 12)
    expect(stoppingVoltage(400, phi)).toBe(maxKinetic(400, phi))
    // At fixed power, longer wavelengths carry more photons.
    expect(photonRate(1, 500) / photonRate(1, 400)).toBeCloseTo(1.25, 12)
  })

  it('the I–V curve saturates forward and falls linearly to zero at the stopping voltage', () => {
    expect(collectedFraction(3, 1.2)).toBe(1)
    expect(collectedFraction(-0.6, 1.2)).toBeCloseTo(0.5, 12)
    expect(collectedFraction(-1.2, 1.2)).toBe(0)
    expect(collectedFraction(-5, 1.2)).toBe(0)
  })

  it('a simulated electron crosses the gap exactly when its energy beats the retarding voltage', () => {
    expect(reaches(1.0, -0.95)).toBe(true)
    expect(reaches(1.0, -1.05)).toBe(false)
    expect(reaches(0, 0.5)).toBe(true)
    expect(reaches(2.3, -2.2)).toBe(true)
    expect(reaches(2.3, -2.4)).toBe(false)
  })
})
