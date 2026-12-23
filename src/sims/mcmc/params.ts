import { num, oneOf } from '@/lib/params'
import { TARGETS } from '@/physics/mcmc'

export const METHODS = ['metropolis', 'hmc'] as const
export type Method = (typeof METHODS)[number]

export const mcmcSpecs = {
  target: oneOf(TARGETS, 'banana'),
  method: oneOf(METHODS, 'metropolis'),
  /** Metropolis proposal size. */
  step: num(0.5, 0.05, 4, 0.05),
  /** HMC leapfrog step size. */
  eps: num(0.15, 0.01, 0.8, 0.01),
  /** HMC leapfrog steps per proposal. */
  L: num(15, 1, 60, 1),
  /** Chain steps per second. */
  speed: num(10, 1, 400, 1),
}
