/**
 * Driven, damped oscillator, optionally with a hardening cubic spring (the
 * Duffing oscillator):
 *
 *   x'' + γ x' + ω0² x + β x³ = F cos(ω t)
 *
 * State y = [x, v, φ] with φ the phase of the drive (φ' = ω), so the system is
 * autonomous for RK4 and the drive stays continuous when ω is changed.
 */
import { RK4 } from './ode'

export interface DrivenParams {
  omega0: number
  gamma: number
  beta: number
  F: number
  omega: number
}

export class Driven {
  readonly y = new Float64Array(3)
  private readonly rk: RK4

  constructor(public p: DrivenParams) {
    this.rk = new RK4(3, (y, out) => {
      const { omega0, gamma, beta, F, omega } = this.p
      out[0] = y[1]!
      out[1] = F * Math.cos(y[2]!) - gamma * y[1]! - omega0 * omega0 * y[0]! - beta * y[0]! ** 3
      out[2] = omega
    })
  }

  get x(): number {
    return this.y[0]!
  }
  get v(): number {
    return this.y[1]!
  }
  /** Phase of the drive, ωt for a fixed ω. */
  get phase(): number {
    return this.y[2]!
  }

  step(h: number): void {
    this.rk.step(this.y, h)
  }

  /** Mechanical energy (kinetic + spring), without the drive. */
  energy(): number {
    const { omega0, beta } = this.p
    const x = this.y[0]!
    return 0.5 * this.y[1]! ** 2 + 0.5 * omega0 * omega0 * x * x + 0.25 * beta * x ** 4
  }

  /**
   * Integrate over `periods` whole drive periods and return the amplitude and
   * phase lag of the response's fundamental: x ≈ A cos(ωt − δ).
   */
  measure(periods: number, stepsPerPeriod = 200): { amplitude: number; lag: number } {
    const T = (2 * Math.PI) / this.p.omega
    const h = T / stepsPerPeriod
    let a = 0
    let b = 0
    const n = periods * stepsPerPeriod
    for (let i = 0; i < n; i++) {
      // A plain sum over whole periods of a periodic integrand is spectrally accurate.
      const ph = this.phase
      a += this.x * Math.cos(ph)
      b += this.x * Math.sin(ph)
      this.step(h)
    }
    a = (2 * a) / n
    b = (2 * b) / n
    return { amplitude: Math.hypot(a, b), lag: Math.atan2(b, a) }
  }

  /** Let transients die away: integrate `periods` drive periods. */
  settle(periods: number, stepsPerPeriod = 200): void {
    const h = (2 * Math.PI) / this.p.omega / stepsPerPeriod
    for (let i = 0; i < periods * stepsPerPeriod; i++) this.step(h)
  }
}

/** Steady-state amplitude of the linear oscillator (β = 0). */
export function linearAmplitude(p: DrivenParams): number {
  return p.F / Math.hypot(p.omega0 ** 2 - p.omega ** 2, p.gamma * p.omega)
}

/** Phase lag δ of the linear response, from 0 (slow drive) through π/2 (resonance) to π. */
export function linearLag(p: DrivenParams): number {
  return Math.atan2(p.gamma * p.omega, p.omega0 ** 2 - p.omega ** 2)
}

/** Quality factor Q = ω0/γ: about the number of radians for the energy to fall by e. */
export const qualityFactor = (p: Pick<DrivenParams, 'omega0' | 'gamma'>) => p.omega0 / p.gamma

/**
 * Sweep the drive frequency through `omegas`, carrying the motion over from
 * one frequency to the next as a slow real sweep would, and record the
 * steady amplitude at each. With β > 0 the up and down sweeps can differ:
 * hysteresis and jumps.
 */
export function sweep(base: DrivenParams, omegas: number[], settlePeriods = 60, start?: Float64Array): { amplitudes: number[]; state: Float64Array } {
  const osc = new Driven({ ...base, omega: omegas[0]! })
  if (start) osc.y.set(start)
  const amplitudes: number[] = []
  for (const w of omegas) {
    osc.p = { ...osc.p, omega: w }
    osc.settle(settlePeriods)
    amplitudes.push(osc.measure(2).amplitude)
  }
  return { amplitudes, state: Float64Array.from(osc.y) }
}
