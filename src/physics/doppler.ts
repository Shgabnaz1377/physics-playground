/**
 * A point source moving at constant velocity v along the x axis, emitting wavefronts at frequency f
 * into a medium where waves travel at speed c. Wavefront k leaves at t_k = k/f from x_k = x0 + v t_k
 * and is a circle of radius c (t − t_k). Everything an observer hears follows from those circles.
 */

export interface Source {
  /** Starting x of the source (y = 0). */
  x0: number
  /** Source speed (along +x). */
  v: number
  /** Emission frequency. */
  f: number
  /** Wave speed. */
  c: number
}

export function emissionTime(s: Source, k: number): number {
  return k / s.f
}

export function sourceX(s: Source, t: number): number {
  return s.x0 + s.v * t
}

/** Time at which wavefront k reaches the observer at (ox, oy). */
export function arrivalTime(s: Source, k: number, ox: number, oy: number): number {
  const te = emissionTime(s, k)
  return te + Math.hypot(ox - sourceX(s, te), oy) / s.c
}

/**
 * Classical Doppler formula for a moving source and a still observer: f' = f / (1 − (v/c) cos θ),
 * where θ is the angle between the velocity and the line from the source to the observer, both at
 * the moment of emission.
 */
export function dopplerFrequency(s: Source, cosTheta: number): number {
  return s.f / (1 - (s.v / s.c) * cosTheta)
}

/**
 * The emission time whose wavefront reaches (ox, oy) at time t, for a subsonic source (unique).
 * Solves t − t_e = |r_obs − r_s(t_e)|/c by bisection; returns NaN if nothing emitted at t_e ≥ 0 arrives.
 */
export function retardedTime(s: Source, t: number, ox: number, oy: number): number {
  const g = (te: number) => te + Math.hypot(ox - sourceX(s, te), oy) / s.c - t
  let lo = 0
  let hi = t
  if (g(lo) > 0 || g(hi) < 0) return Number.NaN
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (g(mid) > 0) hi = mid
    else lo = mid
  }
  return 0.5 * (lo + hi)
}

/** Frequency the observer hears at time t (subsonic), from the Doppler formula at the retarded time. */
export function heardFrequency(s: Source, t: number, ox: number, oy: number): number {
  const te = retardedTime(s, t, ox, oy)
  if (Number.isNaN(te)) return Number.NaN
  const dx = ox - sourceX(s, te)
  return dopplerFrequency(s, dx / Math.hypot(dx, oy))
}

/** Half-angle of the Mach cone, sin α = c/v (only for v > c). */
export function machAngle(s: Source): number {
  return s.v > s.c ? Math.asin(s.c / s.v) : Number.NaN
}
