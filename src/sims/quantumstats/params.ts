import { num, oneOf } from '@/lib/params'

export const quantumStatsSpecs = {
  /** What the particles are. */
  stats: oneOf(['fermions', 'bosons', 'classical'] as const, 'fermions'),
  /** Number of particles. */
  N: num(12, 1, 30, 1),
  /** Temperature, in units of the level spacing. */
  T: num(3, 0.2, 10, 0.1),
  /** Metropolis moves per frame. */
  speed: num(400, 10, 5000, 10),
}
