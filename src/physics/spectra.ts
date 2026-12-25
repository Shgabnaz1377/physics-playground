/**
 * Line spectra of hydrogen-like atoms (one electron round a nucleus of charge Z). Bohr's levels,
 *   E_n = −R_M h c Z² / n²,
 * and a jump from level n down to m gives off a photon of wavelength
 *   1/λ = R_M Z² (1/m² − 1/n²)   (Rydberg),
 * with R_M the Rydberg constant corrected for the nucleus' recoil: R_M = R_∞ / (1 + m_e/M).
 * Wavelengths here are in vacuum, in nanometres.
 */

/** R_∞ in m⁻¹ (CODATA 2018). */
export const RYDBERG = 10973731.568160
/** R_∞ h c in eV. */
export const RYDBERG_EV = 13.605693122994

export interface Nucleus {
  id: string
  label: string
  Z: number
  /** Mass in electron masses. */
  mass: number
}

export const NUCLEI: readonly Nucleus[] = [
  { id: 'H', label: 'hydrogen', Z: 1, mass: 1836.15267343 },
  { id: 'D', label: 'deuterium', Z: 1, mass: 3670.48296788 },
  { id: 'He', label: 'ionised helium, He⁺', Z: 2, mass: 7294.29954142 },
  { id: 'Li', label: 'lithium Li²⁺', Z: 3, mass: 12786.3933 },
]

/** The Rydberg constant for a nucleus of this mass (in electron masses). */
export function rydberg(mass: number): number {
  return RYDBERG / (1 + 1 / mass)
}

/** Energy of level n in eV (negative: bound). */
export function level(n: number, nuc: Nucleus): number {
  return (-RYDBERG_EV * nuc.Z * nuc.Z) / (1 + 1 / nuc.mass) / (n * n)
}

/** Vacuum wavelength in nm of the jump from level `upper` down to `lower`. */
export function wavelength(upper: number, lower: number, nuc: Nucleus): number {
  const inv = rydberg(nuc.mass) * nuc.Z * nuc.Z * (1 / (lower * lower) - 1 / (upper * upper))
  return 1e9 / inv
}

/** Where a series crowds together as the upper level goes to infinity (the series limit), nm. */
export function seriesLimit(lower: number, nuc: Nucleus): number {
  return (1e9 * lower * lower) / (rydberg(nuc.mass) * nuc.Z * nuc.Z)
}

const SERIES = ['Lyman', 'Balmer', 'Paschen', 'Brackett', 'Pfund', 'Humphreys']
/** The series a line belongs to, named after the lower level. */
export function seriesName(lower: number): string {
  return SERIES[lower - 1] ?? `n = ${lower}`
}

/** Photon energy in eV for a vacuum wavelength in nm. */
export const photonEV = (nm: number) => 1239.841984 / nm

/** Where the light falls: ultraviolet, visible or infrared. */
export function band(nm: number): 'ultraviolet' | 'visible' | 'infrared' {
  return nm < 380 ? 'ultraviolet' : nm > 750 ? 'infrared' : 'visible'
}

/**
 * One excited atom settling down: start at `top` and drop to a lower level picked at random at
 * each step, until the ground state. Returns the levels visited, top first.
 */
export function cascade(top: number, rnd: () => number): number[] {
  const path = [top]
  let n = top
  while (n > 1) {
    n = 1 + Math.floor(rnd() * (n - 1))
    path.push(n)
  }
  return path
}
