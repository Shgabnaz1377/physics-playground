import { bool, num, oneOf } from '@/lib/params'

export const thinfilmSpecs = {
  mode: oneOf(['soap', 'rings', 'coating'] as const, 'soap'),
  /** Refractive index of the film (soap and coating). */
  n: num(1.33, 1.1, 2.4, 0.01),
  /** Angle of incidence, degrees. */
  angle: num(0, 0, 70, 1),
  /** Where the probe sits: height on the soap film, radius in the rings, position along the coating. */
  at: num(0.4, 0, 1, 0.005),
  /** Let the soap film drain and thin. */
  drain: bool(true),
}
