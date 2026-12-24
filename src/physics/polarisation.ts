/**
 * Polarised light with Jones calculus.
 *
 * A fully polarised beam is a Jones vector (Ex, Ey) of two complex amplitudes;
 * the field is E(t) = Re[(Ex, Ey) e^{−iωt}]. Optical elements are 2 × 2 complex
 * matrices. Intensity is |Ex|² + |Ey|². Angles are measured from the x axis.
 */

export interface C {
  re: number
  im: number
}
export type Jones = [C, C]
/** Row-major 2 × 2 complex matrix. */
export type JonesMatrix = [C, C, C, C]

const c = (re: number, im = 0): C => ({ re, im })
const add = (a: C, b: C): C => c(a.re + b.re, a.im + b.im)
const mul = (a: C, b: C): C => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re)
const abs2 = (a: C) => a.re * a.re + a.im * a.im
const expi = (phi: number): C => c(Math.cos(phi), Math.sin(phi))

export function linear(theta: number, amplitude = 1): Jones {
  return [c(amplitude * Math.cos(theta)), c(amplitude * Math.sin(theta))]
}

/** Circular light: +1 turns anticlockwise (x towards y), −1 clockwise. */
export function circular(hand: 1 | -1, amplitude = 1): Jones {
  const a = amplitude / Math.SQRT2
  return [c(a), c(0, hand * a)]
}

export function apply(m: JonesMatrix, v: Jones): Jones {
  return [add(mul(m[0], v[0]), mul(m[1], v[1])), add(mul(m[2], v[0]), mul(m[3], v[1]))]
}

export function matmul(a: JonesMatrix, b: JonesMatrix): JonesMatrix {
  return [
    add(mul(a[0], b[0]), mul(a[1], b[2])),
    add(mul(a[0], b[1]), mul(a[1], b[3])),
    add(mul(a[2], b[0]), mul(a[3], b[2])),
    add(mul(a[2], b[1]), mul(a[3], b[3])),
  ]
}

export const intensity = (v: Jones) => abs2(v[0]) + abs2(v[1])

/** R(θ) M R(−θ): an element whose own axes are turned by θ. */
function rotated(m: JonesMatrix, theta: number): JonesMatrix {
  const co = Math.cos(theta)
  const si = Math.sin(theta)
  const R: JonesMatrix = [c(co), c(-si), c(si), c(co)]
  const Rm: JonesMatrix = [c(co), c(si), c(-si), c(co)]
  return matmul(matmul(R, m), Rm)
}

/** Ideal linear polariser passing light along θ. */
export function polariser(theta: number): JonesMatrix {
  return rotated([c(1), c(0), c(0), c(0)], theta)
}

/** Wave plate with retardance δ (π/2 quarter-wave, π half-wave) and fast axis at θ. */
export function wavePlate(delta: number, theta: number): JonesMatrix {
  return rotated([c(1), c(0), c(0), expi(delta)], theta)
}

export interface Stokes {
  S0: number
  S1: number
  S2: number
  S3: number
}

export function stokes(v: Jones): Stokes {
  const [x, y] = v
  // Ex* Ey
  const xy = mul(c(x.re, -x.im), y)
  return { S0: abs2(x) + abs2(y), S1: abs2(x) - abs2(y), S2: 2 * xy.re, S3: 2 * xy.im }
}

/**
 * The polarisation ellipse: azimuth ψ of its major axis (−π/2..π/2), ellipticity
 * angle χ (0 linear, ±π/4 circular) and intensity. χ > 0 means the field turns
 * from x towards y: anticlockwise in an end-on view with x right and y up.
 */
export function ellipse(v: Jones): { psi: number; chi: number; I: number } {
  const s = stokes(v)
  if (s.S0 < 1e-15) return { psi: 0, chi: 0, I: 0 }
  const psi = 0.5 * Math.atan2(s.S2, s.S1)
  const chi = 0.5 * Math.asin(Math.max(-1, Math.min(1, s.S3 / s.S0)))
  return { psi, chi, I: s.S0 }
}

/** The real field at phase ωt: E = Re[(Ex, Ey) e^{−iωt}]. */
export function fieldAt(v: Jones, phase: number): [number, number] {
  const e = expi(-phase)
  return [mul(v[0], e).re, mul(v[1], e).re]
}

export function describe(v: Jones): string {
  const { psi, chi, I } = ellipse(v)
  if (I < 1e-9) return 'no light'
  const deg = (x: number) => Math.round((x * 180) / Math.PI)
  const az = ((deg(psi) % 180) + 180) % 180
  if (Math.abs(chi) < 0.02) return `linear at ${az}°`
  if (Math.abs(Math.abs(chi) - Math.PI / 4) < 0.02) return `circular, turning ${chi > 0 ? 'anticlockwise' : 'clockwise'}`
  return `elliptical, axis at ${az}°, turning ${chi > 0 ? 'anticlockwise' : 'clockwise'}`
}

/**
 * Unpolarised light through a chain: the first element must be a polariser, which
 * passes half the intensity whatever its angle; the rest acts on that.
 */
export function throughChain(first: number, rest: JonesMatrix[], I0 = 1): Jones[] {
  let v = linear(first, Math.sqrt(I0 / 2))
  const out = [v]
  for (const m of rest) {
    v = apply(m, v)
    out.push(v)
  }
  return out
}
