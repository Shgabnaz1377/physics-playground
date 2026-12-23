import { num, oneOf } from '@/lib/params'

export const quantumSpecs = {
  potential: oneOf(['barrier', 'double', 'step', 'well'] as const, 'barrier'),
  V0: num(1, 0.1, 3, 0.05),
  a: num(1.5, 0.2, 6, 0.1),
  gap: num(4, 1, 12, 0.5),
  k0: num(1.3, 0.5, 3, 0.05),
  sigma: num(6, 2, 12, 0.5),
  view: oneOf(['phase', 'parts'] as const, 'phase'),
  speed: num(10, 1, 40, 1),
}
