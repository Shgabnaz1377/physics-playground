import { num, oneOf } from '@/lib/params'

export const coriolisSpecs = {
  mode: oneOf(['carousel', 'foucault'] as const, 'carousel'),
  /** Carousel: turns per minute, anticlockwise seen from above. */
  rpm: num(8, -30, 30, 0.5),
  /** Carousel: throw speed relative to the thrower, m/s (the carousel is 2 m in radius). */
  speed: num(6, 0.5, 15, 0.1),
  /** Carousel: aim, degrees from straight across the carousel (positive turns left). */
  aim: num(0, -90, 90, 1),
  /** Carousel: thrown from the edge or from the centre. */
  from: oneOf(['edge', 'centre'] as const, 'edge'),
  /** Foucault: latitude in degrees (negative is south). */
  lat: num(48.85, -90, 90, 0.05),
  /** Foucault: hours of Earth time per second on screen. */
  hours: num(0.5, 0.1, 12, 0.1),
}
