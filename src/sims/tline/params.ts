import { bool, num, oneOf } from '@/lib/params'

export const tlineSpecs = {
  /** What the generator sends. */
  source: oneOf(['pulse', 'step', 'sine'] as const, 'pulse'),
  /** Generator's internal resistance, Ω. */
  Rs: num(50, 0, 200, 1),
  /** Impedance of the second section, Ω (the first is 50 Ω). */
  Z2: num(50, 10, 200, 1),
  /** What ends the line. */
  load: oneOf(['resistor', 'open', 'short'] as const, 'resistor'),
  /** Load resistance, Ω. */
  RL: num(150, 1, 1000, 1),
  /** Sine period, in cells of line. */
  period: num(60, 10, 200, 1),
  /** Show the forward and backward waves. */
  parts: bool(true),
  /** Time steps per frame. */
  speed: num(2, 1, 8, 1),
}
