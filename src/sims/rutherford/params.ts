import { num, oneOf } from '@/lib/params'

export const rutherfordSpecs = {
  /** The target's nuclear charge: 79 is gold, Geiger and Marsden's foil. */
  Z: num(79, 6, 92, 1),
  /** Alpha kinetic energy in MeV. */
  E: num(5, 1, 30, 0.5),
  /** Where the atom's positive charge sits. */
  model: oneOf(['nucleus', 'pudding'] as const, 'nucleus'),
  /** Alphas fired per second. */
  rate: num(40, 5, 150, 5),
}
