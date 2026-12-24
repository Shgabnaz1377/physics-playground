/**
 * The magnetic pendulum: an iron bob swinging over n magnets on a circle of
 * radius 1, a height h below its lowest point. In the small-swing (planar)
 * approximation, per unit mass,
 *   a = −k r − γ v + Σ (m_i − r) / (|m_i − r|² + h²)^{3/2}.
 * With friction it must come to rest over one of the magnets, but which one
 * depends on the start so sensitively that the basins are fractal.
 */

export interface PendulumParams {
  /** Number of magnets, evenly spaced on the unit circle. */
  n: number
  /** Spring constant of the pendulum's pull back to the centre. */
  k: number
  /** Friction. */
  gamma: number
  /** Height of the bob above the magnets. */
  h: number
}

export const magnets = (n: number): [number, number][] =>
  Array.from({ length: n }, (_, i) => [Math.cos((2 * Math.PI * i) / n + Math.PI / 2), Math.sin((2 * Math.PI * i) / n + Math.PI / 2)])

export function acceleration(x: number, y: number, vx: number, vy: number, P: PendulumParams, M = magnets(P.n)): [number, number] {
  let ax = -P.k * x - P.gamma * vx
  let ay = -P.k * y - P.gamma * vy
  const h2 = P.h * P.h
  for (const [mx, my] of M) {
    const dx = mx - x
    const dy = my - y
    const d2 = dx * dx + dy * dy + h2
    const inv = 1 / (d2 * Math.sqrt(d2))
    ax += dx * inv
    ay += dy * inv
  }
  return [ax, ay]
}

/** Potential energy per unit mass (the friction-free part). */
export function potential(x: number, y: number, P: PendulumParams, M = magnets(P.n)): number {
  let U = 0.5 * P.k * (x * x + y * y)
  for (const [mx, my] of M) U -= 1 / Math.sqrt((mx - x) ** 2 + (my - y) ** 2 + P.h * P.h)
  return U
}

export interface State {
  x: number
  y: number
  vx: number
  vy: number
}

/**
 * One step of a velocity-Verlet scheme with the friction treated implicitly at the second half kick.
 * `f` holds the friction-free force at the current position and is updated, so each step costs one force evaluation.
 */
export function stepCached(s: State, f: [number, number], dt: number, P: PendulumParams, M = magnets(P.n)): void {
  const hvx = s.vx + 0.5 * dt * (f[0] - P.gamma * s.vx)
  const hvy = s.vy + 0.5 * dt * (f[1] - P.gamma * s.vy)
  s.x += dt * hvx
  s.y += dt * hvy
  const [fx, fy] = acceleration(s.x, s.y, 0, 0, P, M)
  f[0] = fx
  f[1] = fy
  const den = 1 + 0.5 * dt * P.gamma
  s.vx = (hvx + 0.5 * dt * fx) / den
  s.vy = (hvy + 0.5 * dt * fy) / den
}

/** One step from scratch (the force is recomputed first). */
export function step(s: State, dt: number, P: PendulumParams, M = magnets(P.n)): void {
  stepCached(s, acceleration(s.x, s.y, 0, 0, P, M), dt, P, M)
}

/** Has the bob come to rest near a magnet? Tracks how long it has lingered in `hold`. */
export class SettleWatch {
  hold = 0
  private readonly near2: number
  constructor(
    private readonly M: [number, number][],
    n: number,
  ) {
    const near = 0.25 * Math.min(1, 2 * Math.sin(Math.PI / n))
    this.near2 = near * near
  }
  /** Returns the magnet's index once the bob has stayed slow and close for 1.5 time units, else −1. */
  update(s: State, dt: number): number {
    let best = -1
    for (let i = 0; i < this.M.length; i++) {
      const dx = s.x - this.M[i]![0]
      const dy = s.y - this.M[i]![1]
      if (dx * dx + dy * dy < this.near2) best = i
    }
    if (best >= 0 && s.vx * s.vx + s.vy * s.vy < 0.5) {
      this.hold += dt
      if (this.hold > 1.5) return best
    } else this.hold = 0
    return -1
  }
}

/**
 * Release the bob at rest from (x, y) and follow it until it stays near a magnet.
 * Returns the magnet's index (−1 if it has not settled by tMax) and the time taken.
 */
export function settle(x: number, y: number, P: PendulumParams, dt = 0.03, tMax = 60, M = magnets(P.n)) {
  const s: State = { x, y, vx: 0, vy: 0 }
  const f = acceleration(x, y, 0, 0, P, M)
  const watch = new SettleWatch(M, P.n)
  let t = 0
  for (; t < tMax; t += dt) {
    stepCached(s, f, dt, P, M)
    const m = watch.update(s, dt)
    if (m >= 0) return { magnet: m, time: t }
  }
  return { magnet: -1, time: t }
}
