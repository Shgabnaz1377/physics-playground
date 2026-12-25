import { num } from '@/lib/params'

export const buffonSpecs = {
  /** Needle length, as a multiple of the line spacing. */
  length: num(0.8, 0.1, 3, 0.05),
  /** Needles dropped per second. */
  rate: num(20, 1, 2000, 1),
}
