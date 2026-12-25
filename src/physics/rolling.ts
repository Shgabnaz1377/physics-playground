/**
 * Rolling down a slope. A body of mass m, radius r and moment of inertia I = k m r² on an
 * incline at angle θ. Rolling without slipping ties the spin to the motion (v = ωr), so part of
 * the falling energy goes into spin:
 *   a = g sin θ / (1 + k).
 * That needs friction f = k m a, which static friction can supply only while
 *   μ ≥ tan θ · k / (1 + k).
 * Below that the body skids: kinetic friction μ m g cos θ both slows the slide and spins the body
 * up, and the work lost to the skid becomes heat.
 */

export const G = 9.81

export interface Shape {
  id: string
  label: string
  /** I / (m r²). */
  k: number
  /** A block slides with no friction and does not turn. */
  slides?: boolean
}

export const SHAPES: readonly Shape[] = [
  { id: 'sphere', label: 'solid ball', k: 2 / 5 },
  { id: 'cylinder', label: 'solid cylinder', k: 1 / 2 },
  { id: 'shell', label: 'hollow ball', k: 2 / 3 },
  { id: 'hoop', label: 'hoop', k: 1 },
  { id: 'block', label: 'ice block (no friction)', k: 0, slides: true },
]

/** The friction coefficient below which a body of this k skids on a slope of θ radians. */
export function criticalMu(k: number, theta: number): number {
  return (Math.tan(theta) * k) / (1 + k)
}

export interface Motion {
  /** Acceleration of the centre down the slope, m/s². */
  a: number
  /** Rate of change of the rim speed ωr, m/s². Equal to a while rolling. */
  spin: number
  /** True if the body skids. */
  slipping: boolean
}

/** Constant accelerations on the slope (from rest they stay constant all the way down). */
export function motion(shape: Shape, theta: number, mu: number, g = G): Motion {
  const s = Math.sin(theta)
  const c = Math.cos(theta)
  if (shape.slides) return { a: g * s, spin: 0, slipping: false }
  if (mu >= criticalMu(shape.k, theta)) {
    const a = (g * s) / (1 + shape.k)
    return { a, spin: a, slipping: false }
  }
  return { a: g * (s - mu * c), spin: (mu * g * c) / shape.k, slipping: true }
}

/** Time to roll a distance L from rest. */
export function timeToBottom(m: Motion, L: number): number {
  return Math.sqrt((2 * L) / m.a)
}

export interface State {
  /** Distance travelled along the slope. */
  x: number
  /** Speed of the centre. */
  v: number
  /** Turned angle times radius (the length of rim that has unrolled). */
  arc: number
  /** Rim speed ωr. */
  w: number
}

/** Where the body is t seconds after release from rest. */
export function at(m: Motion, t: number): State {
  return { x: 0.5 * m.a * t * t, v: m.a * t, arc: 0.5 * m.spin * t * t, w: m.spin * t }
}

/**
 * Where the energy released by the drop has gone, per unit mass: into moving along, into
 * spinning, and into heat in the skid. The three add up to g·(drop) for every case.
 */
export function energy(shape: Shape, m: Motion, s: State, theta: number, mu: number, g = G) {
  const translational = 0.5 * s.v * s.v
  const rotational = 0.5 * shape.k * s.w * s.w
  const heat = m.slipping ? mu * g * Math.cos(theta) * (s.x - s.arc) : 0
  return { translational, rotational, heat, released: g * s.x * Math.sin(theta) }
}
