import { bool, num, oneOf } from '@/lib/params'

export const syncSpecs = {
  k: num(1.5, 0, 4, 0.05),
  dist: oneOf(['lorentzian', 'gaussian', 'uniform'] as const, 'lorentzian'),
  width: num(0.5, 0, 1.5, 0.05),
  n: num(600, 50, 2000, 50),
  sweep: bool(false),
  speed: num(1, 0.2, 5, 0.1),
}
