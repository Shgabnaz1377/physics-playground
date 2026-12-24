import { num, oneOf } from '@/lib/params'

export const rainbowSpecs = {
  /** Which bows: one internal reflection, two, or both. */
  bow: oneOf(['primary', 'secondary', 'both'] as const, 'both'),
  /** Impact parameter of the highlighted ray, as a fraction of the drop's radius. */
  b: num(0.86, 0, 0.99, 0.01),
  /** Sun's height above the horizon, degrees. */
  sun: num(12, 0, 55, 1),
  /** What the drops are made of. */
  medium: oneOf(['water', 'glass'] as const, 'water'),
}
