/**
 * Chladni figures on a square plate, in the classic approximation used since
 * Rayleigh and Ritz: the free plate's low modes look like sums of membrane-like
 * standing waves,
 *   A(x, y) = cos(nπx) cos(mπy) ± cos(mπx) cos(nπy),   0 ≤ x, y ≤ 1.
 * Sand shaken on the plate is thrown about where it vibrates and comes to rest
 * on the nodal lines, where A = 0.
 */

export function amplitude(n: number, m: number, sign: 1 | -1, x: number, y: number): number {
  const p = Math.PI
  return Math.cos(n * p * x) * Math.cos(m * p * y) + sign * Math.cos(m * p * x) * Math.cos(n * p * y)
}

/** Relative frequency of the (n, m) pattern: for this approximation f ∝ n² + m², so (n, m) and (m, n) are degenerate. */
export const relativeFrequency = (n: number, m: number) => n * n + m * m

/** Mean of a·b over the unit square, by the midpoint rule on a k × k grid. */
export function overlap(a: (x: number, y: number) => number, b: (x: number, y: number) => number, k = 200): number {
  let s = 0
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const x = (i + 0.5) / k
      const y = (j + 0.5) / k
      s += a(x, y) * b(x, y)
    }
  }
  return s / (k * k)
}

/**
 * Shake the sand once: each grain hops a random distance proportional to the local |A|,
 * staying on the plate. `rnd` returns uniform numbers in [0, 1).
 */
export function shake(xs: Float32Array, ys: Float32Array, n: number, m: number, sign: 1 | -1, strength: number, rnd: () => number): void {
  for (let i = 0; i < xs.length; i++) {
    const a = Math.abs(amplitude(n, m, sign, xs[i]!, ys[i]!)) / 2
    const r = strength * a
    xs[i] = Math.min(1, Math.max(0, xs[i]! + (rnd() - 0.5) * 2 * r))
    ys[i] = Math.min(1, Math.max(0, ys[i]! + (rnd() - 0.5) * 2 * r))
  }
}

/** Fraction of grains lying where |A| is below `tol` (on or close to a nodal line). */
export function onNodes(xs: Float32Array, ys: Float32Array, n: number, m: number, sign: 1 | -1, tol = 0.15): number {
  let c = 0
  for (let i = 0; i < xs.length; i++) if (Math.abs(amplitude(n, m, sign, xs[i]!, ys[i]!)) < tol) c++
  return c / xs.length
}
