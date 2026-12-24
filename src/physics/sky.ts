/**
 * Why the sky is blue: single Rayleigh scattering in a plane-parallel
 * atmosphere. Wavelengths in nm, angles in degrees unless noted.
 */
import { spectrumXYZ } from './thinfilm'

/** Rayleigh optical depth of the whole atmosphere straight up, at sea level (Hansen & Travis 1974). */
export function rayleighDepth(nm: number): number {
  const l = nm / 1000
  return 0.008569 * l ** -4 * (1 + 0.0113 * l ** -2 + 0.00013 * l ** -4)
}

export type Law = 'rayleigh' | 'grey'

/** Optical depth for a scattering law: Rayleigh's 1/λ⁴, or the same depth at 550 nm for every colour. */
export function depth(nm: number, law: Law = 'rayleigh', thickness = 1): number {
  return thickness * (law === 'rayleigh' ? rayleighDepth(nm) : rayleighDepth(550))
}

/** Air mass along a line of sight at elevation e degrees (Kasten & Young 1989); 1 overhead, about 38 on the horizon. */
export function airMass(elevation: number): number {
  const z = 90 - Math.max(-0.5, elevation)
  return 1 / (Math.cos((z * Math.PI) / 180) + 0.50572 * (96.07995 - z) ** -1.6364)
}

/** Rayleigh phase function, normalised over the sphere. */
export function phase(cosTheta: number): number {
  return (3 / (16 * Math.PI)) * (1 + cosTheta * cosTheta)
}

/** Fraction of sunlight reaching the ground straight from the Sun. */
export function transmitted(nm: number, sunElevation: number, law: Law = 'rayleigh', thickness = 1): number {
  return Math.exp(-depth(nm, law, thickness) * airMass(sunElevation))
}

/**
 * Sky radiance (per unit solar irradiance) seen at elevation e, scattering
 * angle θ from the Sun: sunlight comes down through optical depth t·m_s,
 * scatters, and travels (τ − t)·m_v to the eye, summed over the column:
 *   I = P(θ) m_v (e^(−τ m_s) − e^(−τ m_v)) / (m_v − m_s).
 */
export function skyRadiance(nm: number, viewElevation: number, sunElevation: number, cosTheta: number, law: Law = 'rayleigh', thickness = 1): number {
  const tau = depth(nm, law, thickness)
  const ms = airMass(sunElevation)
  const mv = airMass(viewElevation)
  const P = phase(cosTheta)
  if (Math.abs(mv - ms) < 1e-6) return P * mv * tau * Math.exp(-tau * mv)
  return (P * mv * (Math.exp(-tau * ms) - Math.exp(-tau * mv))) / (mv - ms)
}

/** Angle between two directions given by elevation and azimuth (degrees). */
export function cosAngle(e1: number, a1: number, e2: number, a2: number): number {
  const r = Math.PI / 180
  return Math.sin(e1 * r) * Math.sin(e2 * r) + Math.cos(e1 * r) * Math.cos(e2 * r) * Math.cos((a1 - a2) * r)
}

/** CIE xy chromaticity of a spectrum (times daylight). */
export function chromaticity(f: (nm: number) => number): [number, number] {
  const [X, Y, Z] = spectrumXYZ(f)
  const s = X + Y + Z
  return [X / s, Y / s]
}
