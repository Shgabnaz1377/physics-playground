import { num, oneOf } from '@/lib/params'

export const polSpecs = {
  setup: oneOf(['malus', 'three', 'many', 'quarter', 'half'] as const, 'three'),
  /** Angle of the element you turn (degrees from the x axis). */
  a1: num(45, 0, 180, 1),
  /** Analyser angle, for the wave-plate setups. */
  a2: num(90, 0, 180, 1),
  /** Number of polarisers after the first, for the "many" setup. */
  n: num(6, 1, 40, 1),
}
