import { num, oneOf } from '@/lib/params'

export const lagrangeSpecs = {
  /** log₁₀ of the small body's share of the mass: −3 is about Jupiter and the Sun. */
  logMu: num(-3, -4, -0.3, 0.1),
  /** What to put in orbit. */
  start: oneOf(['ring', 'trojans', 'horseshoe', 'l1'] as const, 'ring'),
  frame: oneOf(['rotating', 'inertial'] as const, 'rotating'),
  /** Simulated time per second: 2π is one orbit of the planet. */
  speed: num(12, 1, 60, 1),
}
