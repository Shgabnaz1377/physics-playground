import { bool, num, oneOf } from '@/lib/params'
import { BALLS, type BallName } from '@/physics/projectile'

export const BALL_NAMES = Object.keys(BALLS) as BallName[]

export const projectileSpecs = {
  ball: oneOf(BALL_NAMES, 'baseball'),
  /** Launch speed, m/s. */
  v0: num(40, 5, 100, 1),
  /** Launch angle, degrees. */
  angle: num(40, 1, 89, 1),
  /** Launch height, m. */
  h0: num(0, 0, 50, 0.5),
  /** Also fly the same throw with no air. */
  vacuum: bool(true),
  /** Playback speed (1 = real time). */
  slow: num(1, 0.1, 3, 0.1),
}
