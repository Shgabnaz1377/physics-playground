/**
 * Newtonian gravity for a handful of point masses in the plane, with G = 1.
 *
 * State is stored flat: x, y, vx, vy per body. Four integrators are offered so their long-term
 * behaviour can be compared on the same problem:
 *
 *  - explicit Euler (1st order, not symplectic: energy drifts steadily),
 *  - classical RK4 (4th order, not symplectic: tiny but secular energy drift),
 *  - velocity Verlet / leapfrog (2nd order, symplectic and time-reversible),
 *  - Yoshida's 4th-order composition of leapfrog (symplectic, 4th order).
 *
 * Symplectic methods conserve a "shadow" Hamiltonian exactly, so their energy error oscillates
 * but does not grow, and for pairwise central forces they conserve linear and angular momentum to
 * rounding error.
 */

export type Integrator = 'euler' | 'rk4' | 'verlet' | 'yoshida'

export class NBody {
  readonly n: number
  /** [x0, y0, vx0, vy0, x1, ...] */
  readonly s: Float64Array
  time = 0
  private readonly acc: Float64Array
  private readonly k: Float64Array[]
  private readonly tmp: Float64Array

  constructor(
    readonly m: Float64Array,
    state: ArrayLike<number>,
    /** Plummer softening length; 0 for exact Newtonian gravity. */
    public softening = 0,
  ) {
    this.n = m.length
    if (state.length !== 4 * this.n) throw new Error('state must have 4 numbers per body')
    this.s = Float64Array.from(state)
    this.acc = new Float64Array(2 * this.n)
    this.k = [0, 1, 2, 3].map(() => new Float64Array(4 * this.n))
    this.tmp = new Float64Array(4 * this.n)
  }

  /** Accelerations for the positions stored in state `s` (stride 4), written to `out` (stride 2). */
  accelerations(s: Float64Array, out: Float64Array): void {
    const { n, m } = this
    const e2 = this.softening * this.softening
    out.fill(0)
    for (let i = 0; i < n; i++) {
      const xi = s[4 * i]!
      const yi = s[4 * i + 1]!
      for (let j = i + 1; j < n; j++) {
        const dx = s[4 * j]! - xi
        const dy = s[4 * j + 1]! - yi
        const r2 = dx * dx + dy * dy + e2
        const inv = 1 / (r2 * Math.sqrt(r2))
        out[2 * i] += m[j]! * dx * inv
        out[2 * i + 1] += m[j]! * dy * inv
        out[2 * j] -= m[i]! * dx * inv
        out[2 * j + 1] -= m[i]! * dy * inv
      }
    }
  }

  private derivative(s: Float64Array, out: Float64Array): void {
    this.accelerations(s, this.acc)
    for (let i = 0; i < this.n; i++) {
      out[4 * i] = s[4 * i + 2]!
      out[4 * i + 1] = s[4 * i + 3]!
      out[4 * i + 2] = this.acc[2 * i]!
      out[4 * i + 3] = this.acc[2 * i + 1]!
    }
  }

  private kick(h: number): void {
    this.accelerations(this.s, this.acc)
    for (let i = 0; i < this.n; i++) {
      this.s[4 * i + 2] += h * this.acc[2 * i]!
      this.s[4 * i + 3] += h * this.acc[2 * i + 1]!
    }
  }

  private drift(h: number): void {
    for (let i = 0; i < this.n; i++) {
      this.s[4 * i] += h * this.s[4 * i + 2]!
      this.s[4 * i + 1] += h * this.s[4 * i + 3]!
    }
  }

  /** Kick–drift–kick leapfrog. */
  private leapfrog(h: number): void {
    this.kick(h / 2)
    this.drift(h)
    this.kick(h / 2)
  }

  step(h: number, method: Integrator): void {
    const s = this.s
    switch (method) {
      case 'euler': {
        const d = this.k[0]!
        this.derivative(s, d)
        for (let i = 0; i < s.length; i++) s[i] += h * d[i]!
        break
      }
      case 'rk4': {
        const [k1, k2, k3, k4] = this.k as [Float64Array, Float64Array, Float64Array, Float64Array]
        const t = this.tmp
        this.derivative(s, k1)
        for (let i = 0; i < s.length; i++) t[i] = s[i]! + 0.5 * h * k1[i]!
        this.derivative(t, k2)
        for (let i = 0; i < s.length; i++) t[i] = s[i]! + 0.5 * h * k2[i]!
        this.derivative(t, k3)
        for (let i = 0; i < s.length; i++) t[i] = s[i]! + h * k3[i]!
        this.derivative(t, k4)
        for (let i = 0; i < s.length; i++) s[i] += (h / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!)
        break
      }
      case 'verlet':
        this.leapfrog(h)
        break
      case 'yoshida':
        this.leapfrog(YOSHIDA_W1 * h)
        this.leapfrog(YOSHIDA_W0 * h)
        this.leapfrog(YOSHIDA_W1 * h)
        break
    }
    this.time += h
  }

  energy(): number {
    const { n, m, s } = this
    const e2 = this.softening * this.softening
    let ke = 0
    let pe = 0
    for (let i = 0; i < n; i++) {
      ke += 0.5 * m[i]! * (s[4 * i + 2]! ** 2 + s[4 * i + 3]! ** 2)
      for (let j = i + 1; j < n; j++) {
        const dx = s[4 * j]! - s[4 * i]!
        const dy = s[4 * j + 1]! - s[4 * i + 1]!
        pe -= (m[i]! * m[j]!) / Math.sqrt(dx * dx + dy * dy + e2)
      }
    }
    return ke + pe
  }

