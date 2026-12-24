import { num, oneOf } from '@/lib/params'

export const photoelectricSpecs = {
  metal: oneOf(['caesium', 'sodium', 'potassium', 'zinc', 'copper', 'platinum'] as const, 'sodium'),
  /** Wavelength of the light in nm. */
  nm: num(400, 150, 800, 5),
  /** Beam power, as a percentage of the lamp's maximum. */
  power: num(50, 0, 100, 1),
  /** Collector voltage relative to the emitter; negative holds electrons back. */
  V: num(0, -6, 4, 0.05),
}
