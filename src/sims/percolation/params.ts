import { num, oneOf } from '@/lib/params'

export const percolationSpecs = {
  p: num(0.55, 0, 1, 0.005),
  L: num(128, 16, 256, 16),
  lattice: oneOf(['square', 'triangular'] as const, 'square'),
  seed: num(1, 1, 999, 1),
}
