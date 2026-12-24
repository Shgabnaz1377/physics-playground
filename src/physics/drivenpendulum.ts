/**
 * The damped, driven pendulum: φ'' + 2βφ' + ω₀² sin φ = γ ω₀² cos ωt.
 * Time is in drive periods (ω = 2π), with ω₀ = 1.5ω and β = ω₀/4 as in
 * Taylor's Classical Mechanics, so γ alone moves it from calm to chaos.
 */

export const OMEGA = 2 * Math.PI
export const OMEGA0 = 1.5 * OMEGA
export const BETA = OMEGA0 / 4

export interface Params {
  gamma: number
  beta?: number
  omega0?: number
  omega?: number
}

function accel(phi: number, w: number, t: number, p: Params): number {
  const b = p.beta ?? BETA
  const w0 = p.omega0 ?? OMEGA0
  const om = p.omega ?? OMEGA
  return -2 * b * w - w0 * w0 * Math.sin(phi) + p.gamma * w0 * w0 * Math.cos(om * t)
}

/** One RK4 step from time t. */
export function rk4(phi: number, w: number, t: number, h: number, p: Params): [number, number] {
  const k1p = w
  const k1w = accel(phi, w, t, p)
  const k2p = w + (h / 2) * k1w
  const k2w = accel(phi + (h / 2) * k1p, w + (h / 2) * k1w, t + h / 2, p)
  const k3p = w + (h / 2) * k2w
  const k3w = accel(phi + (h / 2) * k2p, w + (h / 2) * k2w, t + h / 2, p)
  const k4p = w + h * k3w
  const k4w = accel(phi + h * k3p, w + h * k3w, t + h, p)
  return [phi + (h / 6) * (k1p + 2 * k2p + 2 * k3p + k4p), w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w)]
}

export interface State {
  phi: number
  w: number
  t: number
}

/** Advance by a number of drive periods, in steps of 1/perPeriod. */
export function runPeriods(s: State, periods: number, p: Params, perPeriod = 200): void {
  const h = 1 / perPeriod
  const n = Math.round(periods * perPeriod)
  for (let i = 0; i < n; i++) {
    ;[s.phi, s.w] = rk4(s.phi, s.w, s.t, h, p)
    s.t += h
  }
}

/** Wrap an angle into (−π, π]. */
export function wrap(a: number): number {
  return a - 2 * Math.PI * Math.round(a / (2 * Math.PI))
}

/**
 * The angle seen once per drive period, after a transient: the Poincaré
 * section. Starts from Taylor's φ = −π/2 at rest.
 */
export function strobe(gamma: number, transient = 200, samples = 64, perPeriod = 200): number[] {
  const s: State = { phi: -Math.PI / 2, w: 0, t: 0 }
  const p = { gamma }
  runPeriods(s, transient, p, perPeriod)
  const out: number[] = []
  for (let i = 0; i < samples; i++) {
    runPeriods(s, 1, p, perPeriod)
    out.push(s.phi)
  }
  return out
}

/**
 * The smallest period (in drive periods, up to maxP) with which the strobed
 * angles repeat, or 0 if none does: chaos, or a very long cycle.
 */
export function detectPeriod(samples: number[], maxP = 16, tol = 1e-3): number {
  for (let P = 1; P <= maxP; P++) {
    let ok = true
    for (let i = 0; i + P < samples.length && ok; i++) {
      if (Math.abs(wrap(samples[i + P]! - samples[i]!)) > tol) ok = false
    }
    if (ok) return P
  }
  return 0
}

/** Steady amplitude of the linearised pendulum: the small-drive limit. */
export function linearAmplitude(gamma: number, p: Params = { gamma }): number {
  const b = p.beta ?? BETA
  const w0 = p.omega0 ?? OMEGA0
  const om = p.omega ?? OMEGA
  return (gamma * w0 * w0) / Math.sqrt((w0 * w0 - om * om) ** 2 + 4 * b * b * om * om)
}
