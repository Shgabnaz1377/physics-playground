/**
 * Rutherford scattering of alpha particles. Lengths are in femtometres and the
 * alpha's incoming speed is 1, so the Coulomb push is a = K r̂ / r² with
 * K = d / 2, where d is the head-on distance of closest approach.
 */

/** e²/4πε₀ in MeV·fm. */
export const COULOMB = 1.44

/** Head-on closest approach of a charge-z particle with kinetic energy E (MeV) on charge Z, in fm. */
export function closestApproach(z: number, Z: number, energyMeV: number): number {
  return (COULOMB * z * Z) / energyMeV
}

/** Approximate nuclear radius, 1.2 A^(1/3) fm, taking A ≈ 2.5 Z for heavy nuclei and 2Z for light ones. */
export function nuclearRadius(Z: number): number {
  const A = Z < 20 ? 2 * Z : 2.5 * Z
  return 1.2 * Math.cbrt(A)
}

/** Point-nucleus scattering angle (radians) for impact parameter b: tan(θ/2) = d / 2b. */
export function scatteringAngle(d: number, b: number): number {
  return 2 * Math.atan2(d, 2 * b)
}

/** The impact parameter that scatters through θ. */
export function impactFor(d: number, theta: number): number {
  return (d / 2) / Math.tan(theta / 2)
}

/** Rutherford's differential cross-section dσ/dΩ in fm² per steradian. */
export function crossSection(d: number, theta: number): number {
  const s = Math.sin(theta / 2)
  return (d / 4) ** 2 / s ** 4
}

/**
 * The share of a uniform round beam of radius R that a point nucleus scatters
 * through angles between lo and hi.
 */
export function fractionBetween(d: number, R: number, lo: number, hi: number): number {
  const b = (t: number) => (t <= 0 ? R : Math.min(R, impactFor(d, t)))
  const bl = b(lo)
  const bh = hi >= Math.PI ? 0 : b(hi)
  return Math.max(0, bl * bl - bh * bh) / (R * R)
}

export type Model = 'nucleus' | 'pudding'

/** Acceleration on the alpha: a point nucleus, or Thomson's charge spread through a ball of radius A. */
export function accel(model: Model, d: number, A: number, x: number, y: number): [number, number] {
  const K = d / 2
  const r2 = x * x + y * y
  const r = Math.sqrt(r2)
  if (model === 'pudding' && r < A) {
    const f = K / (A * A * A)
    return [f * x, f * y]
  }
  const f = K / (r2 * r)
  return [f * x, f * y]
}

export interface Alpha {
  x: number
  y: number
  vx: number
  vy: number
}

/** Advance by time T with RK4 steps no longer than a fiftieth of the distance to the centre. */
export function advance(p: Alpha, model: Model, d: number, A: number, T: number, maxStep = 1): void {
  let left = T
  while (left > 1e-12) {
    const r = Math.hypot(p.x, p.y)
    const h = Math.min(left, maxStep, Math.max(0.02 * r, 0.002) / Math.max(1, Math.hypot(p.vx, p.vy)))
    left -= h
    const { x, y, vx, vy } = p
    const [a1x, a1y] = accel(model, d, A, x, y)
    const [a2x, a2y] = accel(model, d, A, x + (h / 2) * vx, y + (h / 2) * vy)
    const v2x = vx + (h / 2) * a1x
    const v2y = vy + (h / 2) * a1y
    const [a3x, a3y] = accel(model, d, A, x + (h / 2) * v2x, y + (h / 2) * v2y)
    const v3x = vx + (h / 2) * a2x
    const v3y = vy + (h / 2) * a2y
    const [a4x, a4y] = accel(model, d, A, x + h * v3x, y + h * v3y)
    const v4x = vx + h * a3x
    const v4y = vy + h * a3y
    p.x = x + (h / 6) * (vx + 2 * v2x + 2 * v3x + v4x)
    p.y = y + (h / 6) * (vy + 2 * v2y + 2 * v3y + v4y)
    p.vx = vx + (h / 6) * (a1x + 2 * a2x + 2 * a3x + a4x)
    p.vy = vy + (h / 6) * (a1y + 2 * a2y + 2 * a3y + a4y)
  }
}

/**
 * The directions the alpha came in along and will leave along, read from its
 * position and velocity anywhere outside the charge through the conserved
 * Laplace–Runge–Lenz vector of the repulsive Coulomb orbit. Also returns the
 * speed at infinity and the true impact parameter.
 */
export function asymptotes(p: Alpha, d: number): { in: number; out: number; vInf: number; b: number } {
  const K = d / 2
  const r = Math.hypot(p.x, p.y)
  const v2 = p.vx * p.vx + p.vy * p.vy
  const vInf = Math.sqrt(v2 + (2 * K) / r)
  const h = p.x * p.vy - p.y * p.vx
  // B = v × h ẑ + K r̂, the same all along the orbit.
  const Bx = p.vy * h + (K * p.x) / r
  const By = -p.vx * h + (K * p.y) / r
  const hv = h * vInf
  // Leaving, r̂ = v̂ = u: B = [[K, hv], [-hv, K]] u.  Arriving, r̂ = -u: B = [[-K, hv], [-hv, -K]] u.
  const out = Math.atan2(hv * Bx + K * By, K * Bx - hv * By)
  const inn = Math.atan2(hv * Bx - K * By, -K * Bx - hv * By)
  return { in: inn, out, vInf, b: Math.abs(h) / vInf }
}

/**
 * The scattering angle, 0 to π, of an alpha now outside the charge that came in
 * heading at angle inAngle (along +x by default).
 */
export function deflection(p: Alpha, d: number, inAngle = 0): number {
  let t = Math.abs(asymptotes(p, d).out - inAngle) % (2 * Math.PI)
  if (t > Math.PI) t = 2 * Math.PI - t
  return t
}

/**
 * Velocity for an alpha placed at (x, y), x < 0, on the orbit of one that came
 * from infinity at speed 1 with impact parameter |y|: the speed follows from
 * energy and the direction from angular momentum. Of the two directions that
 * fit, it takes the one nearest to +x.
 */
export function launchVelocity(x: number, y: number, d: number): [number, number] {
  const r = Math.hypot(x, y)
  const v = Math.sqrt(Math.max(0, 1 - d / r))
  // Need x vy - y vx = -y, i.e. A sin φ + B cos φ = -y.
  const A = x * v
  const B = -y * v
  const R = Math.hypot(A, B)
  const psi = Math.atan2(B, A)
  const s = Math.asin(Math.max(-1, Math.min(1, -y / R)))
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  const p1 = wrap(s - psi)
  const p2 = wrap(Math.PI - s - psi)
  const phi = Math.abs(p1) < Math.abs(p2) ? p1 : p2
  return [v * Math.cos(phi), v * Math.sin(phi)]
}
