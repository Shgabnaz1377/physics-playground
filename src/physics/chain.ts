/**
 * A chain of N equal masses joined by springs, with both ends fixed: the
 * Fermi–Pasta–Ulam–Tsingou (FPUT) lattice.
 *
 * Units: mass m = 1, spring constant K = 1. A bond stretched by d stores
 *   V(d) = d²/2 + α d³/3 + β d⁴/4,
 * so α = β = 0 is the harmonic chain whose normal modes never exchange energy,
 * and α > 0 is the "α-FPUT" model of the 1955 Los Alamos experiment.
 *
 * Masses j = 1..N sit between walls j = 0 and j = N+1 (always at rest).
 */

export interface ChainParams {
  alpha: number
  beta: number
  /** Linear damping rate γ (force −γv). */
  damping: number
}

export class Chain {
  readonly x: Float64Array
  readonly v: Float64Array
  private readonly a: Float64Array
  time = 0

  constructor(
    readonly n: number,
    public params: ChainParams = { alpha: 0, beta: 0, damping: 0 },
  ) {
    if (!(n >= 1 && Number.isInteger(n))) throw new RangeError('n must be a positive integer')
    this.x = new Float64Array(n)
    this.v = new Float64Array(n)
    this.a = new Float64Array(n)
    this.computeForces()
  }

  /** Force of a bond stretched by d, pulling its ends together. */
  private bondForce(d: number): number {
    const { alpha, beta } = this.params
    return d + alpha * d * d + beta * d * d * d
  }

  computeForces(): void {
    const { x, a, n } = this
    let left = this.bondForce(x[0]!) // bond between the left wall and mass 1
    for (let j = 0; j < n; j++) {
      const right = this.bondForce((j + 1 < n ? x[j + 1]! : 0) - x[j]!)
      a[j] = right - left
      left = right
    }
  }

  /**
   * One velocity-Verlet step (symplectic for γ = 0). Damping is applied as an
   * exact exponential decay of the velocity split around the conservative kick.
   */
  step(dt: number): void {
    const { x, v, a, n } = this
    const decay = Math.exp(-0.5 * this.params.damping * dt)
    for (let j = 0; j < n; j++) {
      v[j] = v[j]! * decay + 0.5 * dt * a[j]!
      x[j] = x[j]! + dt * v[j]!
    }
    this.computeForces()
    for (let j = 0; j < n; j++) v[j] = (v[j]! + 0.5 * dt * a[j]!) * decay
    this.time += dt
  }

  kinetic(): number {
    let k = 0
    for (let j = 0; j < this.n; j++) k += 0.5 * this.v[j]! ** 2
    return k
  }

  potential(): number {
    const { alpha, beta } = this.params
    let u = 0
    let prev = 0
    for (let j = 0; j <= this.n; j++) {
      const cur = j < this.n ? this.x[j]! : 0
      const d = cur - prev
      u += 0.5 * d * d + (alpha / 3) * d ** 3 + (beta / 4) * d ** 4
      prev = cur
    }
    return u
  }

  energy(): number {
    return this.kinetic() + this.potential()
  }

  clear(): void {
    this.x.fill(0)
    this.v.fill(0)
    this.time = 0
    this.computeForces()
  }
}

/** Angular frequency of normal mode k (1..N) of the harmonic chain: 2 sin(kπ / 2(N+1)). */
export function modeFrequency(n: number, k: number): number {
  return 2 * Math.sin((k * Math.PI) / (2 * (n + 1)))
}

/** Orthonormal mode shapes: S[k][j] = √(2/(N+1)) sin(jkπ/(N+1)), j, k = 1..N (stored 0-based). */
export function modeMatrix(n: number): Float64Array[] {
  const c = Math.sqrt(2 / (n + 1))
  return Array.from({ length: n }, (_, k) => {
    const row = new Float64Array(n)
    for (let j = 0; j < n; j++) row[j] = c * Math.sin(((j + 1) * (k + 1) * Math.PI) / (n + 1))
    return row
  })
}

/**
 * Harmonic energy in each normal mode, E_k = (Q̇_k² + ω_k² Q_k²)/2, where Q_k is
 * the projection of the displacement onto mode k. For α = β = 0 these sum to the
 * total energy and are each conserved.
 */
export function modeEnergies(chain: Chain, shapes = modeMatrix(chain.n), out = new Float64Array(chain.n)): Float64Array {
  const { n, x, v } = chain
  for (let k = 0; k < n; k++) {
    const s = shapes[k]!
    let q = 0
    let qd = 0
    for (let j = 0; j < n; j++) {
      q += s[j]! * x[j]!
      qd += s[j]! * v[j]!
    }
    const w = modeFrequency(n, k + 1)
    out[k] = 0.5 * (qd * qd + w * w * q * q)
  }
  return out
}

/** Displace the chain into mode k with mode amplitude Q (at rest). */
export function setMode(chain: Chain, k: number, amplitude: number): void {
  chain.clear()
  const s = modeMatrix(chain.n)[k - 1]!
  for (let j = 0; j < chain.n; j++) chain.x[j] = amplitude * s[j]!
  chain.computeForces()
}

/** Pull mass j (1-based) aside by `amplitude` with straight springs on either side, then let go. */
export function setPluck(chain: Chain, j: number, amplitude: number): void {
  chain.clear()
  const n = chain.n
  for (let i = 1; i <= n; i++) {
    chain.x[i - 1] = i <= j ? (amplitude * i) / j : (amplitude * (n + 1 - i)) / (n + 1 - j)
  }
  chain.computeForces()
}

/**
 * A right-moving wave packet: carrier wavenumber q (radians per mass), Gaussian
 * envelope of width `width` masses centred at `centre`. Velocities follow the
 * harmonic dispersion relation so the packet travels in one direction.
 */
export function setPacket(chain: Chain, q: number, width: number, centre: number, amplitude: number): void {
  chain.clear()
  const w = 2 * Math.sin(q / 2)
  for (let j = 1; j <= chain.n; j++) {
    const env = amplitude * Math.exp(-(((j - centre) / width) ** 2) / 2)
    chain.x[j - 1] = env * Math.cos(q * j)
    chain.v[j - 1] = env * w * Math.sin(q * j)
  }
  chain.computeForces()
}

/** Group velocity of the harmonic chain, dω/dq = cos(q/2), in masses per unit time. */
export function groupVelocity(q: number): number {
  return Math.cos(q / 2)
}

/** Centre of energy (1-based mass index), weighting each mass by its kinetic plus half its two bond energies. */
export function energyCentre(chain: Chain): number {
  const { n, x, v } = chain
  let sum = 0
  let weighted = 0
  for (let j = 0; j < n; j++) {
    const l = x[j]! - (j ? x[j - 1]! : 0)
    const r = (j + 1 < n ? x[j + 1]! : 0) - x[j]!
    const e = 0.5 * v[j]! ** 2 + 0.25 * (l * l + r * r)
    sum += e
    weighted += e * (j + 1)
  }
  return sum > 0 ? weighted / sum : (n + 1) / 2
}