  angularMomentum(): number {
    let L = 0
    for (let i = 0; i < this.n; i++) {
      const o = 4 * i
      L += this.m[i]! * (this.s[o]! * this.s[o + 3]! - this.s[o + 1]! * this.s[o + 2]!)
    }
    return L
  }

  momentum(): [number, number] {
    let px = 0
    let py = 0
    for (let i = 0; i < this.n; i++) {
      px += this.m[i]! * this.s[4 * i + 2]!
      py += this.m[i]! * this.s[4 * i + 3]!
    }
    return [px, py]
  }
}

// Yoshida (1990) 4th-order symplectic composition: w1, w0, w1 with 2w1 + w0 = 1.
const CBRT2 = Math.cbrt(2)
export const YOSHIDA_W1 = 1 / (2 - CBRT2)
export const YOSHIDA_W0 = -CBRT2 / (2 - CBRT2)

/** Shift positions and velocities into the centre-of-mass frame. */
export function toCentreOfMass(m: ArrayLike<number>, s: Float64Array): void {
  let M = 0
  const c = [0, 0, 0, 0]
  for (let i = 0; i < m.length; i++) {
    M += m[i]!
    for (let k = 0; k < 4; k++) c[k]! += m[i]! * s[4 * i + k]!
  }
  for (let i = 0; i < m.length; i++) for (let k = 0; k < 4; k++) s[4 * i + k] -= c[k]! / M
}

// ---------------------------------------------------------------------------------------------
// Scenarios

export interface Scenario {
  m: Float64Array
  state: Float64Array
  /** Characteristic time (an orbital period), used to scale plots and the default speed. */
  period: number
  /** Half-width of the region to show. */
  extent: number
}

/**
 * A star of mass 1 and a planet of mass `mp` on an orbit with semi-major axis 1 and eccentricity
 * e, starting at periapsis. Kepler's third law gives the period T = 2π √(a³ / G(M + m)).
 */
export function kepler(e: number, mp = 1e-3): Scenario {
  const M = 1 + mp
  const rp = 1 - e
  const vp = Math.sqrt((M * (1 + e)) / (1 - e))
  const m = Float64Array.from([1, mp])
  const state = Float64Array.from([0, 0, 0, 0, rp, 0, 0, vp])
  toCentreOfMass(m, state)
  return { m, state, period: keplerPeriod(1, M), extent: 1 + e + 0.15 }
}

export function keplerPeriod(a: number, M: number): number {
  return 2 * Math.PI * Math.sqrt((a * a * a) / M)
}

/**
 * Chenciner & Montgomery's (2000) figure-eight choreography: three equal masses chase each other
 * around one figure-eight curve. Initial conditions and period from Simó's high-precision values.
 */
export const FIGURE8_PERIOD = 6.32591398
export function figureEight(): Scenario {
  const x1 = 0.97000436
  const y1 = -0.24308753
  const vx3 = -0.93240737
  const vy3 = -0.86473146
  const m = Float64Array.from([1, 1, 1])
  const state = Float64Array.from([
    x1, y1, -vx3 / 2, -vy3 / 2,
    -x1, -y1, -vx3 / 2, -vy3 / 2,
    0, 0, vx3, vy3,
  ])
  return { m, state, period: FIGURE8_PERIOD, extent: 1.25 }
}

/** Routh's critical mass ratio: L4 and L5 are linearly stable for μ = m₂/(m₁+m₂) below this. */
export const ROUTH_LIMIT = 0.5 * (1 - Math.sqrt(23 / 27))

/**
 * Sun (1 − μ) and a planet (μ) on a circular orbit of radius 1, plus a massless Trojan asteroid
 * placed at the L4 point 60° ahead of the planet, co-rotating with it. Angular velocity is 1.
 */
export function trojan(mu: number, kick = 0.002): Scenario {
  const ms = 1 - mu
  const mp = mu
  const ma = 1e-12
  // Positions relative to the centre of mass; everything rotates at ω = 1.
  const sun = [-mu, 0]
  const planet = [1 - mu, 0]
  const c = Math.cos(Math.PI / 3)
  const s = Math.sin(Math.PI / 3)
  // L4 forms an equilateral triangle with the sun and the planet.
  const l4 = [sun[0]! + c, s]
  const v = (p: number[]): [number, number] => [-p[1]!, p[0]!]
  const [vsx, vsy] = v(sun)
  const [vpx, vpy] = v(planet)
  const [vax, vay] = v(l4)
  const m = Float64Array.from([ms, mp, ma])
  const state = Float64Array.from([
    sun[0]!, sun[1]!, vsx, vsy,
    planet[0]!, planet[1]!, vpx, vpy,
    // A small radial nudge so the asteroid librates around L4 instead of sitting on it.
    l4[0]! * (1 + kick), l4[1]! * (1 + kick), vax, vay,
  ])
  return { m, state, period: 2 * Math.PI, extent: 1.35 }
}

/** Angle of body j about the origin, minus the planet's angle: rotating-frame coordinates. */
export function toRotatingFrame(s: Float64Array, ref: number, j: number): [number, number] {
  const th = Math.atan2(s[4 * ref + 1]!, s[4 * ref]!)
  const c = Math.cos(-th)
  const sn = Math.sin(-th)
  const x = s[4 * j]!
  const y = s[4 * j + 1]!
  return [c * x - sn * y, sn * x + c * y]
}

/** The exact Kepler ellipse for the relative orbit, as points in the star's rest frame. */
export function keplerEllipse(e: number, points = 256): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i <= points; i++) {
    const f = (2 * Math.PI * i) / points
    const r = (1 - e * e) / (1 + e * Math.cos(f))
    out.push([r * Math.cos(f), r * Math.sin(f)])
  }
  return out
}
