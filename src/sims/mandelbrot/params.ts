import { num } from '@/lib/params'

export const mandelSpecs = {
  /** Centre of the view. */
  x: num(-0.6, -2.5, 1.5, 1e-15),
  y: num(0, -1.5, 1.5, 1e-15),
  /** Magnification, as a power of two. */
  z: num(0, 0, 44, 0.01),
  /** The c of the Julia set shown beside, and whose orbit is drawn. */
  cr: num(-0.123, -2.5, 1.5, 1e-6),
  ci: num(0.745, -1.5, 1.5, 1e-6),
  /** Maximum iterations. */
  iter: num(400, 50, 5000, 50),
}
