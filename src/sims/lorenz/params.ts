import { bool, num } from '@/lib/params'

export const lorenzSpecs = {
  sigma: num(10, 1, 20, 0.1),
  rho: num(28, 0.5, 60, 0.1),
  beta: num(2.67, 0.5, 5, 0.01),
  cloud: num(1500, 100, 5000, 100),
  /** log10 of the radius of the starting ball. */
  logR: num(-6, -10, 0, 1),
  speed: num(1, 0.1, 3, 0.1),
  spin: bool(true),
  trail: bool(true),
}
