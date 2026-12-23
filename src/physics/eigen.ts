/**
 * Exact time evolution in two textbook potentials by expanding the state in
 * energy eigenstates: ψ(x, t) = Σ c_n φ_n(x) e^{−iE_n t}. Units ħ = m = 1.
 *
 *  - harmonic: V = x²/2 (ω = 1), E_n = n + ½, φ_n Hermite functions.
 *  - box:      infinite well on [0, π], E_n = n²/2 (n ≥ 1), φ_n = √(2/π) sin(nx).
 *              Every phase returns to 1 after T_rev = 4π: a quantum revival.
 */

export type Well = 'harmonic' | 'box'

export const BOX_L = Math.PI
export const REVIVAL_TIME = 4 * Math.PI

/** Lowest quantum number for each well (the box has no n = 0 state). */
export const firstLevel = (well: Well) => (well === 'box' ? 1 : 0)

export function energy(well: Well, n: number): number {
  return well === 'harmonic' ? n + 0.5 : (n * n) / 2
}

/** x range used for grids: ±8 covers harmonic states up to n ≈ 20 to 1e-7. */
export function domain(well: Well): [number, number] {
  return well === 'harmonic' ? [-8, 8] : [0, BOX_L]
}

/**
 * Eigenfunctions φ_n(x_j) for n = first..first+count−1 on a grid. Hermite
 * functions use the stable three-term recurrence
 * φ_{n+1} = √(2/(n+1)) x φ_n − √(n/(n+1)) φ_{n−1}.
 */
export function eigenfunctions(well: Well, xs: Float64Array, count: number): Float64Array[] {
  const out: Float64Array[] = []
  if (well === 'box') {
    const c = Math.sqrt(2 / BOX_L)
    for (let k = 0; k < count; k++) {
      const n = k + 1
      out.push(xs.map((x) => (x <= 0 || x >= BOX_L ? 0 : c * Math.sin(n * x))))
    }
    return out
  }
  const prev = xs.map((x) => Math.PI ** -0.25 * Math.exp(-(x * x) / 2))
  out.push(prev)
  if (count > 1) out.push(xs.map((x, j) => Math.SQRT2 * x * prev[j]!))
  for (let n = 1; n + 1 < count; n++) {
    const a = out[n]!
    const b = out[n - 1]!
    const f = Math.sqrt(2 / (n + 1))
    const g = Math.sqrt(n / (n + 1))
    out.push(xs.map((x, j) => f * x * a[j]! - g * b[j]!))
  }
  return out
}

export function grid(well: Well, points: number): Float64Array {
  const [a, b] = domain(well)
  return Float64Array.from({ length: points }, (_, j) => a + ((b - a) * j) / (points - 1))
}

/** A state stored as complex coefficients over a fixed set of eigenstates. */
export class Expansion {
  readonly re: Float64Array
  readonly im: Float64Array

  constructor(
    readonly well: Well,
    readonly count: number,
  ) {
    this.re = new Float64Array(count)
    this.im = new Float64Array(count)
  }

  level(k: number): number {
    return firstLevel(this.well) + k
  }

  norm(): number {
    let s = 0
    for (let k = 0; k < this.count; k++) s += this.re[k]! ** 2 + this.im[k]! ** 2
    return s
  }

  normalize(): void {
    const s = Math.sqrt(this.norm())
    if (s === 0) return
    for (let k = 0; k < this.count; k++) {
      this.re[k] = this.re[k]! / s
      this.im[k] = this.im[k]! / s
    }
  }

  meanEnergy(): number {
    let s = 0
    for (let k = 0; k < this.count; k++) s += (this.re[k]! ** 2 + this.im[k]! ** 2) * energy(this.well, this.level(k))
    return s / this.norm()
  }

  /** Coefficients at time t: c_n e^{−iE_n t}. */
  at(t: number, out = new Expansion(this.well, this.count)): Expansion {
    for (let k = 0; k < this.count; k++) {
      const ph = -energy(this.well, this.level(k)) * t
      const c = Math.cos(ph)
      const s = Math.sin(ph)
      out.re[k] = this.re[k]! * c - this.im[k]! * s
      out.im[k] = this.re[k]! * s + this.im[k]! * c
    }
    return out
  }

  /** Overlap ⟨this|other⟩. */
  overlap(o: Expansion): [number, number] {
    let r = 0
    let i = 0
    for (let k = 0; k < this.count; k++) {
      r += this.re[k]! * o.re[k]! + this.im[k]! * o.im[k]!
      i += this.re[k]! * o.im[k]! - this.im[k]! * o.re[k]!
    }
    return [r, i]
  }

  /** ψ(x_j) = Σ c_n φ_n(x_j), written into (outRe, outIm). */
  synthesize(phi: Float64Array[], outRe: Float64Array, outIm: Float64Array): void {
    outRe.fill(0)
    outIm.fill(0)
    for (let k = 0; k < this.count; k++) {
      const r = this.re[k]!
      const i = this.im[k]!
      if (r === 0 && i === 0) continue
      const f = phi[k]!
      for (let j = 0; j < f.length; j++) {
        outRe[j]! += r * f[j]!
        outIm[j]! += i * f[j]!
      }
    }
  }
}

/** Project a sampled wavefunction onto the eigenstates (trapezoid rule). */
export function project(well: Well, xs: Float64Array, phi: Float64Array[], re: Float64Array, im: Float64Array): Expansion {
  const e = new Expansion(well, phi.length)
  const dx = xs[1]! - xs[0]!
  for (let k = 0; k < phi.length; k++) {
    let r = 0
    let i = 0
    const f = phi[k]!
    for (let j = 0; j < xs.length; j++) {
      const w = j === 0 || j === xs.length - 1 ? 0.5 : 1
      r += w * f[j]! * re[j]!
      i += w * f[j]! * im[j]!
    }
    e.re[k] = r * dx
    e.im[k] = i * dx
  }
  return e
}

/** Gaussian wave packet centred at x0 with mean momentum k0 and position spread σ (|ψ|² has SD σ). */
export function gaussianPacket(xs: Float64Array, x0: number, k0: number, sigma: number): [Float64Array, Float64Array] {
  const re = new Float64Array(xs.length)
  const im = new Float64Array(xs.length)
  const a = (2 * Math.PI * sigma * sigma) ** -0.25
  xs.forEach((x, j) => {
    const env = a * Math.exp(-((x - x0) ** 2) / (4 * sigma * sigma))
    re[j] = env * Math.cos(k0 * x)
    im[j] = env * Math.sin(k0 * x)
  })
  return [re, im]
}

/** ⟨x⟩ and the spread Δx of a sampled wavefunction. */
export function moments(xs: Float64Array, re: Float64Array, im: Float64Array): { mean: number; spread: number; norm: number } {
  const dx = xs[1]! - xs[0]!
  let n = 0
  let m = 0
  let m2 = 0
  for (let j = 0; j < xs.length; j++) {
    const p = re[j]! ** 2 + im[j]! ** 2
    n += p
    m += p * xs[j]!
    m2 += p * xs[j]! ** 2
  }
  n *= dx
  m = (m * dx) / n
  m2 = (m2 * dx) / n
  return { mean: m, spread: Math.sqrt(Math.max(m2 - m * m, 0)), norm: n }
}
