/**
 * Many independent random walkers in the plane: the microscopic picture of
 * diffusion.
 *
 * Step kinds (one step per unit time):
 *  - lattice:  move one unit left, right, up or down with equal probability.
 *              Each axis has variance 1/2 per step, so ⟨r²⟩ = t and D = 1/4.
 *  - gaussian: independent N(0, 1) displacements on each axis, ⟨r²⟩ = 2t, D = 1/2.
 *  - levy:     a random direction and a Pareto-distributed length
 *              P(ℓ > s) = s^(−α) for s ≥ 1 with 1 < α < 2. The variance is
 *              infinite, so ⟨r²⟩ has no finite slope and the typical distance
 *              grows like t^(1/α) instead of t^(1/2): superdiffusion.
 *
 * A drift v adds v to x every step. Optional reflecting walls at |x|, |y| = L.
 */
import { gaussian } from '@/lib/random'

export type StepKind = 'lattice' | 'gaussian' | 'levy'

export interface WalkOptions {
  kind: StepKind
  /** Drift added to x each step. */
  drift: number
  /** Tail exponent for Lévy flights, 1 < α < 2. */
  alpha: number
  /** Half-width of a reflecting box, or Infinity for none. */
  wall: number
}

/** Diffusion coefficient D in ⟨r²⟩ = 4Dt (2D) for each step kind, without drift or walls. */
export function diffusionCoefficient(kind: StepKind): number {
  if (kind === 'lattice') return 0.25
  if (kind === 'gaussian') return 0.5
  return Infinity
}

/** Reflect x into [−L, L]. */
function reflect(x: number, L: number): number {
  if (!Number.isFinite(L)) return x
  const period = 4 * L
  let u = (((x + L) % period) + period) % period
  if (u > 2 * L) u = period - u
  return u - L
}

export class Walkers {
  readonly x: Float64Array
  readonly y: Float64Array
  t = 0

  constructor(readonly n: number) {
    this.x = new Float64Array(n)
    this.y = new Float64Array(n)
  }

  reset(): void {
    this.x.fill(0)
    this.y.fill(0)
    this.t = 0
  }

  step(rnd: () => number, o: WalkOptions): void {
    const { x, y, n } = this
    for (let i = 0; i < n; i++) {
      let dx: number
      let dy: number
      if (o.kind === 'lattice') {
        const r = (rnd() * 4) | 0
        dx = r === 0 ? 1 : r === 1 ? -1 : 0
        dy = r === 2 ? 1 : r === 3 ? -1 : 0
      } else if (o.kind === 'gaussian') {
        dx = gaussian(rnd)
        dy = gaussian(rnd)
      } else {
        const len = (1 - rnd()) ** (-1 / o.alpha)
        const th = 2 * Math.PI * rnd()
        dx = len * Math.cos(th)
        dy = len * Math.sin(th)
      }
      x[i] = reflect(x[i]! + dx + o.drift, o.wall)
      y[i] = reflect(y[i]! + dy, o.wall)
    }
    this.t++
  }

  meanX(): number {
    let s = 0
    for (let i = 0; i < this.n; i++) s += this.x[i]!
    return s / this.n
  }

  /** Mean squared distance from the start, ⟨x² + y²⟩. */
  msd(): number {
    let s = 0
    for (let i = 0; i < this.n; i++) s += this.x[i]! ** 2 + this.y[i]! ** 2
    return s / this.n
  }

  /** Variance of x about its mean (removes the drift). */
  varianceX(): number {
    const m = this.meanX()
    let s = 0
    for (let i = 0; i < this.n; i++) s += (this.x[i]! - m) ** 2
    return s / this.n
  }

  /** Median distance from the start: finite even for Lévy flights. */
  medianDistance(): number {
    const d = new Float64Array(this.n)
    for (let i = 0; i < this.n; i++) d[i] = Math.hypot(this.x[i]!, this.y[i]!)
    d.sort()
    return d[this.n >> 1]!
  }
}

/** Fraction of values in each of `bins` equal bins over [lo, hi); values outside are ignored. */
export function histogram(values: Float64Array, bins: number, lo: number, hi: number, out = new Float64Array(bins)): Float64Array {
  out.fill(0)
  const w = (hi - lo) / bins
  for (const v of values) {
    const k = Math.floor((v - lo) / w)
    if (k >= 0 && k < bins) out[k]! += 1
  }
  for (let k = 0; k < bins; k++) out[k] = out[k]! / values.length
  return out
}

/** Probability that a N(mean, variance) variable lands in [a, b). */
export function normalMass(a: number, b: number, mean: number, variance: number): number {
  const s = Math.sqrt(2 * variance)
  return 0.5 * (erf((b - mean) / s) - erf((a - mean) / s))
}

/** Error function, Abramowitz–Stegun 7.1.26 (|error| < 1.5e-7). */
export function erf(x: number): number {
  const sign = Math.sign(x)
  const a = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * a)
  const p = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
  return sign * (1 - p * Math.exp(-a * a))
}
