import { num } from '@/lib/params'

export const rlcSpecs = {
  /** Resistance, Ω. */
  R: num(5, 1, 200, 1),
  /** Inductance, mH. */
  L: num(10, 1, 100, 1),
  /** Capacitance, µF. */
  C: num(10, 0.5, 100, 0.5),
  /** Drive frequency, Hz. */
  freq: num(420, 20, 3000, 1),
}
