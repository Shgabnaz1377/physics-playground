import { num, oneOf } from '@/lib/params'

export const spinSpecs = {
  mode: oneOf(['rabi', 'ramsey', 'echo'] as const, 'rabi'),
  /** Rabi frequency Ω/2π, MHz. */
  rabi: num(1, 0.1, 20, 0.05),
  /** Detuning Δ/2π of the ensemble's centre, MHz. */
  detuning: num(0, -5, 5, 0.05),
  /** Gaussian spread σ/2π of the spins' detunings, MHz (inhomogeneous broadening). */
  spread: num(0.15, 0, 3, 0.05),
  /** Relaxation times, μs. */
  T1: num(60, 1, 200, 1),
  T2: num(30, 0.5, 200, 0.5),
  /** Echo: wait τ either side of the π pulse, μs. */
  tau: num(1.5, 0.2, 5, 0.05),
  /** Playback: μs of spin time per second. */
  speed: num(0.5, 0.05, 3, 0.05),
}
