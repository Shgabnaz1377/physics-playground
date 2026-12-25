import { num } from '@/lib/params'

export const resistorSpecs = {
  /** Nodes along each side. */
  n: num(21, 4, 51, 1),
  /** Share of resistors removed at random. */
  cut: num(0, 0, 0.6, 0.01),
  /** Which random pattern of cuts. */
  seed: num(1, 1, 99, 1),
  /** Where the current goes in (A) and out (B), as grid coordinates. */
  ax: num(9, 0, 50, 1),
  ay: num(10, 0, 50, 1),
  bx: num(11, 0, 50, 1),
  by: num(10, 0, 50, 1),
}
