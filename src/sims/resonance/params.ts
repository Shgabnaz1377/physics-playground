import { num } from '@/lib/params'

/** Natural frequency; everything else is measured against it. */
export const OMEGA0 = 1
/** Frequency range of the resonance curve and of a sweep. */
export const W_MIN = 0.3
export const W_MAX = 2.2

export const resonanceSpecs = {
  omega: num(0.8, W_MIN, W_MAX, 0.01),
  gamma: num(0.1, 0.02, 1, 0.01),
  F: num(0.3, 0.02, 1, 0.01),
  beta: num(0, 0, 0.5, 0.01),
  speed: num(2, 0.25, 6, 0.25),
}
