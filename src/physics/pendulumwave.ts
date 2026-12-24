/**
 * A pendulum wave: a row of pendulums whose lengths are tuned so that in one
 * cycle time each makes one more swing than its neighbour.
 */

export const G = 9.81

/** Arithmetic–geometric mean. */
export function agm(a: number, b: number): number {
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-15 * a; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]
  return (a + b) / 2
}

/** Complete elliptic integral of the first kind K(k), by the AGM. */
export function ellipticK(k: number): number {
  return Math.PI / (2 * agm(1, Math.sqrt(1 - k * k)))
}

/** Exact period of a pendulum of length L swinging to amplitude θ0 (radians). */
export function period(L: number, theta0: number, g = G): number {
  return 4 * Math.sqrt(L / g) * ellipticK(Math.sin(theta0 / 2))
}

/** How much longer than the small-swing period a swing of amplitude θ0 takes. */
export function stretch(theta0: number): number {
  return ellipticK(Math.sin(theta0 / 2)) / (Math.PI / 2)
}

/**
 * Lengths for N pendulums where pendulum n makes n0 + n small swings in the
 * cycle time: L = g (cycle / 2π(n0 + n))².
 */
export function lengths(N: number, cycle: number, n0: number, g = G): number[] {
  return Array.from({ length: N }, (_, n) => g * (cycle / (2 * Math.PI * (n0 + n))) ** 2)
}

/** One RK4 step of θ'' = −(g/L) sin θ. */
export function rk4(theta: number, omega: number, L: number, h: number, g = G): [number, number] {
  const f = (t: number) => -(g / L) * Math.sin(t)
  const k1t = omega
  const k1w = f(theta)
  const k2t = omega + (h / 2) * k1w
  const k2w = f(theta + (h / 2) * k1t)
  const k3t = omega + (h / 2) * k2w
  const k3w = f(theta + (h / 2) * k2t)
  const k4t = omega + h * k3w
  const k4w = f(theta + h * k3t)
  return [theta + (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t), omega + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w)]
}

/** Advance by time T in steps no longer than maxStep. */
export function evolve(theta: number, omega: number, L: number, T: number, maxStep = 1 / 240, g = G): [number, number] {
  const n = Math.max(1, Math.ceil(Math.abs(T) / maxStep))
  const h = T / n
  for (let i = 0; i < n; i++) [theta, omega] = rk4(theta, omega, L, h, g)
  return [theta, omega]
}
