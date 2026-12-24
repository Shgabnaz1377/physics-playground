/**
 * The circular restricted three-body problem, in the frame rotating with two
 * masses on circular orbits. Units: separation 1, total mass 1, angular
 * speed 1. The heavier mass 1 − μ sits at (−μ, 0), the lighter μ at (1 − μ, 0).
 */

export interface Body {
  x: number
  y: number
  vx: number
  vy: number
}

/** The effective potential Ω, whose hills hold the Lagrange points. */
export function omega(mu: number, x: number, y: number): number {
  const r1 = Math.hypot(x + mu, y)
  const r2 = Math.hypot(x - 1 + mu, y)
  return (x * x + y * y) / 2 + (1 - mu) / r1 + mu / r2
}

/** The Jacobi constant C = 2Ω − v², conserved along every orbit in the rotating frame. */
export function jacobi(mu: number, b: Body): number {
  return 2 * omega(mu, b.x, b.y) - b.vx * b.vx - b.vy * b.vy
}

/** Gravity plus the centrifugal pull (∇Ω); the Coriolis term is added in the step. */
export function gradOmega(mu: number, x: number, y: number): [number, number] {
  const dx1 = x + mu
  const dx2 = x - 1 + mu
  const r1 = Math.hypot(dx1, y)
  const r2 = Math.hypot(dx2, y)
  const a = (1 - mu) / (r1 * r1 * r1)
  const b = mu / (r2 * r2 * r2)
  return [x - a * dx1 - b * dx2, y - a * y - b * y]
}

function deriv(mu: number, s: Body): [number, number, number, number] {
  const [gx, gy] = gradOmega(mu, s.x, s.y)
  return [s.vx, s.vy, gx + 2 * s.vy, gy - 2 * s.vx]
}

/** Distance to the nearer mass. */
export function nearest(mu: number, b: Body): number {
  return Math.min(Math.hypot(b.x + mu, b.y), Math.hypot(b.x - 1 + mu, b.y))
}

/** Advance by time T with RK4, shortening steps near either mass. */
export function advance(mu: number, b: Body, T: number, maxStep = 0.01): void {
  let left = T
  while (left > 1e-12) {
    const r = nearest(mu, b)
    const h = Math.min(left, maxStep, Math.max(1e-5, 0.03 * r ** 1.5))
    left -= h
    const k1 = deriv(mu, b)
    const s2 = { x: b.x + (h / 2) * k1[0], y: b.y + (h / 2) * k1[1], vx: b.vx + (h / 2) * k1[2], vy: b.vy + (h / 2) * k1[3] }
    const k2 = deriv(mu, s2)
    const s3 = { x: b.x + (h / 2) * k2[0], y: b.y + (h / 2) * k2[1], vx: b.vx + (h / 2) * k2[2], vy: b.vy + (h / 2) * k2[3] }
    const k3 = deriv(mu, s3)
    const s4 = { x: b.x + h * k3[0], y: b.y + h * k3[1], vx: b.vx + h * k3[2], vy: b.vy + h * k3[3] }
    const k4 = deriv(mu, s4)
    b.x += (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])
    b.y += (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
    b.vx += (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
    b.vy += (h / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3])
  }
}

function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let flo = f(lo)
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2
    const fm = f(mid)
    if (fm * flo > 0) {
      lo = mid
      flo = fm
    } else hi = mid
  }
  return (lo + hi) / 2
}

/** The five Lagrange points, L1 to L5. */
export function lagrangePoints(mu: number): [number, number][] {
  const fx = (x: number) => gradOmega(mu, x, 0)[0]
  const e = 1e-9
  const L1 = bisect(fx, -mu + e, 1 - mu - e)
  const L2 = bisect(fx, 1 - mu + e, 2)
  const L3 = bisect(fx, -2, -mu - e)
  const h = Math.sqrt(3) / 2
  return [
    [L1, 0],
    [L2, 0],
    [L3, 0],
    [0.5 - mu, h],
    [0.5 - mu, -h],
  ]
}

/** Routh's criterion: L4 and L5 are stable when 27 μ(1 − μ) < 1, i.e. μ below about 0.0385. */
export const ROUTH = (1 - Math.sqrt(23 / 27)) / 2

export function trojansStable(mu: number): boolean {
  return 27 * mu * (1 - mu) < 1
}

/** Convert a rotating-frame state to the inertial frame at time t (positions only). */
export function toInertial(x: number, y: number, t: number): [number, number] {
  const c = Math.cos(t)
  const s = Math.sin(t)
  return [c * x - s * y, s * x + c * y]
}
