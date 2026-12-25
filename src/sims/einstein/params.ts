import { bool, num, oneOf } from '@/lib/params'

export const einsteinSpecs = {
  /** Oscillators in solid A. */
  NA: num(300, 10, 600, 10),
  /** Oscillators in solid B. */
  NB: num(200, 10, 600, 10),
  /** Quanta of energy shared between them. */
  q: num(300, 10, 1500, 10),
  /** Where the energy starts. */
  start: oneOf(['hot-a', 'hot-b', 'even'] as const, 'hot-a'),
  /** Let quanta cross between the solids. */
  contact: bool(true),
  /** Swaps tried per frame. */
  rate: num(200, 10, 5000, 10),
}
