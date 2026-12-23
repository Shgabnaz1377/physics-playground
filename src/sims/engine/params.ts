import { num } from '@/lib/params'

export const engineSpecs = {
  /** Hot bath temperature. */
  Th: num(2, 1.2, 5, 0.1),
  /** Cold bath temperature. */
  Tc: num(1, 0.5, 3, 0.1),
  /** Expansion ratio of the hot isotherm, A₂/A₁. */
  ratio: num(2, 1.3, 4, 0.1),
  /** Piston speed (thermal speeds are about 1). */
  speed: num(0.01, 0.002, 0.1, 0.002),
  n: num(800, 200, 3000, 100),
  /** Simulated time per second of playback. */
  rate: num(25, 5, 80, 1),
}
