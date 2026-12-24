import { num, oneOf } from '@/lib/params'

export const brachSpecs = {
  mode: oneOf(['race', 'tautochrone'] as const, 'race'),
  /** Race: how far across the finish B is, for a drop of 1 m. */
  bx: num(2, 0.5, 4, 0.05),
  /** Race: the two handles of your own curve (a cubic Bézier), in metres, y down. */
  h1x: num(0.2, -0.5, 4.5, 0.01),
  h1y: num(1.6, -0.6, 2.6, 0.01),
  h2x: num(1.1, -0.5, 4.5, 0.01),
  h2y: num(1.3, -0.6, 2.6, 0.01),
  /** Playback speed: 1 is real time. */
  slow: num(0.5, 0.1, 1, 0.05),
}
