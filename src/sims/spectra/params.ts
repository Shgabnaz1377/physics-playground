import { num, oneOf } from '@/lib/params'

export const spectraSpecs = {
  /** The atom: hydrogen, deuterium, or one-electron helium or lithium ions. */
  atom: oneOf(['H', 'D', 'He', 'Li'] as const, 'H'),
  /** Highest level the atoms are kicked up to. */
  top: num(6, 3, 10, 1),
  /** Atoms excited per second. */
  rate: num(3, 0.5, 40, 0.5),
}
