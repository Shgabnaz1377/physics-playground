/**
 * Gray–Scott reaction–diffusion on a periodic square grid.
 *
 *   ∂u/∂t = Du ∇²u − u v² + F (1 − u)
 *   ∂v/∂t = Dv ∇²v + u v² − (F + k) v
 *
 * u is the "food" chemical, fed in at rate F; v is the autocatalyst, which eats u
 * (U + 2V → 3V) and is removed at rate F + k. Grid spacing is 1 and time is in
 * the same units; with Du = 0.2, Dv = 0.1 the explicit step is stable for dt ≤ 1.
 */

export interface Field {
  n: number
  u: Float32Array
  v: Float32Array
}

export interface Rates {
  F: number
  k: number
  Du: number
  Dv: number
}

export const DIFFUSION = { Du: 0.2, Dv: 0.1 }

export const PRESETS = {
  spots: { F: 0.0367, k: 0.0649, label: 'Dividing spots' },
  coral: { F: 0.0545, k: 0.062, label: 'Coral' },
  maze: { F: 0.029, k: 0.057, label: 'Maze' },
  holes: { F: 0.039, k: 0.058, label: 'Holes' },
  chaos: { F: 0.026, k: 0.051, label: 'Turbulence' },
  waves: { F: 0.014, k: 0.054, label: 'Flickering spots' },
} as const
export type PresetName = keyof typeof PRESETS

/** The empty state: all food, no catalyst. It is a fixed point for every F and k. */
export function createField(n: number): Field {
  const u = new Float32Array(n * n).fill(1)
  const v = new Float32Array(n * n)
  return { n, u, v }
}

/** Put a square of catalyst (u = 1/2, v = 1/4, plus a little noise) centred on (cx, cy). */
export function seed(f: Field, cx: number, cy: number, r: number, rnd: () => number = () => 0.5, noise = 0) {
  const { n, u, v } = f
  for (let dy = -r; dy < r; dy++)
    for (let dx = -r; dx < r; dx++) {
      const x = (((cx + dx) % n) + n) % n
      const y = (((cy + dy) % n) + n) % n
      const i = y * n + x
      u[i] = 0.5 + noise * (rnd() - 0.5)
      v[i] = 0.25 + noise * (rnd() - 0.5)
    }
}

/** Scatter a few random seeds, so patterns start in several places. */
export function seedRandom(f: Field, count: number, r: number, rnd: () => number) {
  for (let s = 0; s < count; s++) seed(f, Math.floor(rnd() * f.n), Math.floor(rnd() * f.n), r, rnd, 0.1)
}

/**
 * Advance `steps` explicit-Euler steps of size dt. Uses a second buffer pair, so
 * the update is the same whatever order cells are visited in; returns the field
 * (whose arrays are swapped with `scratch`).
 */
export function step(f: Field, scratch: Field, r: Rates, steps: number, dt = 1): void {
  const n = f.n
  const { F, k, Du, Dv } = r
  const fk = F + k
  for (let s = 0; s < steps; s++) {
    const u = f.u
    const v = f.v
    const u2 = scratch.u
    const v2 = scratch.v
    for (let y = 0; y < n; y++) {
      const row = y * n
      const up = (y === 0 ? n - 1 : y - 1) * n
      const dn = (y === n - 1 ? 0 : y + 1) * n
      for (let x = 0; x < n; x++) {
        const l = x === 0 ? n - 1 : x - 1
        const rr = x === n - 1 ? 0 : x + 1
        const i = row + x
        const ui = u[i]!
        const vi = v[i]!
        const lapU = u[row + l]! + u[row + rr]! + u[up + x]! + u[dn + x]! - 4 * ui
        const lapV = v[row + l]! + v[row + rr]! + v[up + x]! + v[dn + x]! - 4 * vi
        const uvv = ui * vi * vi
        u2[i] = ui + dt * (Du * lapU - uvv + F * (1 - ui))
        v2[i] = vi + dt * (Dv * lapV + uvv - fk * vi)
      }
    }
    scratch.u = u
    scratch.v = v
    f.u = u2
    f.v = v2
  }
}

/**
 * Uniform states. Apart from (1, 0), setting the reaction terms to zero gives
 * v = (1 ± √(1 − 4(F+k)²/F)) F / (2(F+k)), u = (F+k)/v, which exist only when
 * F ≥ 4(F + k)² (the saddle-node line).
 */
export function uniformStates(F: number, k: number): { u: number; v: number }[] {
  const out = [{ u: 1, v: 0 }]
  const fk = F + k
  const disc = 1 - (4 * fk * fk) / F
  if (disc < 0) return out
  for (const sgn of [1, -1]) {
    const v = ((1 + sgn * Math.sqrt(disc)) * F) / (2 * fk)
    out.push({ u: fk / v, v })
  }
  return out
}

/** The reaction terms alone, (du/dt, dv/dt) in a well-stirred tank. */
export function reaction(u: number, v: number, F: number, k: number): [number, number] {
  const uvv = u * v * v
  return [-uvv + F * (1 - u), uvv - (F + k) * v]
}

/**
 * Growth rate of a small ripple cos(q·x) about a uniform state: the larger real
 * part of the eigenvalues of J − q² diag(Du, Dv), J being the reaction Jacobian.
 * Positive at some q > 0 while negative at q = 0 is Turing's instability.
 */
export function growthRate(st: { u: number; v: number }, q: number, r: Rates): number {
  const { u, v } = st
  const a = -v * v - r.F - r.Du * q * q
  const b = -2 * u * v
  const c = v * v
  const d = 2 * u * v - (r.F + r.k) - r.Dv * q * q
  const tr = a + d
  const det = a * d - b * c
  const disc = tr * tr - 4 * det
  return disc >= 0 ? (tr + Math.sqrt(disc)) / 2 : tr / 2
}

/** Discrete wavenumber q for the 5-point Laplacian: it sees −(4 − 2cos q_x − 2cos q_y). */
export function latticeQ2(qx: number, qy: number): number {
  return 4 - 2 * Math.cos(qx) - 2 * Math.cos(qy)
}

export function mean(a: Float32Array): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i]!
  return s / a.length
}

/** Fraction of cells where the catalyst is above a threshold: how much of the dish is covered. */
export function coverage(f: Field, threshold = 0.2): number {
  let c = 0
  for (let i = 0; i < f.v.length; i++) if (f.v[i]! > threshold) c++
  return c / f.v.length
}

/** Count separate blobs of v > threshold (4-connected, periodic). */
export function countSpots(f: Field, threshold = 0.2): number {
  const { n, v } = f
  const seen = new Uint8Array(n * n)
  const stack: number[] = []
  let count = 0
  for (let s = 0; s < n * n; s++) {
    if (seen[s] || v[s]! <= threshold) continue
    count++
    seen[s] = 1
    stack.push(s)
    while (stack.length) {
      const i = stack.pop()!
      const x = i % n
      const y = (i - x) / n
      const nb = [y * n + ((x + 1) % n), y * n + ((x + n - 1) % n), ((y + 1) % n) * n + x, ((y + n - 1) % n) * n + x]
      for (const j of nb)
        if (!seen[j] && v[j]! > threshold) {
          seen[j] = 1
          stack.push(j)
        }
    }
  }
  return count
}
