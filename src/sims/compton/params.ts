import { num } from '@/lib/params'

export const comptonSpecs = {
  /** Energy of the incoming photons, keV. */
  energy: num(662, 5, 3000, 1),
  /** Photons scattered per second. */
  rate: num(40, 1, 600, 1),
}
