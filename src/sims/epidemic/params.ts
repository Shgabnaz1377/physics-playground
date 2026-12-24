import { num } from '@/lib/params'

export const epidemicSpecs = {
  /** Basic reproduction number: cases caused by one case in a fully susceptible crowd. */
  R0: num(2.5, 0.5, 6, 0.1),
  /** Mean infectious time 1/γ, in days. */
  days: num(5, 2, 14, 1),
  /** Fraction of contacts with a random person anywhere rather than a neighbour. */
  mixing: num(0.01, 0, 1, 0.01),
  /** Fraction vaccinated (immune) at the start. */
  vaccinated: num(0, 0, 0.9, 0.01),
  /** Grid size n × n people. */
  size: num(160, 60, 300, 20),
  /** Simulated days per second. */
  rate: num(10, 1, 60, 1),
}
