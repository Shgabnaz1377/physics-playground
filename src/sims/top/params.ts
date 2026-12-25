import { num } from '@/lib/params'

export const topSpecs = {
  /** Starting tilt of the axis from vertical, degrees. */
  tilt: num(30, 5, 80, 1),
  /** Spin about the axis, rad/s. */
  spin: num(40, 10, 150, 1),
  /** Sideways push given to the axis at the start (initial precession rate), rad/s. */
  push: num(0, -3, 5, 0.1),
  /** Playback speed. */
  speed: num(1, 0.1, 3, 0.1),
}
