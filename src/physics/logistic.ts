/**
 * The logistic map x → r x (1 − x): the simplest system that goes from a fixed point through
 * period doubling to chaos as r grows. Everything here is exact arithmetic on one number, so the
 * classic results (the doubling points, the Feigenbaum constant, the Lyapunov exponent ln 2 at
 * r = 4) can be checked directly.
 */

export function logistic(r: number, x: number): number {
  return r * x * (1 - x)
}

/** Iterate n times from x and return the n + 1 values x₀ … xₙ. */
export function orbit(r: number, x0: number, n: number): Float64Array {
  const out = new Float64Array(n + 1)
  let x = x0
  out[0] = x
  for (let i = 1; i <= n; i++) {
    x = logistic(r, x)
    out[i] = x
  }
  return out
}

/** Values visited after `transient` iterations have been thrown away. */
export function attractor(r: number, transient: number, keep: number, x0 = 0.3): Float64Array {
  let x = x0
  for (let i = 0; i < transient; i++) x = logistic(r, x)
  const out = new Float64Array(keep)
  for (let i = 0; i < keep; i++) {
    x = logistic(r, x)
    out[i] = x
  }
  return out
}

/**
 * Lyapunov exponent λ = ⟨ln |f′(x)|⟩ = ⟨ln |r (1 − 2x)|⟩ along the orbit. Negative means nearby
 * starts converge (a stable cycle); positive means they separate exponentially (chaos).
 */
export function lyapunov(r: number, n = 4000, transient = 1000, x0 = 0.3): number {
  let x = x0
  for (let i = 0; i < transient; i++) x = logistic(r, x)
  let sum = 0
  for (let i = 0; i < n; i++) {
    // Guard the superstable point x = ½, where f′ = 0 and the log would be −∞.
    sum += Math.log(Math.max(Math.abs(r * (1 - 2 * x)), 1e-300))
    x = logistic(r, x)
  }
  return sum / n
}

/**
 * Smallest period p ≤ maxPeriod with |x_{n+p} − x_n| < tol after the transient, or 0 if none
 * (chaos, or a cycle longer than maxPeriod, or not yet converged).
 */
export function period(r: number, maxPeriod = 64, transient = 4000, tol = 1e-6, x0 = 0.3): number {
  let x = x0
  for (let i = 0; i < transient; i++) x = logistic(r, x)
  const start = x
  for (let p = 1; p <= maxPeriod; p++) {
    x = logistic(r, x)
    if (Math.abs(x - start) < tol) return p
  }
  return 0
}

/**
 * The superstable parameter Rₙ: the r at which x = ½ lies on a cycle of period 2ⁿ, found by Newton's
 * method on g(r) = f_r^(2ⁿ)(½) − ½ (with dg/dr carried along the iteration). R₀ = 2, R₁ = 1 + √5.
 * The gaps between them shrink by the Feigenbaum constant δ = 4.6692… each time.
 */
export function superstable(n: number, guess: number): number {
  const p = 2 ** n
  let r = guess
  for (let it = 0; it < 60; it++) {
    let x = 0.5
    let dx = 0
    for (let i = 0; i < p; i++) {
      // d/dr [r x (1 − x)] = x (1 − x) + r (1 − 2x) dx/dr
      dx = x * (1 - x) + r * (1 - 2 * x) * dx
      x = r * x * (1 - x)
    }
    const step = (x - 0.5) / dx
    r -= step
    if (Math.abs(step) < 1e-14) break
  }
  return r
}

/** The first `count` superstable parameters R₀ … R_{count−1}, each guessed from the Feigenbaum scaling. */
export function superstableSequence(count: number): number[] {
  const out = [2, 1 + Math.sqrt(5)]
  while (out.length < count) {
    const k = out.length
    const gap = (out[k - 1]! - out[k - 2]!) / (k > 2 ? (out[k - 2]! - out[k - 3]!) / (out[k - 1]! - out[k - 2]!) : 4.7)
    out.push(superstable(k, out[k - 1]! + gap))
  }
  return out.slice(0, count)
}

/** Ratios (R_{k} − R_{k−1}) / (R_{k+1} − R_k): they converge to δ. */
export function feigenbaumRatios(R: number[]): number[] {
  const out: number[] = []
  for (let k = 1; k + 1 < R.length; k++) out.push((R[k]! - R[k - 1]!) / (R[k + 1]! - R[k]!))
  return out
}

export const FEIGENBAUM_DELTA = 4.669201609102990
/** Accumulation point of the period-doubling cascade, where chaos begins. */
export const R_INFINITY = 3.569945671870944

/**
 * Bifurcation-diagram density: for each of `cols` values of r across [rMin, rMax], iterate past a
 * transient and count visits into `rows` bins of x ∈ [xMin, xMax]. Returns counts row-major
 * (row 0 = top = xMax) and the largest count, for shading.
 */
export function bifurcationDensity(
  rMin: number,
  rMax: number,
  xMin: number,
  xMax: number,
  cols: number,
  rows: number,
  transient = 400,
  keep = 300,
): { counts: Uint16Array; max: number } {
  const counts = new Uint16Array(cols * rows)
  let max = 0
  const sy = rows / (xMax - xMin)
  for (let c = 0; c < cols; c++) {
    const r = rMin + ((rMax - rMin) * (c + 0.5)) / cols
    // Not ½: at r = 4 the orbit of ½ lands on the fixed point 0 and stays there.
    let x = 0.3
    for (let i = 0; i < transient; i++) x = r * x * (1 - x)
    for (let i = 0; i < keep; i++) {
      x = r * x * (1 - x)
      const row = Math.floor((xMax - x) * sy)
      if (row >= 0 && row < rows) {
        const k = row * cols + c
        const v = counts[k]! + 1
        counts[k] = v
        if (v > max) max = v
      }
    }
  }
  return { counts, max }
}
