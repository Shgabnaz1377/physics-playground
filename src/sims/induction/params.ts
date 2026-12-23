import { num, oneOf } from '@/lib/params'

export const inductionSpecs = {
  scene: oneOf(['coil', 'tube'] as const, 'coil'),
  /** Tube material. */
  material: oneOf(['copper', 'aluminium', 'plastic'] as const, 'copper'),
  /** Whether the coil's circuit is closed. */
  circuit: oneOf(['closed', 'open'] as const, 'closed'),
  turns: num(300, 20, 1000, 10),
  /** Total resistance of the coil circuit, Ω. */
  R: num(10, 0.5, 200, 0.5),
  /** Magnetic moment of the magnet, A m². */
  strength: num(3, 0.5, 6, 0.1),
  /** Drop height above the coil's centre or the tube's top, m. */
  height: num(0.25, 0.05, 0.6, 0.01),
  /** Playback speed (1 = real time). */
  slow: num(0.3, 0.02, 1, 0.01),
}
