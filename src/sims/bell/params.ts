import { num, oneOf } from '@/lib/params'

export const SOURCES = ['quantum', 'hidden'] as const

export const bellSpecs = {
  source: oneOf(SOURCES, 'quantum'),
  /** Alice's two settings and Bob's two, in degrees. */
  a: num(0, 0, 360, 1),
  a2: num(90, 0, 360, 1),
  b: num(45, 0, 360, 1),
  b2: num(135, 0, 360, 1),
  /** Pairs per second. */
  rate: num(8, 1, 5000, 1),
}
