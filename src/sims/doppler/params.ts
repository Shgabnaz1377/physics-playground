import { bool, num } from '@/lib/params'

/** Half-width of the strip the source crosses (wave speed c = 1). */
export const HALF_X = 12
export const HALF_Y = 7

export const dopplerSpecs = {
  mach: num(0.6, 0, 2.5, 0.05),
  f: num(1.5, 0.5, 4, 0.1),
  ox: num(4, -HALF_X, HALF_X, 0.1),
  oy: num(3, -HALF_Y, HALF_Y, 0.1),
  speed: num(4, 0.5, 12, 0.5),
  sound: bool(false),
}
