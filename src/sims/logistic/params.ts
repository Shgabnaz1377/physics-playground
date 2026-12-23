import { num } from '@/lib/params'

/** Full view of the bifurcation diagram. */
export const R_LO = 2.5
export const R_HI = 4

export const logisticSpecs = {
  r: num(3.5, 1, 4, 0.0001),
  x0: num(0.2, 0.01, 0.99, 0.01),
  lo: num(R_LO, 1, 4, 0.0001),
  hi: num(R_HI, 1, 4, 0.0001),
  speed: num(4, 1, 60, 1),
}
