import { num, oneOf } from '@/lib/params'

export const turingSpecs = {
  /** Feed rate F: how fast fresh food u flows in (and everything flows out). */
  F: num(0.0367, 0.005, 0.09, 0.0001),
  /** Kill rate k: extra removal of the catalyst v. */
  k: num(0.0649, 0.03, 0.075, 0.0001),
  /** Grid size n × n. */
  size: num(192, 64, 320, 32),
  /** Time steps per frame. */
  speed: num(20, 1, 60, 1),
  /** How the dish starts: a few seeds of catalyst, or the flat mixed state plus a little noise. */
  start: oneOf(['seeds', 'flat'] as const, 'seeds'),
}
