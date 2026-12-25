/**
 * Compton scattering: a photon bouncing off a free electron at rest. Energy and momentum
 * conservation fix the scattered photon's energy for each angle θ,
 *   E' = E / (1 + ε (1 − cos θ)),   ε = E / mₑc²,
 * equivalently λ' − λ = λ_C (1 − cos θ) with λ_C = h / mₑc. The Klein–Nishina formula gives how
 * likely each angle is. Energies in keV, cross-sections in units of r_e² (the classical electron
 * radius squared, 79.4 millibarn).
 */

/** mₑc² in keV. */
export const ME = 510.99895
/** Compton wavelength h / mₑc in picometres. */
export const LAMBDA_C = 2.42631023867
/** r_e² in barns. */
export const RE2_BARN = 0.0794079
/** hc in keV·pm, to turn energies into wavelengths. */
export const HC = 1239.841984

/** Energy of the photon scattered through θ. */
export function scatteredEnergy(E: number, theta: number): number {
  return E / (1 + (E / ME) * (1 - Math.cos(theta)))
}

/** Kinetic energy given to the electron. */
export const electronEnergy = (E: number, theta: number) => E - scatteredEnergy(E, theta)

/** The most energy the electron can take, at θ = 180°: the Compton edge of a detector spectrum. */
export function comptonEdge(E: number): number {
  const e = E / ME
  return (E * 2 * e) / (1 + 2 * e)
}

/** Direction of the recoiling electron, below the beam: cot φ = (1 + ε) tan(θ/2). */
export function electronAngle(E: number, theta: number): number {
  return Math.atan2(1, (1 + E / ME) * Math.tan(theta / 2))
}

/** Electron speed as a fraction of c for a kinetic energy T. */
export function electronBeta(T: number): number {
  const g = 1 + T / ME
  return Math.sqrt(1 - 1 / (g * g))
}

/** Klein–Nishina dσ/dΩ in r_e² per steradian. Never above 1, reached straight ahead. */
export function kleinNishina(E: number, theta: number): number {
  const P = scatteredEnergy(E, theta) / E
  const s = Math.sin(theta)
  return 0.5 * P * P * (P + 1 / P - s * s)
}

/** Total Klein–Nishina cross-section in r_e². Tends to Thomson's 8π/3 for soft photons. */
export function totalCrossSection(E: number): number {
  const e = E / ME
  if (e < 1e-4) return ((8 * Math.PI) / 3) * (1 - 2 * e + 5.2 * e * e)
  const l = Math.log(1 + 2 * e)
  return (
    2 *
    Math.PI *
    (((1 + e) / (e * e)) * ((2 * (1 + e)) / (1 + 2 * e) - l / e) + l / (2 * e) - (1 + 3 * e) / ((1 + 2 * e) * (1 + 2 * e)))
  )
}

/** Thomson's cross-section 8π/3 r_e², the low-energy limit. */
export const THOMSON = (8 * Math.PI) / 3

/** Draw a scattering angle from the Klein–Nishina distribution (rejection sampling, uniform in cos θ). */
export function sampleAngle(E: number, rnd: () => number): number {
  for (;;) {
    const c = 2 * rnd() - 1
    const theta = Math.acos(c)
    if (rnd() <= kleinNishina(E, theta)) return theta
  }
}
