import { num } from '@/lib/params'

export const kapitzaSpecs = {
  /** Pivot shaking frequency, Hz. */
  freq: num(40, 0, 100, 0.5),
  /** Pivot amplitude, cm. */
  amp: num(2, 0, 5, 0.1),
  /** Pendulum length, cm. */
  len: num(20, 5, 60, 1),
  /** Damping rate, 1/s. */
  damp: num(0.2, 0, 2, 0.05),
  /** Starting angle from hanging straight down, degrees (180 is upside down). */
  start: num(165, -180, 180, 1),
  /** Slow motion: 1 is real time. */
  slow: num(1, 0.02, 1, 0.01),
}
