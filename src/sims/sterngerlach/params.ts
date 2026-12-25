import { num, oneOf } from '@/lib/params'

export const sternGerlachSpecs = {
  /** How many magnets are in the beam. */
  magnets: oneOf(['1', '2', '3'] as const, '3'),
  /** Axis of each magnet, degrees from z (up) towards x. */
  a1: num(0, 0, 360, 5),
  a2: num(90, 0, 360, 5),
  a3: num(0, 0, 360, 5),
  /** Atoms per second. */
  rate: num(25, 1, 400, 1),
}
