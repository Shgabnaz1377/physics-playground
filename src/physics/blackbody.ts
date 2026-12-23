/**
 * Black-body radiation: Planck's law, its classical and Wien limits, photon sampling and the colour
 * the eye sees. Wavelengths are in metres unless a name says nm.
 */

/** Planck constant, J s. */
export const H = 6.62607015e-34
/** Speed of light, m/s. */
export const C = 299_792_458
/** Boltzmann constant, J/K. */
export const KB = 1.380649e-23
/** Stefan–Boltzmann constant, W m⁻² K⁻⁴. */
export const SIGMA = (2 * Math.PI ** 5 * KB ** 4) / (15 * H ** 3 * C ** 2)
/** Wien's displacement constant, m K: the root of x = 5(1 − e^{−x}) times hc/k. */
export const WIEN_B = (H * C) / (KB * 4.965114231744276)
/** Electronvolt, J. */
export const EV = 1.602176634e-19
/** ζ(3), Apéry's constant. */
export const ZETA3 = 1.2020569031595942

/** Spectral radiance B_λ(T), W sr⁻¹ m⁻³ (per metre of wavelength). */
export function planck(lambda: number, T: number): number {
  const x = (H * C) / (lambda * KB * T)
  if (x > 700) return 0
  return (2 * H * C * C) / lambda ** 5 / Math.expm1(x)
}

/** The classical (Rayleigh–Jeans) radiance 2ckT/λ⁴, which grows without bound at short λ. */
export function rayleighJeans(lambda: number, T: number): number {
  return (2 * C * KB * T) / lambda ** 4
}

/** Wien's approximation, Planck's law without the −1: right at short wavelengths. */
export function wienApprox(lambda: number, T: number): number {
  const x = (H * C) / (lambda * KB * T)
  return ((2 * H * C * C) / lambda ** 5) * Math.exp(-x)
}

/** Wavelength of the peak of B_λ, m. */
export function peakWavelength(T: number): number {
  return WIEN_B / T
}

/** Total radiance ∫B_λ dλ = σT⁴/π, W sr⁻¹ m⁻². */
export function totalRadiance(T: number): number {
  return (SIGMA * T ** 4) / Math.PI
}

/** Power emitted per unit area of a black surface, σT⁴, W m⁻². */
export function exitance(T: number): number {
  return SIGMA * T ** 4
}

/** ∫ B_λ dλ between two wavelengths, by Simpson's rule on a log grid. */
export function bandRadiance(l1: number, l2: number, T: number, steps = 400): number {
  const a = Math.log(l1)
  const b = Math.log(l2)
  const h = (b - a) / steps
  let s = 0
  for (let i = 0; i <= steps; i++) {
    const l = Math.exp(a + i * h)
    const w = i === 0 || i === steps ? 1 : i % 2 ? 4 : 2
    s += w * planck(l, T) * l
  }
  return (s * h) / 3
}

/** Fraction of the emitted power between two wavelengths. */
export function bandFraction(l1: number, l2: number, T: number): number {
  return bandRadiance(l1, l2, T) / totalRadiance(T)
}

/** Mean photon energy 30ζ(5)/(π⁴ζ(3))·kT/… = 2.701 kT, in J. */
export function meanPhotonEnergy(T: number): number {
  return 2.701178032 * KB * T
}

/**
 * Draw x = hν/kT for one photon of black-body radiation, distributed as x²/(eˣ − 1).
 * Since x²/(eˣ − 1) = Σₙ x² e^{−nx}, pick n with probability 1/(n³ζ(3)), then x from the
 * gamma distribution Γ(3, 1/n): exact, with no rejection.
 */
export function samplePhotonX(rnd: () => number): number {
  let u = rnd() * ZETA3
  let n = 1
  while (n < 10_000) {
    u -= 1 / n ** 3
    if (u <= 0) break
    n++
  }
  const v = (1 - rnd()) * (1 - rnd()) * (1 - rnd())
  return -Math.log(v) / n
}

/** Wavelength of a sampled photon at temperature T, m. */
export function samplePhotonWavelength(T: number, rnd: () => number): number {
  return (H * C) / (samplePhotonX(rnd) * KB * T)
}

// ---- Colour --------------------------------------------------------------------------------

function lobe(l: number, mu: number, s1: number, s2: number): number {
  const t = (l - mu) / (l < mu ? s1 : s2)
  return Math.exp(-0.5 * t * t)
}

/** CIE 1931 colour-matching functions, by the multi-lobe fit of Wyman, Sloan and Shirley (2013). */
export function cie(nm: number): [number, number, number] {
  const x = 1.056 * lobe(nm, 599.8, 37.9, 31.0) + 0.362 * lobe(nm, 442.0, 16.0, 26.7) - 0.065 * lobe(nm, 501.1, 20.4, 26.2)
  const y = 0.821 * lobe(nm, 568.8, 46.9, 40.5) + 0.286 * lobe(nm, 530.9, 16.3, 31.1)
  const z = 1.217 * lobe(nm, 437.0, 11.8, 36.0) + 0.681 * lobe(nm, 459.0, 26.0, 13.8)
  return [x, y, z]
}

/** CIE XYZ of black-body light at temperature T (unnormalised). */
export function blackbodyXYZ(T: number): [number, number, number] {
  let X = 0
  let Y = 0
  let Z = 0
  for (let nm = 380; nm <= 780; nm += 2) {
    const b = planck(nm * 1e-9, T)
    const [x, y, z] = cie(nm)
    X += b * x
    Y += b * y
    Z += b * z
  }
  return [X, Y, Z]
}

/** Chromaticity (x, y) of black-body light: the Planckian locus. */
export function chromaticity(T: number): [number, number] {
  const [X, Y, Z] = blackbodyXYZ(T)
  const s = X + Y + Z
  return [X / s, Y / s]
}

function gammaEncode(c: number): number {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
}

/**
 * The sRGB colour (0–1, gamma-encoded) of a black body, scaled so its brightest channel is 1.
 * Colours outside the sRGB gamut are desaturated towards white rather than clipped.
 */
export function blackbodyRGB(T: number): [number, number, number] {
  const [X, Y, Z] = blackbodyXYZ(T)
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z
  let g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z
  let b = 0.0557 * X - 0.204 * Y + 1.057 * Z
  const lo = Math.min(r, g, b, 0)
  r -= lo
  g -= lo
  b -= lo
  const m = Math.max(r, g, b) || 1
  return [gammaEncode(r / m), gammaEncode(g / m), gammaEncode(b / m)]
}
