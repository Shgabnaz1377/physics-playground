import { bool, num } from '@/lib/params'

export const vdwSpecs = {
  /** Temperature in units of the critical temperature. */
  t: num(0.9, 0.6, 1.2, 0.005),
  /** Volume per molecule in units of the critical volume. */
  v: num(2, 0.45, 6, 0.01),
  /** Slowly squeeze and release the piston. */
  sweep: bool(true),
  /** Show the van der Waals loop that the real fluid skips. */
  loop: bool(true),
}
