/**
 * Orbits of particles and light around a non-rotating black hole
 * (Schwarzschild geodesics), in units G = c = M = 1, so the horizon is at
 * r = 2, the photon sphere at r = 3 and the innermost stable circular orbit
 * at r = 6.
 *
 * Motion stays in a plane. With conserved energy E and angular momentum L
 * per unit mass, a massive particle obeys (τ = proper time)
 *
 *   (dr/dτ)² = E² − V(r),  V(r) = (1 − 2/r)(1 + L²/r²),
 *   d²r/dτ² = −1/r² + L²/r³ − 3L²/r⁴,  dφ/dτ = L/r²,  dt/dτ = E/(1 − 2/r).
 *
 * Light follows the same equations without the "1 +" in V (affine parameter
 * λ): d²r/dλ² = L²(r − 3)/r⁴, with b = L/E the impact parameter.
 *
 * The −3L²/r⁴ term is what Newton lacks: it makes orbits precess, makes
 * circular orbits inside r = 6 unstable, and captures light inside b = 3√3.
 */

export const HORIZON = 2
export const PHOTON_SPHERE = 3
export const ISCO = 6
export const CRITICAL_B = 3 * Math.sqrt(3)

export interface Geo {
  r: number
  /** dr/dτ (or dr/dλ for light). */
  vr: number
  phi: number
  /** Coordinate time of a distant observer. */
  t: number
  /** Proper time (massive) or affine parameter (light). */
  tau: number
  L: number
  E: number
  light: boolean
}

/** Radial acceleration. */
export function accel(r: number, L: number, light: boolean, newton = false): number {
  const L2 = L * L
  if (newton) return -1 / (r * r) + L2 / (r * r * r)
  return (light ? 0 : -1 / (r * r)) + L2 / (r * r * r) - (3 * L2) / (r * r * r * r)
}

/** Effective potential V(r); a massive particle moves where E² ≥ V. */
export function veff(r: number, L: number, light = false): number {
  return (1 - 2 / r) * ((light ? 0 : 1) + (L * L) / (r * r))
}

/** Newtonian effective potential per unit mass, −1/r + L²/2r². */
export function veffNewton(r: number, L: number): number {
  return -1 / r + (L * L) / (2 * r * r)
}

/** E and L of the circular orbit at radius r (exists only for r > 3). */
export function circular(r: number): { E: number; L: number } {
  return { E: (r - 2) / Math.sqrt(r * (r - 3)), L: r / Math.sqrt(r - 3) }
}

/**
 * Start a massive particle at radius r moving with local speed `speed`
 * (fraction of c, as measured by a static observer there) at angle `angle`
 * from the outward radial direction.
 */
export function launch(r: number, speed: number, angle: number): Geo {
  const g = 1 / Math.sqrt(1 - speed * speed)
  const f = Math.sqrt(1 - 2 / r)
  // Static observer's frame: dr/dτ = γ v_r f, r dφ/dτ = γ v_φ, E = γ f.
  const vr = g * speed * Math.cos(angle) * f
  const L = r * g * speed * Math.sin(angle)
  const E = g * f
  return { r, vr, phi: 0, t: 0, tau: 0, L, E, light: false }
}

/** A light ray coming in from far away at x = −r0 with impact parameter b (aimed along +x). */
export function photon(r0: number, b: number): Geo {
  // Start at (x, y) = (−√(r0² − b²), b); direction +x. Then L = b (E = 1), and
  // dr/dλ from the null condition (dr/dλ)² = 1 − (1 − 2/r) b²/r², inward.
  const r = r0
  const vr = -Math.sqrt(Math.max(0, 1 - veff(r, b, true)))
  const phi = Math.PI - Math.asin(b / r0)
  // Moving in +x at y = b > 0 means φ decreases: angular momentum −b in this orientation.
  return { r, vr, phi, t: 0, tau: 0, L: -b, E: 1, light: true }
}

function deriv(s: Geo, newton: boolean, out: number[], r: number, vr: number) {
  out[0] = vr
  out[1] = accel(r, s.L, s.light, newton)
  out[2] = s.L / (r * r)
  out[3] = newton ? 1 : s.E / (1 - 2 / r)
}

const k1 = [0, 0, 0, 0]
const k2 = [0, 0, 0, 0]
const k3 = [0, 0, 0, 0]
const k4 = [0, 0, 0, 0]

/** One RK4 step of size h in proper time (affine parameter for light). */
export function geoStep(s: Geo, h: number, newton = false): Geo {
  deriv(s, newton, k1, s.r, s.vr)
  deriv(s, newton, k2, s.r + (h / 2) * k1[0]!, s.vr + (h / 2) * k1[1]!)
  deriv(s, newton, k3, s.r + (h / 2) * k2[0]!, s.vr + (h / 2) * k2[1]!)
  deriv(s, newton, k4, s.r + h * k3[0]!, s.vr + h * k3[1]!)
  const w = (i: number) => (h / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!)
  return { ...s, r: s.r + w(0), vr: s.vr + w(1), phi: s.phi + w(2), t: s.t + w(3), tau: s.tau + h }
}

/**
 * Step adapted to the local time scale, √(r³)/something: small near the hole,
 * large far away. Returns the new state; stops at the horizon (r ≤ 2.0001).
 */
export function advance(s: Geo, span: number, newton = false, accuracy = 0.004): Geo {
  let left = span
  let g = s
  while (left > 0 && (newton || g.r > HORIZON * 1.0001)) {
    const scale = Math.min(Math.pow(g.r, 1.5), g.r * g.r / Math.max(1e-9, Math.abs(g.L)))
    // Close to the horizon the motion is fast: shrink further with the distance to it.
    const near = newton ? 1 : Math.min(1, (g.r - HORIZON) / 0.5 + 0.02)
    const h = Math.min(left, accuracy * scale * near)
    g = geoStep(g, h, newton)
    left -= h
    if (newton && g.r < 0.05) break
  }
  return g
}

/** Weak-field perihelion advance per orbit for semi-major axis a and eccentricity e. */
export function precessionPerOrbit(a: number, e: number): number {
  return (6 * Math.PI) / (a * (1 - e * e))
}

/** Weak-field light deflection for impact parameter b, to second order. */
export function deflection(b: number): number {
  return 4 / b + (15 * Math.PI) / (4 * b * b)
}

/** The same launch for Newtonian gravity (speed in units of c, t = τ). */
export function launchNewton(r: number, speed: number, angle: number): Geo {
  return { r, vr: speed * Math.cos(angle), phi: 0, t: 0, tau: 0, L: r * speed * Math.sin(angle), E: 1, light: false }
}
