import { num } from '@/lib/params'

export const drivenPendulumSpecs = {
  /** Drive strength, relative to the torque gravity can supply. */
  gamma: num(1.07, 0.2, 1.6, 0.0005),
  /** Playback speed. */
  speed: num(1, 0.25, 4, 0.25),
}
