import { num, oneOf } from '@/lib/params'

export const emSpecs = {
  scene: oneOf(['antenna', 'array', 'waveguide', 'lens', 'cage'] as const, 'array'),
  view: oneOf(['field', 'intensity'] as const, 'field'),
  /** Vacuum wavelength, cells. */
  wavelength: num(14, 8, 40, 1),
  /** Phased array: number of antennas. */
  elements: num(8, 2, 12, 1),
  /** Phased array: spacing in wavelengths. */
  spacing: num(0.5, 0.25, 1, 0.05),
  /** Phased array: phase step between neighbours, degrees. */
  phase: num(60, -180, 180, 5),
  /** Waveguide: distance between the plates, cells. */
  width: num(20, 6, 60, 1),
  /** Lens: refractive index. */
  index: num(1.5, 1.25, 2.5, 0.05),
  /** Faraday cage: gap between bars, cells. */
  gap: num(5, 2, 30, 1),
  speed: num(4, 1, 10, 1),
}
