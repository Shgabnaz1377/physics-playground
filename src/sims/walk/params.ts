import { bool, num, oneOf } from '@/lib/params'

export const walkSpecs = {
  kind: oneOf(['gaussian', 'lattice', 'levy'] as const, 'gaussian'),
  n: num(4000, 200, 20000, 100),
  drift: num(0, 0, 0.5, 0.01),
  /** Tail exponent of Lévy flight step lengths. */
  alpha: num(1.5, 1.1, 1.9, 0.05),
  walls: bool(false),
  /** Steps per second. */
  speed: num(20, 1, 120, 1),
}

export type WalkKind = (typeof walkSpecs.kind.options)[number]

/** Half-width of the reflecting box when walls are on. */
export const WALL = 40
