import { num, oneOf } from '@/lib/params'

export const chainSpecs = {
  start: oneOf(['mode', 'pluck', 'packet'] as const, 'mode'),
  n: num(32, 4, 64, 1),
  /** Mode number for "mode" and "packet", plucked mass for "pluck"; clamped to n. */
  k: num(1, 1, 64, 1),
  /** Largest starting displacement of any mass, in units of the spring spacing. */
  amp: num(1, 0.1, 3, 0.05),
  alpha: num(0.25, 0, 1, 0.01),
  beta: num(0, 0, 2, 0.05),
  damping: num(0, 0, 0.01, 0.0005),
  /** log10 of model time units per second. */
  logSpeed: num(2.6, 0, 3, 0.05),
}

export type ChainStart = (typeof chainSpecs.start.options)[number]
