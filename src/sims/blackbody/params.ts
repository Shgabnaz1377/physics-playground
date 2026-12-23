import { bool, num } from '@/lib/params'

export const blackbodySpecs = {
  /** Temperature, K. */
  T: num(5800, 300, 30000, 10),
  /** Show the classical Rayleigh–Jeans prediction. */
  rj: bool(false),
  /** Show the Sun's spectrum (5772 K) for comparison. */
  sun: bool(false),
  /** Photons sampled per second. */
  rate: num(2000, 200, 20000, 200),
}
