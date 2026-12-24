/**
 * Thin-film interference. Light reflects from the top and bottom of a film of
 * index n_f and thickness d; the two reflections interfere with a phase
 *   2δ = 4π n_f d cos θ_t / λ,
 * and summing all the internal bounces (Airy) gives the reflectance. Colours
 * come from integrating the spectrum against the CIE 1931 colour-matching
 * functions under a daylight-like illuminant.
 */

export interface Layers {
  /** Index of the medium the light comes from. */
  nOut: number
  /** Index of the film. */
  nFilm: number
  /** Index of what lies behind the film. */
  nSub: number
  /** Angle of incidence in the outer medium, radians. */
  theta?: number
}

/** Fresnel amplitude reflection coefficients (s, p) from medium 1 into medium 2, given the cosines in each. */
export function fresnel(n1: number, n2: number, c1: number, c2: number): [number, number] {
  const rs = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2)
  const rp = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2)
  return [rs, rp]
}

/** |r|² for a lossless film with interface coefficients a (top) and b (bottom) and round-trip phase 2δ. */
const airy = (a: number, b: number, twoDelta: number) => {
  const c = Math.cos(twoDelta)
  return (a * a + b * b + 2 * a * b * c) / (1 + a * a * b * b + 2 * a * b * c)
}

/** Unpolarised reflectance of the film at wavelength λ and thickness d (same length units). */
export function reflectance(lambda: number, d: number, L: Layers): number {
  const { nOut, nFilm, nSub } = L
  const s0 = Math.sin(L.theta ?? 0)
  const c0 = Math.cos(L.theta ?? 0)
  const sf = (nOut * s0) / nFilm
  const ss = (nOut * s0) / nSub
  if (sf >= 1 || ss >= 1) return 1 // total internal reflection: not used for the films here
  const cf = Math.sqrt(1 - sf * sf)
  const cs = Math.sqrt(1 - ss * ss)
  const [as, ap] = fresnel(nOut, nFilm, c0, cf)
  const [bs, bp] = fresnel(nFilm, nSub, cf, cs)
  const twoDelta = (4 * Math.PI * nFilm * d * cf) / lambda
  return 0.5 * (airy(as, bs, twoDelta) + airy(ap, bp, twoDelta))
}

/** Thickness of a quarter-wave layer for wavelength λ (in the film, at normal incidence). */
export const quarterWave = (lambda: number, nFilm: number) => lambda / (4 * nFilm)

/** Radius of the k-th dark Newton's ring in reflection (air gap under a lens of radius R touching the flat). */
export const newtonDarkRing = (k: number, lambda: number, R: number) => Math.sqrt(k * lambda * R)

// ---- colour ----

const g = (l: number, mu: number, s1: number, s2: number) => {
  const t = (l - mu) / (l < mu ? s1 : s2)
  return Math.exp(-0.5 * t * t)
}
/** CIE 1931 2° colour-matching functions, Wyman, Sloan and Shirley's multi-lobe fit (λ in nm). */
export function cmf(l: number): [number, number, number] {
  return [
    1.056 * g(l, 599.8, 37.9, 31.0) + 0.362 * g(l, 442.0, 16.0, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2),
    0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1),
    1.217 * g(l, 437.0, 11.8, 36.0) + 0.681 * g(l, 459.0, 26.0, 13.8),
  ]
}

/** Relative spectral power of a 6504 K black body: a stand-in for daylight. */
export function daylight(l: number): number {
  const lm = l * 1e-9
  const x = 1.4388e-2 / (lm * 6504)
  return 1 / (lm ** 5 * (Math.exp(x) - 1))
}

const STEP = 5
const LAMBDAS: number[] = []
for (let l = 380; l <= 780; l += STEP) LAMBDAS.push(l)
const WEIGHTS = LAMBDAS.map((l) => {
  const [x, y, z] = cmf(l)
  const s = daylight(l)
  return [x * s, y * s, z * s] as const
})
const WHITE_Y = WEIGHTS.reduce((a, w) => a + w[1], 0)

/** CIE XYZ of light reflected with spectrum R(λ) (λ in nm), normalised so a perfect mirror has Y = 1. */
export function spectrumXYZ(R: (lambda: number) => number): [number, number, number] {
  let X = 0
  let Y = 0
  let Z = 0
  for (let i = 0; i < LAMBDAS.length; i++) {
    const r = R(LAMBDAS[i]!)
    const w = WEIGHTS[i]!
    X += r * w[0]
    Y += r * w[1]
    Z += r * w[2]
  }
  return [X / WHITE_Y, Y / WHITE_Y, Z / WHITE_Y]
}

const enc = (u: number) => {
  const c = Math.min(1, Math.max(0, u))
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
}
/** XYZ to gamma-encoded sRGB in [0, 1], clipping out-of-gamut colours. */
export function xyzToSrgb([X, Y, Z]: [number, number, number]): [number, number, number] {
  const r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z
  const gg = -0.9689 * X + 1.8758 * Y + 0.0415 * Z
  const b = 0.0557 * X - 0.204 * Y + 1.057 * Z
  return [enc(r), enc(gg), enc(b)]
}

/**
 * The colour of the film for thicknesses 0 … dMax nm (n + 1 samples), as packed sRGB, scaled by
 * `gain` so the faint reflections show (a soap film reflects at most about 8%).
 */
export function colourTable(L: Layers, dMax: number, n: number, gain: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray((n + 1) * 3)
  for (let k = 0; k <= n; k++) {
    const d = (dMax * k) / n
    const [X, Y, Z] = spectrumXYZ((l) => reflectance(l, d, L))
    const [r, gg, b] = xyzToSrgb([X * gain, Y * gain, Z * gain])
    out[3 * k] = r * 255
    out[3 * k + 1] = gg * 255
    out[3 * k + 2] = b * 255
  }
  return out
}

/** Thickness of a draining soap film at height y (0 top, 1 bottom) and time t: thin at the top, thinning with time. */
export function drainingThickness(y: number, t: number, d0 = 1400, tau = 30): number {
  // Gravity drains a vertical film into a wedge; the top thins to a black film (a few nm).
  return 6 + (d0 * Math.max(0, y) ** 1.25) / (1 + t / tau)
}
