import { num, oneOf } from '@/lib/params'

export const skySpecs = {
  /** Height of the Sun above the horizon, in degrees. */
  elevation: num(40, 0, 90, 0.5),
  /** How scattering depends on colour. */
  law: oneOf(['rayleigh', 'grey'] as const, 'rayleigh'),
  /** Amount of air, as a multiple of Earth's. */
  thickness: num(1, 0.1, 6, 0.1),
}
