/**
 * The Mandelbrot set and Julia sets of z → z² + c.
 *
 * c is in the Mandelbrot set M when the orbit of 0 stays bounded; once |z| > 2 it
 * is sure to escape. The Julia set J_c is the boundary of the starting points z₀
 * whose orbits stay bounded, for fixed c; it is connected exactly when c ∈ M.
 */

/** Inside the main cardioid or the period-2 disc: known members, skipped for speed. */
export function inCardioidOrBulb(x: number, y: number): boolean {
  const q = (x - 0.25) ** 2 + y * y
  if (q * (q + (x - 0.25)) <= 0.25 * y * y) return true
  return (x + 1) ** 2 + y * y <= 1 / 16
}

/**
 * Iterations before |z| passes the bailout, smoothed to a real number so colours
 * blend (n + 1 − log₂ log|z|), or −1 if it never escapes within maxIter.
 */
export function escape(zx: number, zy: number, cx: number, cy: number, maxIter: number, bailout = 256): number {
  let x = zx
  let y = zy
  let x2 = x * x
  let y2 = y * y
  const b2 = bailout * bailout
  for (let n = 0; n < maxIter; n++) {
    y = 2 * x * y + cy
    x = x2 - y2 + cx
    x2 = x * x
    y2 = y * y
    // Clamped above zero: points that escape in the first step or two would otherwise read as negative (inside).
    if (x2 + y2 > b2) return Math.max(1e-3, n + 1 - Math.log2(0.5 * Math.log(x2 + y2)))
  }
  return -1
}

export function mandelbrot(cx: number, cy: number, maxIter: number): number {
  if (inCardioidOrBulb(cx, cy)) return -1
  return escape(0, 0, cx, cy, maxIter)
}

export const julia = (zx: number, zy: number, cx: number, cy: number, maxIter: number) => escape(zx, zy, cx, cy, maxIter)

/** The first n points of the orbit of z₀. */
export function orbit(cx: number, cy: number, n: number, zx = 0, zy = 0): { x: number; y: number }[] {
  const out = [{ x: zx, y: zy }]
  let x = zx
  let y = zy
  for (let k = 0; k < n && x * x + y * y < 1e6; k++) {
    const nx = x * x - y * y + cx
    y = 2 * x * y + cy
    x = nx
    out.push({ x, y })
  }
  return out
}

/**
 * Period of the attracting cycle the orbit of 0 settles into, or 0 if it escapes
 * or hasn't settled after `settle` iterations.
 */
export function period(cx: number, cy: number, settle = 20000, maxPeriod = 64, tol = 1e-9): number {
  let x = 0
  let y = 0
  for (let k = 0; k < settle; k++) {
    const nx = x * x - y * y + cx
    y = 2 * x * y + cy
    x = nx
    if (x * x + y * y > 4) return 0
  }
  const x0 = x
  const y0 = y
  for (let p = 1; p <= maxPeriod; p++) {
    const nx = x * x - y * y + cx
    y = 2 * x * y + cy
    x = nx
    if ((x - x0) ** 2 + (y - y0) ** 2 < tol * tol) return p
  }
  return 0
}

/** The logistic map x → r x (1 − x) is z² + c in disguise, with c = r/2 − r²/4. */
export const logisticToC = (r: number) => r / 2 - (r * r) / 4

/** Estimate the area of M by sampling a grid over [−2, 0.5] × [−1.25, 1.25]. */
export function areaEstimate(n: number, maxIter: number): number {
  let inside = 0
  const w = 2.5
  const h = 2.5
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = -2 + ((i + 0.5) / n) * w
      const y = -1.25 + ((j + 0.5) / n) * h
      if (mandelbrot(x, y, maxIter) < 0) inside++
    }
  return (inside / (n * n)) * w * h
}
