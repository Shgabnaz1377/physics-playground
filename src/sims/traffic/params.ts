import { bool, num } from '@/lib/params'

export const trafficSpecs = {
  /** Cars per cell. */
  density: num(0.15, 0.02, 0.9, 0.01),
  /** Probability a driver needlessly slows each step. */
  p: num(0.25, 0, 0.8, 0.01),
  /** Speed limit, cells per step. */
  vmax: num(5, 1, 9, 1),
  /** Road length in cells (a cell is about 7.5 m, a step about 1 s). */
  length: num(400, 100, 1000, 50),
  /** One slow truck with top speed 2. */
  truck: bool(false),
  /** Time steps per second. */
  speed: num(8, 1, 60, 1),
}
