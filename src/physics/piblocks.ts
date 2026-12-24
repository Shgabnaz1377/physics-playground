/**
 * Two blocks and a wall on a frictionless floor, with perfectly elastic
 * collisions. With a mass ratio of 100^(k−1) the number of collisions spells
 * the first k digits of π (Galperin, 2003).
 */

export interface Blocks {
  /** Left edges, in m. */
  x1: number
  x2: number
  v1: number
  v2: number
  m1: number
  m2: number
  /** Width of the small block: the big one sits at x2 ≥ x1 + w1. */
  w1: number
  collisions: number
  t: number
}

export function setup(digits: number, w1 = 0.5): Blocks {
  return { x1: 2, x2: 4, v1: 0, v2: -1, m1: 1, m2: 100 ** (digits - 1), w1, collisions: 0, t: 0 }
}

/** Elastic collision between the blocks: momentum and energy both kept. */
export function bounce(b: Blocks): void {
  const { m1, m2, v1, v2 } = b
  const s = m1 + m2
  b.v1 = ((m1 - m2) * v1 + 2 * m2 * v2) / s
  b.v2 = ((m2 - m1) * v2 + 2 * m1 * v1) / s
}

/** True once neither block can catch the other or reach the wall again. */
export function finished(b: Blocks): boolean {
  return b.v1 >= 0 && b.v2 >= b.v1
}

/** Time until the next event, and which: 'wall' or 'blocks'. */
export function nextEvent(b: Blocks): { dt: number; kind: 'wall' | 'blocks' | 'none' } {
  let dt = Infinity
  let kind: 'wall' | 'blocks' | 'none' = 'none'
  if (b.v1 < 0) {
    dt = b.x1 / -b.v1
    kind = 'wall'
  }
  if (b.v1 > b.v2) {
    const tc = Math.max(0, b.x2 - b.x1 - b.w1) / (b.v1 - b.v2)
    if (tc < dt) {
      dt = tc
      kind = 'blocks'
    }
  }
  return { dt, kind }
}

/**
 * Advance to time t, handling every collision on the way. Returns the number of
 * collisions processed. maxEvents guards a single call.
 */
export function advanceTo(b: Blocks, t: number, maxEvents = 1e7): number {
  let n = 0
  while (n < maxEvents) {
    const e = nextEvent(b)
    if (e.kind === 'none' || b.t + e.dt > t) {
      const h = t - b.t
      b.x1 += b.v1 * h
      b.x2 += b.v2 * h
      b.t = t
      return n
    }
    b.x1 += b.v1 * e.dt
    b.x2 += b.v2 * e.dt
    b.t += e.dt
    if (e.kind === 'wall') {
      b.x1 = 0
      b.v1 = -b.v1
    } else {
      b.x1 = b.x2 - b.w1
      bounce(b)
    }
    b.collisions++
    n++
  }
  return n
}

/** Count every collision, running to the end. */
export function countCollisions(digits: number): number {
  const b = setup(digits)
  while (!finished(b)) {
    const e = nextEvent(b)
    if (e.kind === 'none') break
    b.x1 += b.v1 * e.dt
    b.x2 += b.v2 * e.dt
    if (e.kind === 'wall') {
      b.x1 = 0
      b.v1 = -b.v1
    } else {
      b.x1 = b.x2 - b.w1
      bounce(b)
    }
    b.collisions++
  }
  return b.collisions
}

/**
 * In the coordinates (√m₁ v₁, √m₂ v₂) energy is a circle; each block collision
 * turns the state about its centre by 2θ with tan θ = √(m₁/m₂), and each wall bounce
 * reflects it. So the count is the largest N with Nθ < π.
 */
export function angle(m1: number, m2: number): number {
  return Math.atan(Math.sqrt(m1 / m2))
}

export function predictedCount(m1: number, m2: number): number {
  const th = angle(m1, m2)
  return Math.ceil(Math.PI / th) - 1
}
