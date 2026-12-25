/**
 * A lossless transmission line (a coaxial cable, say) as two travelling waves. Voltage and current
 * on the line split into a forward wave a and a backward wave b,
 *   V = a + b,   I = (a − b) / Z,
 * and on a lossless line each simply moves along at the wave speed, unchanged. Stepping both one
 * cell per time step is exact (a "digital waveguide"); all the physics is in the ends and joins:
 *  - a load R reflects b = Γ a with Γ = (R − Z) / (R + Z): open (R → ∞) gives +1, short −1;
 *  - a join from Z₁ to Z₂ reflects Γ = (Z₂ − Z₁)/(Z₂ + Z₁) and passes T = 1 + Γ;
 *  - a source of EMF Vs behind a resistance Rs launches Vs Z/(Rs + Z) and reflects Γ_s.
 * The line here has two sections of N cells each, impedances Z1 and Z2, joined in the middle.
 */

/** Reflection coefficient going from impedance z into r (r = Infinity for an open end). */
export function reflection(z: number, r: number): number {
  if (r === Infinity) return 1
  return (r - z) / (r + z)
}

/** Voltage standing-wave ratio for a reflection of size |Γ|. */
export function vswr(gamma: number): number {
  const g = Math.abs(gamma)
  return g >= 1 ? Infinity : (1 + g) / (1 - g)
}

export interface Line {
  N: number
  Z1: number
  Z2: number
  Rs: number
  RL: number
  /** Forward and backward waves on the 2N cells. */
  a: Float64Array
  b: Float64Array
  /** Steps taken. */
  t: number
}

export function createLine(N: number, Z1: number, Z2: number, Rs: number, RL: number): Line {
  return { N, Z1, Z2, Rs, RL, a: new Float64Array(2 * N), b: new Float64Array(2 * N), t: 0 }
}

/** One time step: every wave moves one cell, scattering at the source, the join and the load. */
export function stepLine(line: Line, vs: number) {
  const { N, Z1, Z2, a, b } = line
  const M = 2 * N
  // Waves arriving at the boundaries this step.
  const atLoad = a[M - 1]!
  const atSource = b[0]!
  const fromLeft = a[N - 1]!
  const fromRight = b[N]!
  for (let i = M - 1; i > 0; i--) a[i] = a[i - 1]!
  for (let i = 0; i < M - 1; i++) b[i] = b[i + 1]!
  // Load end.
  b[M - 1] = reflection(Z2, line.RL) * atLoad
  // Source end: what the source launches, plus the reflection of what comes back.
  a[0] = (vs * Z1) / (line.Rs + Z1) + reflection(Z1, line.Rs) * atSource
  // The join between the sections.
  const g = reflection(Z1, Z2)
  a[N] = (1 + g) * fromLeft - g * fromRight
  b[N - 1] = g * fromLeft + (1 - g) * fromRight
  line.t++
}

/** Voltage at cell i. */
export const voltage = (line: Line, i: number) => line.a[i]! + line.b[i]!
/** Current at cell i. */
export const current = (line: Line, i: number) => (line.a[i]! - line.b[i]!) / (i < line.N ? line.Z1 : line.Z2)
