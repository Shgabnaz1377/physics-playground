/**
 * Markov chain Monte Carlo on two-dimensional targets.
 *
 * A target is an unnormalised log density log p(x, y) with its gradient.
 * Two samplers are offered:
 *
 *  - random-walk Metropolis: propose a Gaussian step, accept it with
 *    probability min(1, p(new)/p(old));
 *  - Hamiltonian Monte Carlo: give the point a random momentum, follow
 *    Hamilton's equations for H = −log p + |m|²/2 with the leapfrog scheme,
 *    then accept with probability min(1, e^{−ΔH}).
 *
 * Both leave p invariant (detailed balance), so long-run averages over the
 * chain converge to averages over p.
 */

import { gaussian } from '@/lib/random'

export interface Target {
  logp(x: number, y: number): number
  /** Gradient of log p, written into out. */
  grad(x: number, y: number, out: [number, number]): void
  /** True mean and variances where known (NaN otherwise). */
  mean: [number, number]
  variance: [number, number]
  /** Window shown on screen: [xmin, xmax, ymin, ymax]. */
  view: [number, number, number, number]
}

export const TARGETS = ['gaussian', 'banana', 'donut', 'two-modes'] as const
export type TargetName = (typeof TARGETS)[number]

/** A narrow, strongly correlated Gaussian: unit variances, correlation ρ. */
export function correlatedGaussian(rho: number): Target {
  const d = 1 - rho * rho
  return {
    logp: (x, y) => -(x * x - 2 * rho * x * y + y * y) / (2 * d),
    grad: (x, y, o) => {
      o[0] = -(x - rho * y) / d
      o[1] = -(y - rho * x) / d
    },
    mean: [0, 0],
    variance: [1, 1],
    view: [-3.5, 3.5, -3.5, 3.5],
  }
}

/**
 * A banana: x ~ N(0, 2²) and y | x ~ N(x²/4 − 1, 0.6²) (written with y up so
 * the banana opens upwards). Exact moments: E[y] = 0, Var y = 0.36 + 2.
 */
export function banana(): Target {
  const sx = 2
  const sy = 0.6
  return {
    logp: (x, y) => -(x * x) / (2 * sx * sx) - (y - (x * x) / 4 + 1) ** 2 / (2 * sy * sy),
    grad: (x, y, o) => {
      const r = (y - (x * x) / 4 + 1) / (sy * sy)
      o[0] = -x / (sx * sx) + r * (x / 2)
      o[1] = -r
    },
    // E[x²/4 − 1] = 4/4 − 1 = 0; Var(x²/4) = (2·16)/16 = 2.
    mean: [0, 0],
    variance: [sx * sx, sy * sy + 2],
    view: [-6, 6, -3, 7],
  }
}

/** A thin ring of radius R and width s. */
export function donut(R = 2.5, s = 0.25): Target {
  return {
    logp: (x, y) => -((Math.hypot(x, y) - R) ** 2) / (2 * s * s),
    grad: (x, y, o) => {
      const r = Math.hypot(x, y) || 1e-12
      const f = -(r - R) / (s * s) / r
      o[0] = f * x
      o[1] = f * y
    },
    mean: [0, 0],
    variance: [NaN, NaN],
    view: [-3.8, 3.8, -3.8, 3.8],
  }
}

/** Two equal, well separated round Gaussians at (±c, 0), width s. */
export function twoModes(c = 2.5, s = 0.6): Target {
  const lse = (a: number, b: number) => {
    const m = Math.max(a, b)
    return m + Math.log(Math.exp(a - m) + Math.exp(b - m))
  }
  const part = (x: number, y: number, sx: number) => -((x - sx) ** 2 + y * y) / (2 * s * s)
  return {
    logp: (x, y) => lse(part(x, y, c), part(x, y, -c)),
    grad: (x, y, o) => {
      const a = part(x, y, c)
      const b = part(x, y, -c)
      const m = Math.max(a, b)
      const wa = Math.exp(a - m)
      const wb = Math.exp(b - m)
      const w = wa / (wa + wb)
      o[0] = -(w * (x - c) + (1 - w) * (x + c)) / (s * s)
      o[1] = -y / (s * s)
    },
    mean: [0, 0],
    variance: [c * c + s * s, s * s],
    view: [-5, 5, -4, 4],
  }
}

export function makeTarget(name: TargetName): Target {
  switch (name) {
    case 'gaussian':
      return correlatedGaussian(0.95)
    case 'banana':
      return banana()
    case 'donut':
      return donut()
    case 'two-modes':
      return twoModes()
  }
}

