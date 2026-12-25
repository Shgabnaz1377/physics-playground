import { RK4 } from './ode'

/**
 * A heavy symmetric top spinning on a fixed point: the gyroscope that leans over without falling.
 * Euler angles: θ the tilt of the axis from vertical, φ the azimuth of the axis (precession),
 * ψ the spin about the axis. Two momenta are conserved because gravity has no torque about the
 * vertical or about the symmetry axis:
 *   p₃ = I₃ (ψ' + φ' cos θ),   p_φ = I₁ φ' sin²θ + p₃ cos θ,
 * which leaves one equation for the tilt,
 *   I₁ θ'' = I₁ φ'² sin θ cos θ − p₃ φ' sin θ + M g l sin θ.
 * SI units: I₁ about the pivot, M g l the gravitational torque at 90° tilt.
 */
export interface TopParams {
  I1: number
  I3: number
  /** M g l, N m. */
  mgl: number
}

export interface TopState {
  /** θ, θ', φ, ψ. */
  y: Float64Array
  p3: number
  pphi: number
  t: number
}

export function createTop(par: TopParams, tilt: number, spin: number, precession: number): TopState {
  const p3 = par.I3 * (spin + precession * Math.cos(tilt))
  const pphi = par.I1 * precession * Math.sin(tilt) ** 2 + p3 * Math.cos(tilt)
  return { y: Float64Array.from([tilt, 0, 0, 0]), p3, pphi, t: 0 }
}

/** φ' from the conserved momenta. */
export function precessionRate(par: TopParams, s: TopState, theta = s.y[0]!): number {
  const sn = Math.sin(theta)
  return (s.pphi - s.p3 * Math.cos(theta)) / (par.I1 * Math.max(sn * sn, 1e-12))
}

export function makeIntegrator(par: TopParams, s: TopState): RK4 {
  return new RK4(4, (y, out) => {
    const th = y[0]!
    const sn = Math.sin(th)
    const cs = Math.cos(th)
    const phid = (s.pphi - s.p3 * cs) / (par.I1 * Math.max(sn * sn, 1e-12))
    out[0] = y[1]!
    out[1] = phid * phid * sn * cs - (s.p3 * phid * sn) / par.I1 + (par.mgl * sn) / par.I1
    out[2] = phid
    out[3] = s.p3 / par.I3 - phid * cs
  })
}

export function advance(s: TopState, rk: RK4, dt: number, h = 5e-4) {
  const n = Math.max(1, Math.ceil(dt / h))
  for (let i = 0; i < n; i++) rk.step(s.y, dt / n)
  s.t += dt
}

/** Total energy: kinetic (tilting, precessing, spinning) plus potential M g l cos θ. */
export function energy(par: TopParams, s: TopState): number {
  const th = s.y[0]!
  const phid = precessionRate(par, s)
  const sn = Math.sin(th)
  return 0.5 * par.I1 * (s.y[1]! ** 2 + phid * phid * sn * sn) + (s.p3 * s.p3) / (2 * par.I3) + par.mgl * Math.cos(th)
}

/**
 * The tilts between which the axis nods (nutates): where θ' = 0 for this energy and these momenta.
 * Found by scanning the effective potential and refining each crossing by bisection.
 */
export function turningPoints(par: TopParams, s: TopState): [number, number] {
  const E = energy(par, s) - (s.p3 * s.p3) / (2 * par.I3)
  const f = (th: number) => {
    const sn = Math.sin(th)
    const v = (s.pphi - s.p3 * Math.cos(th)) ** 2 / (2 * par.I1 * sn * sn) + par.mgl * Math.cos(th)
    return E - v
  }
  const roots: number[] = []
  const N = 4000
  let a = 1e-4
  let fa = f(a)
  for (let i = 1; i <= N; i++) {
    const b = 1e-4 + ((Math.PI - 2e-4) * i) / N
    const fb = f(b)
    if (fa === 0) roots.push(a)
    else if (fa * fb < 0) {
      let lo = a
      let hi = b
      for (let k = 0; k < 80; k++) {
        const m = (lo + hi) / 2
        if (f(lo) * f(m) <= 0) hi = m
        else lo = m
      }
      roots.push((lo + hi) / 2)
    }
    a = b
    fa = fb
  }
  // The starting tilt is one turning point (θ' = 0 there); it may sit exactly on a root.
  const th0 = s.y[0]!
  if (!roots.length) return [th0, th0]
  return [Math.min(th0, ...roots), Math.max(th0, ...roots)]
}

/** The slow precession rate of a fast top, M g l / p₃, the gyroscope formula. */
export const gyroscopicPrecession = (par: TopParams, p3: number) => par.mgl / p3

/** A top spinning upright stays up if p₃² > 4 I₁ M g l (the "sleeping" top). */
export const sleepsUpright = (par: TopParams, spin: number) => (par.I3 * spin) ** 2 > 4 * par.I1 * par.mgl
