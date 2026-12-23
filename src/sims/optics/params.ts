import { num, oneOf } from '@/lib/params'

export const opticsSpecs = {
  scene: oneOf(['convex', 'concave', 'prism', 'water'] as const, 'convex'),
  /** Radius of curvature of both lens surfaces, mm. */
  R: num(60, 20, 300, 1),
  /** Centre thickness of the lens, mm. */
  t: num(10, 2, 30, 0.5),
  /** Refractive index of the glass at 587.6 nm. */
  n: num(1.52, 1.1, 2.4, 0.01),
  /** Prism apex angle, degrees. */
  apex: num(60, 20, 80, 1),
  source: oneOf(['parallel', 'point'] as const, 'parallel'),
  /** Beam tilt, degrees (for the prism: away from minimum deviation). */
  angle: num(0, -15, 15, 0.5),
  /** Distance of the point source from the lens, mm (for water: its depth is a third of this). */
  dist: num(200, 40, 500, 5),
  rays: num(15, 3, 41, 2),
  /** Fraction of the lens height the beam fills. */
  beam: num(0.8, 0.05, 1, 0.05),
  light: oneOf(['single', 'white'] as const, 'single'),
  /** Dispersion, in multiples of BK7 glass. */
  disp: num(1, 0, 6, 0.1),
}
