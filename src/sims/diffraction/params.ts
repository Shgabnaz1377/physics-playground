import { bool, num, oneOf } from '@/lib/params'

export const diffractionSpecs = {
  shape: oneOf(['double', 'slit', 'grating', 'circle', 'square'] as const, 'double'),
  /** Slit width or hole size, µm. Multiples of 20 keep every edge on the grid. */
  a: num(60, 20, 400, 20),
  /** Slit spacing, µm. */
  d: num(300, 40, 1000, 20),
  slits: num(6, 2, 20, 1),
  light: oneOf(['laser', 'white'] as const, 'laser'),
  /** Laser wavelength, nm. */
  lambda: num(532, 400, 700, 1),
  /** Half-width of the screen view, in milliradians (mm on a screen 1 m away). */
  range: num(20, 2, 80, 1),
  /** While playing, sweep the laser wavelength across the spectrum. */
  sweep: bool(false),
  scale: oneOf(['eye', 'log'] as const, 'eye'),
}
