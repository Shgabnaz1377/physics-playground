/**
 * A spin-½ (or any two-level system) driven by a resonant field, described by
 * its Bloch vector M = (⟨σx⟩, ⟨σy⟩, ⟨σz⟩) in the frame rotating with the drive.
 *
 * In that frame the drive is a static field: the vector precesses about
 *   ω = (Ω cos φ, Ω sin φ, Δ),
 * where Ω is the Rabi frequency, φ the drive's phase and Δ the detuning (spin
 * frequency minus drive frequency). Relaxation pulls the vector back to
 * (0, 0, M0): transverse parts decay with T2, the longitudinal part with T1.
 *
 *   dM/dt = ω × M − (Mx, My, 0)/T2 − (0, 0, Mz − M0)/T1
 *
 * Mz = +1 is the spin's ground state here; the probability of finding it
 * flipped is (1 − Mz)/2.
 *
 * Integration splits each step into an exact rotation and an exact
 * relaxation (Strang splitting), so without relaxation it is exact for any
 * step size and keeps |M| = 1 to rounding.
 */

export type Vec3 = [number, number, number]

export interface Drive {
  /** Rabi angular frequency, rad per unit time. */
  omega: number
  /** Drive phase: the rotation axis in the xy-plane, radians from x. */
  phase: number
  /** Detuning, rad per unit time. */
  detuning: number
}

export interface Relax {
  T1: number
  T2: number
  M0: number
}

export const NO_RELAX: Relax = { T1: Infinity, T2: Infinity, M0: 1 }

/** Rotate v about the unit vector n by angle a (Rodrigues). */
export function rotate(v: Vec3, n: Vec3, a: number): Vec3 {
  const c = Math.cos(a)
  const s = Math.sin(a)
  const d = (n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) * (1 - c)
  return [
    v[0] * c + (n[1] * v[2] - n[2] * v[1]) * s + n[0] * d,
    v[1] * c + (n[2] * v[0] - n[0] * v[2]) * s + n[1] * d,
    v[2] * c + (n[0] * v[1] - n[1] * v[0]) * s + n[2] * d,
  ]
}

/** Exact free precession under a constant drive for time t. */
export function precess(M: Vec3, d: Drive, t: number): Vec3 {
  const wx = d.omega * Math.cos(d.phase)
  const wy = d.omega * Math.sin(d.phase)
  const wz = d.detuning
  const w = Math.hypot(wx, wy, wz)
  if (w === 0 || t === 0) return [M[0], M[1], M[2]]
  return rotate(M, [wx / w, wy / w, wz / w], w * t)
}

/** Exact relaxation (no drive) for time t. */
export function relax(M: Vec3, r: Relax, t: number): Vec3 {
  const e2 = Number.isFinite(r.T2) ? Math.exp(-t / r.T2) : 1
  const e1 = Number.isFinite(r.T1) ? Math.exp(-t / r.T1) : 1
  return [M[0] * e2, M[1] * e2, r.M0 + (M[2] - r.M0) * e1]
}

/** One step of the Bloch equations: half relaxation, rotation, half relaxation. */
export function blochStep(M: Vec3, d: Drive, r: Relax, dt: number): Vec3 {
  if (r === NO_RELAX || (!Number.isFinite(r.T1) && !Number.isFinite(r.T2))) return precess(M, d, dt)
  return relax(precess(relax(M, r, dt / 2), d, dt), r, dt / 2)
}

/** Rabi's formula: probability of a flip after driving for time t from the ground state. */
export function rabiFlip(omega: number, detuning: number, t: number): number {
  const W2 = omega * omega + detuning * detuning
  if (W2 === 0) return 0
  return ((omega * omega) / W2) * Math.sin((Math.sqrt(W2) * t) / 2) ** 2
}

/** Steady state of the driven, damped Bloch equations (drive along x). */
export function steadyState(omega: number, detuning: number, r: Relax): Vec3 {
  const { T1, T2, M0 } = r
  const den = 1 + detuning * detuning * T2 * T2 + omega * omega * T1 * T2
  // From dM/dt = 0 with ω = (Ω, 0, Δ).
  return [(M0 * omega * detuning * T2 * T2) / den, (-M0 * omega * T2) / den, (M0 * (1 + detuning * detuning * T2 * T2)) / den]
}

/** Inverse of the standard normal CDF (Acklam's rational approximation, |error| < 1.2e-9). */
export function normalQuantile(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const lo = 0.02425
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1)
  }
  if (p > 1 - lo) return -normalQuantile(1 - p)
  const q = p - 0.5
  const r = q * q
  return ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) / (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1)
}

/** Detunings of an ensemble with a Gaussian spread σ about Δ, at evenly spaced quantiles. */
export function ensembleDetunings(n: number, centre: number, sigma: number): Float64Array {
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) out[i] = centre + sigma * normalQuantile((i + 0.5) / n)
  return out
}

/** One segment of a pulse sequence: drive (or wait, with omega 0) for a time. */
export interface Segment {
  duration: number
  omega: number
  phase: number
  label: string
}

/** Hard π/2 – τ – π/2 (Ramsey). */
export function ramseySequence(omega: number, tau: number): Segment[] {
  const t90 = Math.PI / (2 * omega)
  return [
    { duration: t90, omega, phase: 0, label: 'π/2' },
    { duration: tau, omega: 0, phase: 0, label: 'wait τ' },
    { duration: t90, omega, phase: 0, label: 'π/2' },
  ]
}

/** Hahn echo: π/2 about x, wait τ, π about y, wait τ (the echo forms at the end), then a tail. */
export function echoSequence(omega: number, tau: number, tail = tau): Segment[] {
  const t90 = Math.PI / (2 * omega)
  return [
    { duration: t90, omega, phase: 0, label: 'π/2' },
    { duration: tau, omega: 0, phase: 0, label: 'dephase' },
    { duration: 2 * t90, omega, phase: Math.PI / 2, label: 'π' },
    { duration: tau, omega: 0, phase: 0, label: 'rephase' },
    { duration: tail, omega: 0, phase: 0, label: 'echo' },
  ]
}

/** Total length of a sequence. */
export function sequenceLength(seq: readonly Segment[]): number {
  return seq.reduce((s, g) => s + g.duration, 0)
}

/**
 * Advance one spin from time t0 to t1 through a sequence, splitting at
 * segment boundaries so every pulse is applied exactly.
 */
export function runSequence(M: Vec3, seq: readonly Segment[], detuning: number, r: Relax, t0: number, t1: number, maxStep = Infinity): Vec3 {
  let start = 0
  let v = M
  for (const g of seq) {
    const end = start + g.duration
    const a = Math.max(t0, start)
    const b = Math.min(t1, end)
    if (b > a) {
      const d: Drive = { omega: g.omega, phase: g.phase, detuning }
      let left = b - a
      const n = Math.max(1, Math.ceil(left / maxStep))
      const h = left / n
      for (let k = 0; k < n; k++, left -= h) v = blochStep(v, d, r, h)
    }
    start = end
  }
  return v
}

/** Which segment is running at time t (−1 past the end). */
export function segmentAt(seq: readonly Segment[], t: number): number {
  let s = 0
  for (let i = 0; i < seq.length; i++) {
    s += seq[i]!.duration
    if (t < s) return i
  }
  return -1
}
