/**
 * Rainbows from ray optics in a spherical drop (Descartes, 1637).
 *
 * A ray hits a drop of radius 1 at impact parameter b: incidence angle i = asin b,
 * refraction angle r = asin(b / n). After k internal reflections it has turned by
 *   D_k(b) = 2(i − r) + k(π − 2r).
 * The rainbow is where D is stationary in b, so rays bunch up there:
 *   cos² i = (n² − 1) / (k² + 2k).
 * Seen by an observer with the Sun behind them, light deviated by D appears at an
 * angle θ from the antisolar point: θ = |π − D| folded into [0, π].
 */

/** Refractive index of water against wavelength in nm (a Cauchy fit, good to ~0.001 over 400–700 nm). */
export function waterIndex(lambdaNm: number): number {
  return 1.3251 + 2945 / (lambdaNm * lambdaNm)
}

export function deviation(b: number, n: number, k: number): number {
  const i = Math.asin(b)
  const r = Math.asin(b / n)
  return 2 * (i - r) + k * (Math.PI - 2 * r)
}

/** Angle from the antisolar point at which light of deviation D is seen. */
export function skyAngle(D: number): number {
  let a = Math.abs(Math.PI - D) % (2 * Math.PI)
  if (a > Math.PI) a = 2 * Math.PI - a
  return a
}

/** Impact parameter of the rainbow ray (stationary deviation) for k reflections. */
export function rainbowImpact(n: number, k: number): number {
  const cos2 = (n * n - 1) / (k * k + 2 * k)
  return Math.sqrt(1 - cos2)
}

/** The rainbow's angle from the antisolar point for k reflections. */
export function rainbowAngle(n: number, k: number): number {
  return skyAngle(deviation(rainbowImpact(n, k), n, k))
}

/** Fresnel power reflectance at an interface, averaged over the two polarisations. */
export function reflectance(i: number, n1: number, n2: number): number {
  const s = (n1 / n2) * Math.sin(i)
  if (s >= 1) return 1
  const t = Math.asin(s)
  const ci = Math.cos(i)
  const ct = Math.cos(t)
  const rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct)
  const rp = (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct)
  return 0.5 * (rs * rs + rp * rp)
}

/**
 * Fraction of a ray's power that leaves after exactly k internal reflections:
 * transmitted in, reflected k times inside, transmitted out. (The k = 0 term is
 * the light passing straight through; the reflection off the outside is extra.)
 */
export function fractionAfter(b: number, n: number, k: number): number {
  const i = Math.asin(b)
  const R = reflectance(i, 1, n)
  // Inside, the ray meets the surface at angle r, and reflectance from inside equals that from outside at i.
  return (1 - R) * R ** k * (1 - R)
}

/**
 * Brightness of the sky against angle θ (in `bins` from 0 to π) for one
 * wavelength: sample rays uniformly over the drop's cross-section (density ∝ b),
 * weight by the Fresnel fraction, and histogram where they are seen.
 */
export function skyProfile(n: number, ks: number[], bins: number, samples = 20000): Float64Array {
  const out = new Float64Array(bins)
  for (let s = 0; s < samples; s++) {
    // Uniform over the disc: b = √u.
    const b = Math.sqrt((s + 0.5) / samples) * 0.999999
    for (const k of ks) {
      const th = skyAngle(deviation(b, n, k))
      const bin = Math.min(bins - 1, Math.floor((th / Math.PI) * bins))
      out[bin] = out[bin]! + fractionAfter(b, n, k) / samples
    }
  }
  return out
}

/**
 * Approximate sRGB colour of a wavelength (nm) as linear components in 0..1
 * (a piecewise fit of the CIE matching functions, dimmed at the ends of the range).
 */
export function wavelengthRgb(l: number): [number, number, number] {
  let r = 0
  let g = 0
  let b = 0
  if (l < 440) {
    r = -(l - 440) / 60
    b = 1
  } else if (l < 490) {
    g = (l - 440) / 50
    b = 1
  } else if (l < 510) {
    g = 1
    b = -(l - 510) / 20
  } else if (l < 580) {
    r = (l - 510) / 70
    g = 1
  } else if (l < 645) {
    r = 1
    g = -(l - 645) / 65
  } else r = 1
  const f = l < 420 ? 0.3 + (0.7 * (l - 380)) / 40 : l > 680 ? 0.3 + (0.7 * (720 - l)) / 40 : 1
  return [Math.max(0, r * f), Math.max(0, g * f), Math.max(0, b * f)]
}

/** Points of a ray's path through the drop (unit circle at the origin), from the left, for drawing. */
export function rayPath(b: number, n: number, k: number, lead = 1.6): { x: number; y: number }[] {
  const r = Math.asin(b / n)
  // Entry point on the circle at height b (the ray travels along +x, y up).
  const entry = { x: -Math.sqrt(1 - b * b), y: b }
  const pts = [{ x: -lead, y: b }, entry]
  // Inside, each chord subtends π − 2r at the centre; the polar angle steps by that each time.
  let ang = Math.atan2(entry.y, entry.x)
  for (let j = 0; j <= k; j++) {
    ang -= Math.PI - 2 * r
    pts.push({ x: Math.cos(ang), y: Math.sin(ang) })
  }
  // Leaving: the ray direction after total deviation D.
  const D = deviation(b, n, k)
  const dir = { x: Math.cos(-D), y: Math.sin(-D) }
  const last = pts.at(-1)!
  pts.push({ x: last.x + dir.x * lead, y: last.y + dir.y * lead })
  return pts
}
