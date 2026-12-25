/**
 * Buffon's needle (1777): drop a needle of length l on a floor of parallel lines a distance d
 * apart. With its centre's distance y to the nearest line uniform on [0, d/2] and its angle θ to the
 * lines uniform on [0, π/2], it crosses a line when y ≤ (l/2) sin θ. For l ≤ d that happens with
 * probability P = 2l / (π d), so counting crossings measures π.
 */

/** Probability that a needle of length l crosses one of the lines spaced d apart. */
export function crossingProbability(l: number, d: number): number {
  if (l <= d) return (2 * l) / (Math.PI * d)
  // A long needle can cross several lines; this is the chance it crosses at least one.
  const r = Math.sqrt(l * l - d * d)
  return 1 + (2 / (Math.PI * d)) * (l - r - d * Math.asin(d / l))
}

/** The expected number of lines crossed, 2l / (π d), for any length (each bit of needle counts). */
export const expectedCrossings = (l: number, d: number) => (2 * l) / (Math.PI * d)

export interface Needle {
  /** Centre, in units of the line spacing; lines are at y = 0, 1, 2, … */
  x: number
  y: number
  /** Angle to the lines. */
  theta: number
  /** Lines crossed. */
  crossings: number
}

/** Drop one needle of length l (in units of the spacing) at random into the strip 0 ≤ y < rows. */
export function drop(l: number, rows: number, width: number, rnd: () => number): Needle {
  const x = rnd() * width
  const y = rnd() * rows
  const theta = rnd() * Math.PI
  const half = (l / 2) * Math.abs(Math.sin(theta))
  // Lines with an integer y between the needle's two ends.
  const crossings = Math.floor(y + half) - Math.floor(y - half)
  return { x, y, theta, crossings }
}

/** π estimated from n needles and their total crossings, using E[crossings] = 2l/(π d). */
export function estimatePi(l: number, n: number, crossings: number): number {
  return crossings > 0 ? (2 * l * n) / crossings : Infinity
}
