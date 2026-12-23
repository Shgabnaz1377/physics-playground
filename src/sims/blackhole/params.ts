import { bool, num, oneOf } from '@/lib/params'

export const blackholeSpecs = {
  scene: oneOf(['orbit', 'light', 'infall'] as const, 'orbit'),
  /** Launch radius, in units of GM/c² (the horizon is at 2). */
  r0: num(20, 4, 60, 0.5),
  /** Launch speed as a fraction of c, measured by an observer hovering there. */
  speed: num(0.2, 0, 0.7, 0.005),
  /** Launch direction, degrees from straight outward (90 = sideways). */
  angle: num(90, 0, 180, 1),
  /** Also fly the same launch under Newton's gravity. */
  newton: bool(true),
  /** Light: number of rays and the largest impact parameter. */
  rays: num(25, 5, 61, 2),
  spread: num(10, 3, 30, 0.5),
  /** Infall: whose clock drives the animation. */
  clock: oneOf(['distant', 'falling'] as const, 'distant'),
  /** Half-width of the view, GM/c². */
  zoom: num(30, 8, 120, 1),
  /** Playback, GM/c³ per second. */
  rate: num(60, 5, 600, 5),
}
