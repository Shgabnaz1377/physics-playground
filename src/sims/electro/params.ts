import { bool, num, oneOf } from '@/lib/params'
import type { Charge } from '@/physics/electro'

export const PRESETS = ['dipole', 'like', 'unequal', 'quadrupole', 'capacitor'] as const
export type Preset = (typeof PRESETS)[number]

export const electroSpecs = {
  preset: oneOf(PRESETS, 'dipole'),
  lines: num(12, 4, 32, 1),
  potential: bool(true),
  equipotentials: bool(true),
  speed: num(1, 0.25, 4, 0.25),
}

/** Half-size of the world box the view is fitted to. */
export const VIEW_X = 6
export const VIEW_Y = 4.5

export function presetCharges(p: Preset): Charge[] {
  switch (p) {
    case 'dipole':
      return [
        { x: -1.5, y: 0, q: 1 },
        { x: 1.5, y: 0, q: -1 },
      ]
    case 'like':
      return [
        { x: -1.5, y: 0, q: 1 },
        { x: 1.5, y: 0, q: 1 },
      ]
    case 'unequal':
      return [
        { x: -1.5, y: 0, q: 2 },
        { x: 1.5, y: 0, q: -1 },
      ]
    case 'quadrupole':
      return [
        { x: -1.5, y: -1.5, q: 1 },
        { x: 1.5, y: -1.5, q: -1 },
        { x: 1.5, y: 1.5, q: 1 },
        { x: -1.5, y: 1.5, q: -1 },
      ]
    case 'capacitor': {
      const out: Charge[] = []
      for (let k = 0; k < 9; k++) {
        const x = -2 + k * 0.5
        out.push({ x, y: 1.2, q: 0.5 }, { x, y: -1.2, q: -0.5 })
      }
      return out
    }
  }
}