export interface Chain {
  x: number
  y: number
  logp: number
  steps: number
  accepted: number
}

export function createChain(t: Target, x: number, y: number): Chain {
  return { x, y, logp: t.logp(x, y), steps: 0, accepted: 0 }
}

export interface StepResult {
  accepted: boolean
  /** The proposed point. */
  px: number
  py: number
}

/** One random-walk Metropolis step with Gaussian proposals of scale `step`. */
export function metropolis(c: Chain, t: Target, step: number, rnd: () => number): StepResult {
  const px = c.x + step * gaussian(rnd)
  const py = c.y + step * gaussian(rnd)
  const lp = t.logp(px, py)
  const accepted = Math.log(rnd()) < lp - c.logp
  c.steps++
  if (accepted) {
    c.x = px
    c.y = py
    c.logp = lp
    c.accepted++
  }
  return { accepted, px, py }
}

/**
 * Leapfrog integration of Hamilton's equations for H = −log p(q) + |m|²/2,
 * from (q, m) for L steps of size eps. Returns the end point; writes the
 * positions visited into `path` (x, y pairs) when given.
 */
export function leapfrog(
  t: Target,
  q: [number, number],
  m: [number, number],
  eps: number,
  L: number,
  path?: number[],
): { q: [number, number]; m: [number, number] } {
  const g: [number, number] = [0, 0]
  let [x, y] = q
  let [mx, my] = m
  path?.push(x, y)
  t.grad(x, y, g)
  mx += 0.5 * eps * g[0]
  my += 0.5 * eps * g[1]
  for (let i = 0; i < L; i++) {
    x += eps * mx
    y += eps * my
    path?.push(x, y)
    t.grad(x, y, g)
    const h = i === L - 1 ? 0.5 : 1
    mx += h * eps * g[0]
    my += h * eps * g[1]
  }
  return { q: [x, y], m: [mx, my] }
}

export function hamiltonian(t: Target, q: [number, number], m: [number, number]): number {
  return -t.logp(q[0], q[1]) + 0.5 * (m[0] * m[0] + m[1] * m[1])
}

/** One Hamiltonian Monte Carlo step. The leapfrog path is written into `path` when given. */
export function hmc(c: Chain, t: Target, eps: number, L: number, rnd: () => number, path?: number[]): StepResult & { dH: number } {
  const m0: [number, number] = [gaussian(rnd), gaussian(rnd)]
  const q0: [number, number] = [c.x, c.y]
  const end = leapfrog(t, q0, m0, eps, L, path)
  const H0 = -c.logp + 0.5 * (m0[0] ** 2 + m0[1] ** 2)
  const lp = t.logp(end.q[0], end.q[1])
  const H1 = -lp + 0.5 * (end.m[0] ** 2 + end.m[1] ** 2)
  const dH = H1 - H0
  const accepted = Number.isFinite(dH) && Math.log(rnd()) < -dH
  c.steps++
  if (accepted) {
    c.x = end.q[0]
    c.y = end.q[1]
    c.logp = lp
    c.accepted++
  }
  return { accepted, px: end.q[0], py: end.q[1], dH }
}

/** Normalised autocorrelation of a series at lags 0…maxLag. */
export function autocorrelation(s: ArrayLike<number>, maxLag: number): Float64Array {
  const n = s.length
  let mean = 0
  for (let i = 0; i < n; i++) mean += s[i]!
  mean /= n
  let v = 0
  for (let i = 0; i < n; i++) v += (s[i]! - mean) ** 2
  const out = new Float64Array(maxLag + 1)
  if (v === 0) {
    out[0] = 1
    return out
  }
  for (let k = 0; k <= maxLag && k < n; k++) {
    let c = 0
    for (let i = 0; i + k < n; i++) c += (s[i]! - mean) * (s[i + k]! - mean)
    out[k] = c / v
  }
  return out
}

/**
 * Effective sample size n / τ, with the integrated autocorrelation time τ
 * summed over Geyer's initial positive sequence (pairs of lags while their
 * sum stays positive).
 */
export function effectiveSampleSize(s: ArrayLike<number>, maxLag = Math.min(1000, s.length - 1)): number {
  const n = s.length
  if (n < 4) return n
  const r = autocorrelation(s, maxLag)
  let tau = -1
  for (let k = 0; k + 1 <= maxLag; k += 2) {
    const pair = r[k]! + r[k + 1]!
    if (!(pair > 0)) break
    tau += 2 * pair
  }
  return n / Math.max(tau, 1 / n)
}
