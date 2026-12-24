import { num } from '@/lib/params'

export const rollingSpecs = {
  /** Slope angle, degrees. */
  angle: num(20, 2, 60, 1),
  /** Coefficient of friction between the bodies and the slope. */
  mu: num(0.6, 0, 1, 0.01),
  /** Length of the slope, metres. */
  length: num(2, 0.5, 5, 0.1),
  /** Playback speed. */
  speed: num(1, 0.1, 2, 0.05),
}
