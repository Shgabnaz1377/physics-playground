import { num, oneOf } from '@/lib/params'

export const tidesSpecs = {
  /** Which bodies raise the tide. */
  source: oneOf(['both', 'moon', 'sun'] as const, 'both'),
  /** Simulated hours per second. */
  speed: num(4, 0.5, 48, 0.5),
}
