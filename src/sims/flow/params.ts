import { bool, num, oneOf } from '@/lib/params'

/** Lattice size: a 3 : 1 wind tunnel. */
export const NX = 300
export const NY = 100
/** Inlet speed in lattice units (Mach 0.17), and the obstacle size D in cells. */
export const U0 = 0.1
export const D = 20

export const flowSpecs = {
  re: num(100, 20, 200, 5),
  obstacle: oneOf(['cylinder', 'plate', 'wing', 'pair'] as const, 'cylinder'),
  view: oneOf(['vorticity', 'speed'] as const, 'vorticity'),
  dye: bool(true),
  speed: num(12, 1, 30, 1),
}
