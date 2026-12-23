import { num, oneOf } from '@/lib/params'

export const spinningSpecs = {
  shape: oneOf(['tbar', 'book', 'racket'] as const, 'tbar'),
  /** Which principal axis the object is spun about. */
  axis: oneOf(['intermediate', 'smallest', 'largest'] as const, 'intermediate'),
  /** Spin rate, radians per second. */
  spin: num(5, 0.5, 12, 0.1),
  /** How far the initial spin is tilted off the axis, degrees. */
  tilt: num(0.5, 0.05, 30, 0.05),
  speed: num(1, 0.1, 3, 0.1),
}
