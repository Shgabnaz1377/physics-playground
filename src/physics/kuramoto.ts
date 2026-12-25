/**
 * The Kuramoto model of synchronisation: N phase oscillators with natural frequencies ω_i,
 * each pulled towards the phases of all the others,
 *
 *   dθ_i/dt = ω_i + (K/N) Σ_j sin(θ_j − θ_i) = ω_i + K r sin(ψ − θ_i),
 *
 * where r e^{iψ} = (1/N) Σ_j e^{iθ_j} is the order parameter: r ≈ 0 when the phases are spread
 * out, r = 1 when they all move together. For N → ∞ and a frequency distribution g(ω) that is
 * symmetric and peaked at 0, synchrony appears at K_c = 2/(π g(0)). For the Lorentzian
 * g(ω) = (γ/π)/(γ² + ω²) the steady state is known exactly: r = √(1 − 2γ/K) above K_c = 2γ.
 */

export type Distribution = 'lorentzian' | 'gaussian' | 'uniform'

/** Inverse error function (Giles 2010 single-precision approximation, refined by Newton). */
function erfinv(y: number): number {
  let w = -Math.log((1 - y) * (1 + y))
  let x: number
  if (w < 5) {
    w -= 2.5
    let p = 2.81022636e-8
    for (const c of [3.43273939e-7, -3.5233877e-6, -4.39150654e-6, 0.00021858087, -0.00125372503, -0.00417768164, 0.246640727, 1.50140941]) p = c + p * w
    x = p * y
  } else {
    w = Math.sqrt(w) - 3
    let p = -0.000200214257
    for (const c of [0.000100950558, 0.00134934322, -0.00367342844, 0.00573950773, -0.0076224613, 0.00943887047, 1.00167406, 2.83297682]) p = c + p * w
    x = p * y
  }
  // Two Newton steps on erf(x) = y.
  for (let k = 0; k < 2; k++) x -= (erf(x) - y) / ((2 / Math.sqrt(Math.PI)) * Math.exp(-x * x))
  return x
}

/** Error function (Abramowitz–Stegun 7.1.26 is too coarse here, so use a series / continued fraction). */
export function erf(x: number): number {
  const s = Math.sign(x)
  const a = Math.abs(x)
  if (a < 3) {
    // Maclaurin series, converges quickly for |x| < 3.
    let term = a
    let sum = a
    for (let n = 1; n < 100; n++) {
      term *= (-a * a) / n
      const add = term / (2 * n + 1)
      sum += add
      if (Math.abs(add) < 1e-17 * Math.abs(sum)) break
    }
    return (s * 2 * sum) / Math.sqrt(Math.PI)
  }
  // Continued fraction for erfc at large |x|.
  let f = 0
  for (let n = 60; n >= 1; n--) f = n / 2 / (a + f)
  return s * (1 - Math.exp(-a * a) / Math.sqrt(Math.PI) / (a + f))
}

/**
 * N natural frequencies placed at the quantiles of the distribution with width `w` (γ for the
 * Lorentzian, σ for the Gaussian, half-width for the uniform). Quantiles instead of random draws
 * remove sampling noise, so a finite N behaves like the infinite-N theory.
 */
export function frequencies(n: number, dist: Distribution, w: number): Float64Array {
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n
    if (dist === 'lorentzian') out[i] = w * Math.tan(Math.PI * (u - 0.5))
    else if (dist === 'gaussian') out[i] = w * Math.SQRT2 * erfinv(2 * u - 1)
    else out[i] = w * (2 * u - 1)
  }
  return out
}

/** Density g(0) at the centre of each distribution. */
export function densityAtZero(dist: Distribution, w: number): number {
  if (dist === 'lorentzian') return 1 / (Math.PI * w)
  if (dist === 'gaussian') return 1 / (w * Math.sqrt(2 * Math.PI))
  return 1 / (2 * w)
}

/** Critical coupling K_c = 2/(π g(0)). */
export function criticalCoupling(dist: Distribution, w: number): number {
  return 2 / (Math.PI * densityAtZero(dist, w))
}

