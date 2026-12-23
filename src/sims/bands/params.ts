import { num } from '@/lib/params'

export const bandsSpecs = {
  /** Barrier height (units ħ = m = a = 1, so a free electron has E = k²/2). */
  V0: num(20, 0, 400, 1),
  /** Barrier width, as a fraction of the lattice spacing. */
  b: num(0.25, 0.05, 0.6, 0.01),
  /** Chosen electron energy. */
  E: num(4.2, 0.05, 30, 0.05),
  /** Electrons per lattice cell (two fit in each band, one of each spin). */
  electrons: num(1, 0.5, 6, 0.5),
}
