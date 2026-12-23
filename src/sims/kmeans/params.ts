import { num, oneOf } from '@/lib/params'
import { DATASETS } from '@/physics/kmeans'

export const INITS = ['random', 'plusplus'] as const
export type Init = (typeof INITS)[number]

export const kmeansSpecs = {
  data: oneOf(DATASETS, 'blobs'),
  n: num(500, 50, 3000, 50),
  k: num(5, 1, 10, 1),
  init: oneOf(INITS, 'random'),
  /** Lloyd iterations per second. */
  rate: num(2, 0.5, 20, 0.5),
}
