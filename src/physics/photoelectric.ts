/**
 * The photoelectric effect. Energies in eV, wavelengths in nm, voltages in V.
 */

/** hc in eV·nm. */
export const HC = 1239.84198
/** Planck's constant in eV·s. */
export const H_EV = 4.135667696e-15
export const C = 299792458

export interface Metal {
  name: string
  /** Work function in eV. */
  phi: number
}

/** Typical textbook work functions. */
export const METALS = {
  caesium: { name: 'Caesium', phi: 2.14 },
  sodium: { name: 'Sodium', phi: 2.28 },
  potassium: { name: 'Potassium', phi: 2.3 },
  zinc: { name: 'Zinc', phi: 4.33 },
  copper: { name: 'Copper', phi: 4.65 },
  platinum: { name: 'Platinum', phi: 5.65 },
} as const satisfies Record<string, Metal>

export type MetalKey = keyof typeof METALS

export function photonEnergy(nm: number): number {
  return HC / nm
}

export function frequency(nm: number): number {
  return C / (nm * 1e-9)
}

/** Einstein: the fastest electrons leave with hf − φ, or none leave at all. */
export function maxKinetic(nm: number, phi: number): number {
  return Math.max(0, photonEnergy(nm) - phi)
}

/** The longest wavelength that can free an electron. */
export function thresholdWavelength(phi: number): number {
  return HC / phi
}

/** The retarding voltage that just stops the fastest electrons. */
export function stoppingVoltage(nm: number, phi: number): number {
  return maxKinetic(nm, phi)
}

/**
 * Photons per second for a beam of given power: at fixed power, redder light
 * carries more, weaker photons. Relative to 1 at 400 nm.
 */
export function photonRate(power: number, nm: number): number {
  return (power * nm) / 400
}

/**
 * Share of electrons that reach the collector at voltage V (collector minus
 * emitter), when they leave straight out with energies spread evenly from 0
 * to Kmax: all of them when V ≥ 0, none past the stopping voltage.
 */
export function collectedFraction(V: number, kMax: number): number {
  if (V >= 0) return kMax > 0 ? 1 : 0
  if (kMax <= 0) return 0
  return Math.max(0, 1 + V / kMax)
}

/** Photocurrent in arbitrary units: photons per second × yield × share collected. */
export function current(power: number, nm: number, phi: number, V: number, yieldPerPhoton = 1): number {
  const k = maxKinetic(nm, phi)
  return photonRate(power, nm) * yieldPerPhoton * collectedFraction(V, k)
}

/**
 * Electron motion across a gap of width 1, in units where kinetic energy in eV
 * is v², so the field V across the gap accelerates it at V/2 per unit time².
 */
export interface Electron {
  x: number
  v: number
}

export function stepElectron(e: Electron, V: number, dt: number): void {
  const a = V / 2
  e.x += e.v * dt + 0.5 * a * dt * dt
  e.v += a * dt
}

/** Run an electron until it reaches the collector (true) or falls back onto the emitter (false). */
export function reaches(kinetic: number, V: number, dt = 1e-3, tMax = 100): boolean {
  const e: Electron = { x: 0, v: Math.sqrt(kinetic) }
  for (let t = 0; t < tMax; t += dt) {
    stepElectron(e, V, dt)
    if (e.x >= 1) return true
    if (e.x < 0) return false
  }
  return false
}
