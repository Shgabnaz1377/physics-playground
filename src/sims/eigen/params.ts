import { num, oneOf } from '@/lib/params'

export const eigenSpecs = {
  well: oneOf(['harmonic', 'box'] as const, 'harmonic'),
  state: oneOf(['packet', 'pair', 'level'] as const, 'packet'),
  /** Packet centre: displacement in the harmonic well, fraction of the width in the box. */
  x0: num(2, -4, 4, 0.1),
  pos: num(0.3, 0.1, 0.9, 0.01),
  k0: num(0, -6, 6, 0.1),
  sigma: num(0.71, 0.1, 1.5, 0.01),
  /** Levels for "pair" (m and n) and "level" (m), counted from the lowest state. */
  m: num(0, 0, 12, 1),
  n: num(1, 0, 12, 1),
  speed: num(1, 0.1, 5, 0.1),
}

export type EigenState = (typeof eigenSpecs.state.options)[number]
