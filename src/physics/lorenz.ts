/**
 * The Lorenz (1963) system, a three-variable truncation of convection in a fluid layer:
 *
 *     ẋ = σ (y − x),   ẏ = x (ρ − z) − y,   ż = x y − β z.
 *
 * With Lorenz's values σ = 10, β = 8/3, ρ = 28 trajectories settle onto the butterfly-shaped
 * strange attractor, on which nearby points separate like e^{λt} with λ ≈ 0.906.
 */

export interface LorenzParams {
  sigma: number
  rho: number
  beta: number
}

export const CLASSIC: LorenzParams = { sigma: 10, rho: 28, beta: 8 / 3 }

export function deriv(p: LorenzParams, x: number, y: number, z: number, out: Float64Array, o = 0): void {
  out[o] = p.sigma * (y - x)
  out[o + 1] = x * (p.rho - z) - y
  out[o + 2] = x * y - p.beta * z
}

/**
 * Advance many points at once with classical RK4. `pts` holds x, y, z for each point.
 * Allocation-free: scratch space is passed in and grown on demand.
 */
export class LorenzCloud {
  readonly pts: Float64Array
  private readonly k: Float64Array

  constructor(
    readonly count: number,
    public params: LorenzParams,
  ) {
    this.pts = new Float64Array(3 * count)
    this.k = new Float64Array(12)
  }

  step(h: number): void {
    const { pts, k, params } = this
    for (let i = 0; i < this.count; i++) {
      const o = 3 * i
      const x = pts[o]!
      const y = pts[o + 1]!
      const z = pts[o + 2]!
      deriv(params, x, y, z, k, 0)
      deriv(params, x + 0.5 * h * k[0]!, y + 0.5 * h * k[1]!, z + 0.5 * h * k[2]!, k, 3)
      deriv(params, x + 0.5 * h * k[3]!, y + 0.5 * h * k[4]!, z + 0.5 * h * k[5]!, k, 6)
      deriv(params, x + h * k[6]!, y + h * k[7]!, z + h * k[8]!, k, 9)
      pts[o] = x + (h / 6) * (k[0]! + 2 * k[3]! + 2 * k[6]! + k[9]!)
      pts[o + 1] = y + (h / 6) * (k[1]! + 2 * k[4]! + 2 * k[7]! + k[10]!)
      pts[o + 2] = z + (h / 6) * (k[2]! + 2 * k[5]! + 2 * k[8]! + k[11]!)
    }
  }

  /** Put every point in a small ball of radius r around (x, y, z), deterministically. */
  seedBall(x: number, y: number, z: number, r: number, rand: () => number): void {
    for (let i = 0; i < this.count; i++) {
      // Rejection-sample the unit ball.
      let a: number, b: number, c: number
      do {
        a = 2 * rand() - 1
        b = 2 * rand() - 1
        c = 2 * rand() - 1
      } while (a * a + b * b + c * c > 1)
      this.pts[3 * i] = x + r * a
      this.pts[3 * i + 1] = y + r * b
      this.pts[3 * i + 2] = z + r * c
    }
  }

  /** Root-mean-square distance of the points from their centroid. */
  spread(): number {
    let cx = 0
    let cy = 0
    let cz = 0
    const n = this.count
    for (let i = 0; i < n; i++) {
      cx += this.pts[3 * i]!
      cy += this.pts[3 * i + 1]!
      cz += this.pts[3 * i + 2]!
    }
    cx /= n
    cy /= n
    cz /= n
    let s = 0
    for (let i = 0; i < n; i++) {
      s += (this.pts[3 * i]! - cx) ** 2 + (this.pts[3 * i + 1]! - cy) ** 2 + (this.pts[3 * i + 2]! - cz) ** 2
    }
    return Math.sqrt(s / n)
  }
}

/** The two non-trivial fixed points C± (they exist for ρ > 1). */
export function fixedPoints(p: LorenzParams): [number, number, number][] {
  if (p.rho <= 1) return []
  const a = Math.sqrt(p.beta * (p.rho - 1))
  return [
    [a, a, p.rho - 1],
    [-a, -a, p.rho - 1],
  ]
}

/** ρ above which C± lose stability in a subcritical Hopf bifurcation (needs σ > β + 1). */
export function hopfRho(p: Pick<LorenzParams, 'sigma' | 'beta'>): number {
  return (p.sigma * (p.sigma + p.beta + 3)) / (p.sigma - p.beta - 1)
}

/** Trace of the Jacobian: phase-space volumes shrink like e^{−(σ+1+β)t} everywhere. */
export function divergence(p: LorenzParams): number {
  return -(p.sigma + 1 + p.beta)
}

/**
 * Largest Lyapunov exponent by Benettin's method: follow a reference trajectory and a companion
 * a distance d0 away, renormalising the separation back to d0 every `every` steps and averaging
 * the logarithmic growth.
 */
export function lyapunov(
  p: LorenzParams,
  opts: { h?: number; transient?: number; time?: number; d0?: number; every?: number } = {},
): number {
  const { h = 0.005, transient = 20, time = 200, d0 = 1e-8, every = 10 } = opts
  const c = new LorenzCloud(2, p)
  c.pts.set([1, 1, 1, 1, 1, 1])
  for (let t = 0; t < transient; t += h) c.step(h)
  const q = c.pts
  q[3] = q[0]! + d0
  q[4] = q[1]!
  q[5] = q[2]!
  let sum = 0
  const steps = Math.round(time / h)
  for (let n = 1; n <= steps; n++) {
    c.step(h)
    if (n % every === 0) {
      const dx = q[3]! - q[0]!
      const dy = q[4]! - q[1]!
      const dz = q[5]! - q[2]!
      const d = Math.hypot(dx, dy, dz)
      sum += Math.log(d / d0)
      const s = d0 / d
      q[3] = q[0]! + dx * s
      q[4] = q[1]! + dy * s
      q[5] = q[2]! + dz * s
    }
  }
  return sum / (steps * h)
}
