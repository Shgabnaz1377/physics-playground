import { bool, num, oneOf } from '@/lib/params'

export const hydrogenSpecs = {
  n: num(2, 1, 5, 1),
  l: num(1, 0, 4, 1),
  m: num(0, -4, 4, 1),
  view: oneOf(['cloud', 'slice'] as const, 'cloud'),
  plane: oneOf(['xz', 'xy'] as const, 'xz'),
  points: num(8000, 1000, 30000, 1000),
  spin: bool(true),
}
