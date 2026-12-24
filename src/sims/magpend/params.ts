import { bool, num } from '@/lib/params'

export const magpendSpecs = {
  /** Number of magnets. */
  n: num(3, 2, 6, 1),
  /** Friction. */
  gamma: num(0.15, 0.05, 0.5, 0.01),
  /** Pull of the pendulum back to the centre. */
  k: num(0.5, 0.1, 1.5, 0.05),
  /** Height of the bob above the magnets. */
  h: num(0.25, 0.1, 0.6, 0.01),
  /** Where the bob is released. */
  x: num(1.6, -2.4, 2.4, 0.01),
  y: num(-1.5, -2.4, 2.4, 0.01),
  /** Colour every starting point by the magnet it ends on. */
  basins: bool(true),
}
