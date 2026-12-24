/**
 * Kapitza's pendulum: a pendulum whose pivot shakes up and down as a·cos ωt.
 * In the pivot's frame gravity becomes g − aω² cos ωt, so with θ measured from
 * hanging straight down,
 *   θ'' = −((g − aω² cos ωt) / l) sin θ − γ θ'.
 * Shaken fast enough (a²ω² > 2gl) the upside-down position becomes stable.
 */

export interface KapitzaParams {
  g: number
  /** Length, m. */
  l: number
  /** Pivot amplitude, m. */
  a: number
  /** Pivot angular frequency, rad/s. */
  w: number
  /** Damping rate, 1/s. */
  gamma: number
}

export interface KState {
  theta: number
  omega: number
  t: number
}

export const angularAcceleration = (theta: number, omega: number, t: number, P: KapitzaParams) =>
  (-(P.g - P.a * P.w * P.w * Math.cos(P.w * t)) / P.l) * Math.sin(theta) - P.gamma * omega

/** One RK4 step. */
export function rk4(s: KState, dt: number, P: KapitzaParams): void {
  const { theta: q, omega: v, t } = s
  const a1 = angularAcceleration(q, v, t, P)
  const q2 = q + 0.5 * dt * v
  const v2 = v + 0.5 * dt * a1
  const a2 = angularAcceleration(q2, v2, t + 0.5 * dt, P)
  const q3 = q + 0.5 * dt * v2
  const v3 = v + 0.5 * dt * a2
  const a3 = angularAcceleration(q3, v3, t + 0.5 * dt, P)
  const q4 = q + dt * v3
  const v4 = v + dt * a3
  const a4 = angularAcceleration(q4, v4, t + dt, P)
  s.theta = q + (dt / 6) * (v + 2 * v2 + 2 * v3 + v4)
  s.omega = v + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4)
  s.t = t + dt
}

/** The smallest pivot angular frequency that holds the pendulum upside down: ω = √(2gl) / a. */
export const kapitzaThreshold = (P: Pick<KapitzaParams, 'g' | 'l' | 'a'>) => Math.sqrt(2 * P.g * P.l) / P.a

/**
 * The averaged (effective) potential per unit ml²: the slow motion feels
 *   U = −(g/l) cos θ + (aω / 2l)² sin² θ.
 */
export const effectivePotential = (theta: number, P: KapitzaParams) =>
  (-P.g / P.l) * Math.cos(theta) + ((P.a * P.w) / (2 * P.l)) ** 2 * Math.sin(theta) ** 2

/**
 * Floquet multipliers of small oscillations about hanging (θ = 0) or inverted (θ = π):
 * the eigenvalues of the map over one pivot period. Stable when both have modulus ≤ 1.
 */
export function floquet(P: KapitzaParams, about: 'down' | 'up', steps = 2000): { multipliers: [number, number]; stable: boolean } {
  const T = (2 * Math.PI) / P.w
  const dt = T / steps
  const sign = about === 'down' ? -1 : 1
  const lin = (x: number, v: number, t: number) => ((sign * (P.g - P.a * P.w * P.w * Math.cos(P.w * t))) / P.l) * x - P.gamma * v
  const flow = (x0: number, v0: number): [number, number] => {
    let x = x0
    let v = v0
    let t = 0
    for (let k = 0; k < steps; k++) {
      const a1 = lin(x, v, t)
      const a2 = lin(x + 0.5 * dt * v, v + 0.5 * dt * a1, t + 0.5 * dt)
      const a3 = lin(x + 0.5 * dt * (v + 0.5 * dt * a1), v + 0.5 * dt * a2, t + 0.5 * dt)
      const a4 = lin(x + dt * (v + 0.5 * dt * a2), v + dt * a3, t + dt)
      x += (dt / 6) * (v + 2 * (v + 0.5 * dt * a1) + 2 * (v + 0.5 * dt * a2) + (v + dt * a3))
      v += (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4)
      t += dt
    }
    return [x, v]
  }
  const [m11, m21] = flow(1, 0)
  const [m12, m22] = flow(0, 1)
  const tr = m11 + m22
  const det = m11 * m22 - m12 * m21
  const disc = tr * tr - 4 * det
  let r1: number
  let r2: number
  if (disc >= 0) {
    r1 = Math.abs((tr + Math.sqrt(disc)) / 2)
    r2 = Math.abs((tr - Math.sqrt(disc)) / 2)
  } else {
    r1 = r2 = Math.sqrt(det)
  }
  return { multipliers: [r1, r2], stable: Math.max(r1, r2) <= 1 + 1e-9 }
}
