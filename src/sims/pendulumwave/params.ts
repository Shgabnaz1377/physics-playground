import { num } from '@/lib/params'

export const pendulumWaveSpecs = {
  N: num(15, 5, 30, 1),
  /** Seconds until the row lines up again. */
  cycle: num(60, 20, 120, 5),
  /** Swings the longest pendulum makes in one cycle. */
  n0: num(51, 10, 80, 1),
  /** Release angle in degrees. */
  amp: num(15, 2, 80, 1),
  /** Playback speed. */
  speed: num(1, 0.25, 4, 0.25),
}
