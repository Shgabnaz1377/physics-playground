import { num, oneOf } from '@/lib/params'

export const chladniSpecs = {
  n: num(3, 1, 9, 1),
  m: num(2, 0, 9, 1),
  /** How the two standing waves combine. */
  mix: oneOf(['plus', 'minus'] as const, 'plus'),
  /** How hard the plate shakes the sand. */
  shake: num(0.05, 0.01, 0.15, 0.005),
}
