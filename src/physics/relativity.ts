/**
 * Special relativity in one space dimension, in units where c = 1.
 *
 * An event is [t, x]. A frame moving at velocity β along x sees the event at
 * t' = γ(t − βx), x' = γ(x − βt) with γ = 1/√(1 − β²) (the Lorentz boost). The interval
 * s² = Δt² − Δx² is the same in every frame: positive between events that can be joined by a
 * clock (timelike), negative when no signal can link them (spacelike), zero along a light ray.
 */

export type Event = readonly [t: number, x: number]

export function gamma(beta: number): number {
  return 1 / Math.sqrt(1 - beta * beta)
}

/** Coordinates of an event in the frame moving at velocity β. */
export function boost(e: Event, beta: number): [number, number] {
  const g = gamma(beta)
  return [g * (e[0] - beta * e[1]), g * (e[1] - beta * e[0])]
}

/** The invariant interval s² = Δt² − Δx² between two events. */
export function interval(a: Event, b: Event): number {
  const dt = b[0] - a[0]
  const dx = b[1] - a[1]
  return dt * dt - dx * dx
}

export type Separation = 'timelike' | 'spacelike' | 'lightlike'

export function separation(a: Event, b: Event, eps = 1e-9): Separation {
  const s2 = interval(a, b)
  if (Math.abs(s2) < eps) return 'lightlike'
  return s2 > 0 ? 'timelike' : 'spacelike'
}

/**
 * The frame velocity in which two events happen at the same time (spacelike pair) or at the same
 * place (timelike pair). For a spacelike pair it is β = Δt/Δx, for a timelike pair Δx/Δt.
 */
export function specialFrame(a: Event, b: Event): number {
  const dt = b[0] - a[0]
  const dx = b[1] - a[1]
  return Math.abs(dt) < Math.abs(dx) ? dt / dx : dx / dt
}

/** Relativistic addition of collinear velocities. */
export function addVelocities(u: number, v: number): number {
  return (u + v) / (1 + u * v)
}

export function rapidity(beta: number): number {
  return Math.atanh(beta)
}

/** Proper time along a worldline given as a list of events (straight segments between them). */
export function properTime(path: readonly Event[]): number {
  let tau = 0
  for (let i = 1; i < path.length; i++) {
    const s2 = interval(path[i - 1]!, path[i]!)
    if (s2 < 0) throw new RangeError('worldline segment is faster than light')
    tau += Math.sqrt(s2)
  }
  return tau
}

/** Ratio of received to emitted frequency for a source receding at β (approaching if β < 0). */
export function dopplerRatio(beta: number): number {
  return Math.sqrt((1 - beta) / (1 + beta))
}

/** Position at coordinate time t on a piecewise-straight worldline (clamped to its ends). */
export function positionAt(path: readonly Event[], t: number): number {
  if (t <= path[0]![0]) return path[0]![1]
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!
    const b = path[i]!
    if (t <= b[0]) return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0])
  }
  return path[path.length - 1]![1]
}

/** Proper time elapsed along a worldline up to coordinate time t. */
export function properTimeAt(path: readonly Event[], t: number): number {
  let tau = 0
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!
    const b = path[i]!
    if (t <= a[0]) break
    const end: Event = t < b[0] ? [t, a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0])] : b
    tau += Math.sqrt(Math.max(0, interval(a, end)))
  }
  return tau
}

/**
 * Light signals sent from one worldline at every whole unit of its proper time, and the
 * coordinate time at which each reaches another worldline. Returns [emission, reception] pairs.
 * Light moves at ±1, so reception solves x_r(t) = x_e + sign·(t − t_e) by bisection.
 */
export function signals(from: readonly Event[], to: readonly Event[], every = 1): [Event, Event][] {
  const out: [Event, Event][] = []
  const tEnd = from[from.length - 1]![0]
  const total = properTime(from)
  for (let tau = every; tau <= total + 1e-9; tau += every) {
    // Coordinate time at which `from` has aged tau.
    let lo = from[0]![0]
    let hi = tEnd
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2
      if (properTimeAt(from, mid) < tau) lo = mid
      else hi = mid
    }
    const te = (lo + hi) / 2
    const xe = positionAt(from, te)
    const toEnd = to[to.length - 1]![0]
    const xr0 = positionAt(to, te)
    if (Math.abs(xr0 - xe) < 1e-12) {
      out.push([[te, xe], [te, xe]])
      continue
    }
    const dir = Math.sign(xr0 - xe)
    // Gap between the receiver and the light front; it shrinks to zero at reception.
    const gap = (t: number) => dir * (positionAt(to, t) - (xe + dir * (t - te)))
    if (gap(toEnd) > 0) continue
    lo = te
    hi = toEnd
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2
      if (gap(mid) > 0) lo = mid
      else hi = mid
    }
    const tr = (lo + hi) / 2
    out.push([[te, xe], [tr, positionAt(to, tr)]])
  }
  return out
}

/** The twin paradox: the traveller goes out at speed β for time T/2 and comes back. */
export function twinPaths(beta: number, T: number): { home: Event[]; traveller: Event[] } {
  return {
    home: [
      [0, 0],
      [T, 0],
    ],
    traveller: [
      [0, 0],
      [T / 2, (beta * T) / 2],
      [T, 0],
    ],
  }
}
