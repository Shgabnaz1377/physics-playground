/**
 * Electromagnetic induction from a falling magnet, modelled as a point dipole moving along the axis of
 * coaxial conducting loops (the turns of a coil, or the rings that make up a tube). SI units; z up.
 *
 * Each loop of radius a at height z_k sees the flux Φ(z − z_k). Moving at speed v the magnet induces
 * EMF −v Φ′ in it, and the current it drives pushes back with force I Φ′ (Lenz's law), so the drag
 * is −v K(z) with K = (Σ Φ′)² / R for a coil in series, or Σ Φ′² / R_k for separate rings.
 * Self-inductance is neglected, which is accurate while L/R is short compared with the passage time.
 */

export const MU0 = 4e-7 * Math.PI
export const G = 9.81

/** Flux of a dipole m on the axis through a coaxial loop of radius a at axial distance z. */
export function flux(m: number, a: number, z: number): number {
  return (MU0 * m * a * a) / (2 * (a * a + z * z) ** 1.5)
}

/** dΦ/dz for the same loop. */
export function fluxSlope(m: number, a: number, z: number): number {
  return (-1.5 * MU0 * m * a * a * z) / (a * a + z * z) ** 2.5
}

/** Axial field B_z of a dipole m (along z) at cylindrical radius ρ and height z. */
export function dipoleBz(m: number, rho: number, z: number): number {
  const r2 = rho * rho + z * z
  return ((MU0 * m) / (4 * Math.PI)) * ((3 * z * z - r2) / r2 ** 2.5)
}

export interface Conductor {
  kind: 'coil' | 'tube'
  /** Heights of the loops. */
  z: Float64Array
  /** Loop radius. */
  a: number
  /** Coil: total circuit resistance. Tube: resistance of each ring. */
  R: number
}

/** A coil of n turns spread evenly over a length, centred on z0. */
export function coil(n: number, length: number, z0: number, a: number, R: number): Conductor {
  const z = new Float64Array(n)
  for (let k = 0; k < n; k++) z[k] = z0 + (n === 1 ? 0 : (k / (n - 1) - 0.5) * length)
  return { kind: 'coil', z, a, R }
}

/**
 * A thin-walled tube from zBottom to zTop, cut into rings of height dz. Each ring has resistance
 * 2πa / (σ w dz) for conductivity σ and wall thickness w.
 */
export function tube(zBottom: number, zTop: number, a: number, sigma: number, w: number, dz = 5e-4): Conductor {
  const n = Math.max(1, Math.round((zTop - zBottom) / dz))
  const h = (zTop - zBottom) / n
  const z = new Float64Array(n)
  for (let k = 0; k < n; k++) z[k] = zBottom + (k + 0.5) * h
  return { kind: 'tube', z, a, R: sigma > 0 ? (2 * Math.PI * a) / (sigma * w * h) : Infinity }
}

/** Sum of dΦ/dz over all loops, for a magnet at height zm. */
export function totalSlope(c: Conductor, m: number, zm: number): number {
  let s = 0
  for (let k = 0; k < c.z.length; k++) s += fluxSlope(m, c.a, zm - c.z[k]!)
  return s
}

/** Drag coefficient K(z): the electromagnetic force on the magnet is −K v. */
export function dragCoefficient(c: Conductor, m: number, zm: number): number {
  if (!Number.isFinite(c.R)) return 0
  if (c.kind === 'coil') return totalSlope(c, m, zm) ** 2 / c.R
  let s = 0
  for (let k = 0; k < c.z.length; k++) s += fluxSlope(m, c.a, zm - c.z[k]!) ** 2
  return s / c.R
}

/** EMF around the coil (or, for a tube, around the ring nearest the magnet), for speed v. */
export function emf(c: Conductor, m: number, zm: number, v: number): number {
  return -v * totalSlope(c, m, zm)
}

/**
 * Drag coefficient of an infinitely long thin-walled tube: K∞ = 45 σ w μ0² m² / (1024 a⁴).
 * From ∫ (dΦ/dz)² dz = (9/4) μ0² m² a⁴ · 5π / (128 a⁷).
 */
export function tubeDragLimit(m: number, a: number, sigma: number, w: number): number {
  return (45 * sigma * w * MU0 * MU0 * m * m) / (1024 * a ** 4)
}

/** A tabulated K(z) for fast lookups while animating. */
export interface DragTable {
  z0: number
  dz: number
  K: Float64Array
  S: Float64Array
}

export function dragTable(c: Conductor, m: number, zMin: number, zMax: number, n = 1200): DragTable {
  const dz = (zMax - zMin) / (n - 1)
  const K = new Float64Array(n)
  const S = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const z = zMin + i * dz
    K[i] = dragCoefficient(c, m, z)
    S[i] = totalSlope(c, m, z)
  }
  return { z0: zMin, dz, K, S }
}

export function lookup(t: DragTable, arr: Float64Array, z: number): number {
  const u = (z - t.z0) / t.dz
  if (u <= 0) return arr[0]!
  if (u >= arr.length - 1) return arr[arr.length - 1]!
  const i = Math.floor(u)
  const f = u - i
  return arr[i]! * (1 - f) + arr[i + 1]! * f
}

export interface Fall {
  z: number
  v: number
  t: number
  /** Heat dissipated in the conductor so far. */
  heat: number
}

/** One RK4 step of M dv/dt = −M g − K(z) v, with the Joule heat ∫ K v² dt. */
export function fallStep(s: Fall, M: number, K: (z: number) => number, dt: number): Fall {
  const f = (z: number, v: number): [number, number, number] => {
    const k = K(z)
    return [v, -G - (k * v) / M, k * v * v]
  }
  const [a1, b1, c1] = f(s.z, s.v)
  const [a2, b2, c2] = f(s.z + (dt / 2) * a1, s.v + (dt / 2) * b1)
  const [a3, b3, c3] = f(s.z + (dt / 2) * a2, s.v + (dt / 2) * b2)
  const [a4, b4, c4] = f(s.z + dt * a3, s.v + dt * b3)
  return {
    z: s.z + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4),
    v: s.v + (dt / 6) * (b1 + 2 * b2 + 2 * b3 + b4),
    t: s.t + dt,
    heat: s.heat + (dt / 6) * (c1 + 2 * c2 + 2 * c3 + c4),
  }
}
