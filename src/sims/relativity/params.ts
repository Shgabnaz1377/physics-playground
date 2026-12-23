import { bool, num, oneOf } from '@/lib/params'

export const relativitySpecs = {
  scene: oneOf(['twins', 'simultaneity', 'ladder', 'free'] as const, 'twins'),
  /** Velocity of the observer's frame, as a fraction of c. */
  frame: num(0, -0.9, 0.9, 0.01),
  /** Speed of the traveller, train or pole. */
  v: num(0.6, 0.1, 0.95, 0.01),
  light: bool(true),
  hyperbolas: bool(true),
  speed: num(1, 0.2, 4, 0.1),
}
