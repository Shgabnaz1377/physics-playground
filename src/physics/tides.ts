/**
 * Equilibrium tides from the Moon and the Sun. SI units unless noted.
 */

export const G = 6.674e-11
export const EARTH = { mass: 5.972e24, radius: 6.371e6 }
export const MOON = { mass: 7.342e22, distance: 3.844e8 }
export const SUN = { mass: 1.989e30, distance: 1.496e11 }

/** Sidereal day, lunar sidereal month and year, in hours. */
export const SIDEREAL_DAY = 23.9345
export const LUNAR_MONTH = 27.3217 * 24
export const YEAR = 365.2564 * 24

/**
 * Tidal acceleration at offset (x, y) from Earth's centre due to a body of
 * mass M at (d, 0): its pull there minus its pull on Earth's centre.
 */
export function tidalAccel(M: number, d: number, x: number, y: number): [number, number] {
  const dx = d - x
  const dy = -y
  const r3 = Math.hypot(dx, dy) ** 3
  return [G * M * (dx / r3 - 1 / (d * d)), G * M * (dy / r3)]
}

/** Peak-to-trough range of the equilibrium tide raised by a body: (3/2)(M/Mₑ)(R/d)³R. */
export function equilibriumRange(M: number, d: number): number {
  return 1.5 * (M / EARTH.mass) * (EARTH.radius / d) ** 3 * EARTH.radius
}

/** Equilibrium tide height at angle θ from the direction of the body, in m. */
export function height(M: number, d: number, theta: number): number {
  const c = Math.cos(theta)
  return (M / EARTH.mass) * (EARTH.radius / d) ** 3 * EARTH.radius * ((3 * c * c - 1) / 2)
}

/** Directions (radians, in Earth's equatorial plane) of the Moon and Sun at time t hours. */
export function directions(tHours: number, moonPhase0 = 0): { moon: number; sun: number } {
  return {
    moon: moonPhase0 + (2 * Math.PI * tHours) / LUNAR_MONTH,
    sun: (2 * Math.PI * tHours) / YEAR,
  }
}

/** Longitude of a point on the equator fixed to the spinning Earth. */
export function spin(tHours: number, lon0 = 0): number {
  return lon0 + (2 * Math.PI * tHours) / SIDEREAL_DAY
}

export type Source = 'both' | 'moon' | 'sun'

/** Tide at an equatorial town at time t hours. */
export function townTide(tHours: number, source: Source = 'both', moonPhase0 = 0, lon0 = 0): number {
  const { moon, sun } = directions(tHours, moonPhase0)
  const a = spin(tHours, lon0)
  let h = 0
  if (source !== 'sun') h += height(MOON.mass, MOON.distance, a - moon)
  if (source !== 'moon') h += height(SUN.mass, SUN.distance, a - sun)
  return h
}

/** The synodic month: new moon to new moon, in hours. */
export const SYNODIC_MONTH = 1 / (1 / LUNAR_MONTH - 1 / YEAR)
/** Time between successive high tides from the Moon, in hours: half a lunar day. */
export const SEMIDIURNAL = 0.5 / (1 / SIDEREAL_DAY - 1 / LUNAR_MONTH)
