import { bool, num, oneOf } from '@/lib/params'

export const SCENES = ['wire', 'two-wires', 'loop', 'helmholtz', 'solenoid'] as const
export type Scene = (typeof SCENES)[number]

export const currentsSpecs = {
  scene: oneOf(SCENES, 'helmholtz'),
  /** Current (μ0 = 1). */
  I: num(1, -3, 3, 0.1),
  /** Second wire or coil carries the opposite current. */
  opposite: bool(false),
  /** Coil spacing in loop radii (Helmholtz), or wire separation. */
  spacing: num(1, 0.2, 3, 0.05),
  turns: num(12, 2, 40, 1),
  /** Solenoid length in loop radii. */
  length: num(4, 1, 6, 0.25),
  /** Show the Ampère loop. */
  ampere: bool(true),
  /** Radius of the Ampère loop. */
  r: num(0.8, 0.2, 3, 0.05),
}
