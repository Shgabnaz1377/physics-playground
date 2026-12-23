import { bool, num, oneOf } from '@/lib/params'

export const orbitSpecs = {
  scenario: oneOf(['kepler', 'figure8', 'trojan'] as const, 'kepler'),
  integrator: oneOf(['verlet', 'yoshida', 'rk4', 'euler'] as const, 'verlet'),
  /** log10 of the time step, in units where one Kepler orbit takes 2π. */
  logDt: num(-2, -3.5, -0.8, 0.05),
  ecc: num(0.7, 0, 0.95, 0.01),
  /** log10 of the planet/star mass ratio μ in the Trojan scenario. */
  logMu: num(-3, -4, -1, 0.05),
  speed: num(1, 0.1, 8, 0.1),
  rotating: bool(true),
  trails: bool(true),
}
