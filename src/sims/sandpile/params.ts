import { num, oneOf } from '@/lib/params'

export const sandpileSpecs = {
  mode: oneOf(['drive', 'pile', 'identity'] as const, 'drive'),
  /** Grid size n × n. */
  size: num(128, 32, 200, 8),
  /** Drive: where grains land. */
  where: oneOf(['random', 'centre'] as const, 'random'),
  /** Drive: grains per frame. */
  rate: num(5, 1, 1000, 1),
  /** Pile: log₂ of the number of grains dropped on the centre. */
  grains: num(16, 10, 18, 1),
  /** Toppling steps per frame when animating a pile or the identity. */
  speed: num(100000, 1000, 400000, 1000),
}