/**
 * Steady-state order parameter of the infinite system. Exact for the Lorentzian; otherwise from the
 * self-consistency condition r = K r ∫ cos²θ g(K r sin θ) dθ over the locked oscillators,
 * solved by bisection.
 */
export function steadyR(dist: Distribution, w: number, K: number): number {
  if (dist === 'lorentzian') return K <= 2 * w ? 0 : Math.sqrt(1 - (2 * w) / K)
  // r solves r = K r ∫_{−π/2}^{π/2} cos²θ g(K r sin θ) dθ; rhs(r) is that integral times K.
  let rhs: (r: number) => number
  if (dist === 'uniform') {
    // g = 1/2w on |ω| ≤ w: the integral runs over |sin θ| ≤ w/(K r), in closed form.
    rhs = (r) => {
      const t = Math.asin(Math.min(1, w / (K * r)))
      return (K / (2 * w)) * (t + Math.sin(t) * Math.cos(t))
    }
  } else {
    // The integrand is smooth and vanishes at both ends, so a modest midpoint rule is plenty.
    const c2 = new Float64Array(STEADY_M)
    const sn = new Float64Array(STEADY_M)
    for (let i = 0; i < STEADY_M; i++) {
      const th = -Math.PI / 2 + ((i + 0.5) * Math.PI) / STEADY_M
      c2[i] = Math.cos(th) ** 2
      sn[i] = Math.sin(th)
    }
    const norm = 1 / (w * Math.sqrt(2 * Math.PI))
    rhs = (r) => {
      const a = (K * r) / w
      let s = 0
      for (let i = 0; i < STEADY_M; i++) s += c2[i]! * Math.exp(-0.5 * (a * sn[i]!) ** 2)
      return (K * norm * s * Math.PI) / STEADY_M
    }
  }
  if (rhs(1e-9) <= 1) return 0
  // rhs(r) decreases from > 1 towards 0; find where it crosses 1.
  let lo = 1e-9
  let hi = 1
  if (rhs(hi) >= 1) return 1
  for (let k = 0; k < 50; k++) {
    const mid = (lo + hi) / 2
    if (rhs(mid) > 1) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
const STEADY_M = 256

/** The order parameter r e^{iψ}, returned as [r, ψ]. */
export function order(theta: Float64Array): [number, number] {
  let c = 0
  let s = 0
  for (let i = 0; i < theta.length; i++) {
    c += Math.cos(theta[i]!)
    s += Math.sin(theta[i]!)
  }
  c /= theta.length
  s /= theta.length
  return [Math.hypot(c, s), Math.atan2(s, c)]
}

function rates(theta: Float64Array, omega: Float64Array, K: number, out: Float64Array): void {
  const [r, psi] = order(theta)
  const kr = K * r
  for (let i = 0; i < theta.length; i++) out[i] = omega[i]! + kr * Math.sin(psi - theta[i]!)
}

/** One RK4 step of the mean-field equations. `work` needs 5 arrays of length N. */
export function step(theta: Float64Array, omega: Float64Array, K: number, dt: number, work: Float64Array[]): void {
  const n = theta.length
  const [k1, k2, k3, k4, tmp] = work as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array]
  rates(theta, omega, K, k1)
  for (let i = 0; i < n; i++) tmp[i] = theta[i]! + 0.5 * dt * k1[i]!
  rates(tmp, omega, K, k2)
  for (let i = 0; i < n; i++) tmp[i] = theta[i]! + 0.5 * dt * k2[i]!
  rates(tmp, omega, K, k3)
  for (let i = 0; i < n; i++) tmp[i] = theta[i]! + dt * k3[i]!
  rates(tmp, omega, K, k4)
  for (let i = 0; i < n; i++) theta[i] = theta[i]! + (dt / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!)
}

export function workspace(n: number): Float64Array[] {
  return Array.from({ length: 5 }, () => new Float64Array(n))
}

/** Phases spread uniformly but in shuffled order, so that the start is incoherent. */
export function incoherent(n: number, rand: () => number): Float64Array {
  const th = new Float64Array(n)
  for (let i = 0; i < n; i++) th[i] = 2 * Math.PI * rand()
  return th
}
