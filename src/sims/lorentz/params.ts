import { num, oneOf } from '@/lib/params'

export const SPECIES = ['positive', 'negative', 'both'] as const
export type Species = (typeof SPECIES)[number]

export const lorentzSpecs = {
  B: num(1, -3, 3, 0.05),
  E: num(0, -1, 1, 0.01),
  gradB: num(0, 0, 0.15, 0.005),
  v0: num(1, 0.1, 3, 0.05),
  species: oneOf(SPECIES, 'both'),
  speed: num(3, 0.5, 10, 0.5),
}

/** Charge-to-mass ratios: a heavy positive ion and a light negative particle. */
export const QM_POS = 1
export const QM_NEG = -4

/** Half-size of the periodic box shown on screen. */
export const BOX_X = 8
export const BOX_Y = 6
