import { bool, num, oneOf } from '@/lib/params'

export const VIEWS = ['strike', 'mode'] as const
export type View = (typeof VIEWS)[number]

export const drumSpecs = {
  view: oneOf(VIEWS, 'strike'),
  /** Nodal diameters of the single mode shown. */
  m: num(1, 0, 6, 1),
  /** Mode number n: n − 1 nodal circles. */
  n: num(1, 1, 5, 1),
  /** Where the drum is struck: distance from the centre, and angle. */
  r0: num(0.55, 0, 0.95, 0.01),
  th: num(0.6, -3.14, 3.14, 0.01),
  /** Mallet width (soft mallet = wide). */
  width: num(0.12, 0.03, 0.3, 0.01),
  /** Damping strength. */
  damping: num(1, 0, 3, 0.1),
  /** Slow motion: drum periods per second of animation. */
  speed: num(0.6, 0.05, 2, 0.05),
  /** Fundamental pitch of the sound, Hz. */
  pitch: num(110, 50, 400, 1),
  sound: bool(true),
}
