/**
 * The Nagel–Schreckenberg traffic model: cars on a single-lane ring road of
 * L cells, each with an integer speed 0..vmax. Every time step, in parallel:
 *
 *   1. accelerate:  v ← min(v + 1, vmax)
 *   2. keep a gap:  v ← min(v, gap to the car ahead)
 *   3. dawdle:      with probability p, v ← max(v − 1, 0)
 *   4. move:        x ← x + v
 *
 * With p = 0 traffic is deterministic and the flow is exactly
 * J = min(ρ·vmax, 1 − ρ) once settled. Any p > 0 makes jams appear out of
 * nowhere and drift backwards against the traffic.
 */

import { mulberry32 } from '@/lib/random'

export interface Road {
  readonly L: number
  readonly vmax: number
  /** Positions, sorted around the ring in driving order. */
  x: Int32Array
  v: Int32Array
  /** Per-car top speed (to model one slow vehicle). */
  cap: Int32Array
  t: number
  /** Cars passing cell 0 since the start (for measuring flow). */
  passed: number
  rnd: () => number
}

export function createRoad(L: number, cars: number, vmax: number, seed = 1, start: 'even' | 'jam' = 'even'): Road {
  const n = Math.max(0, Math.min(L, Math.round(cars)))
  const x = new Int32Array(n)
  for (let i = 0; i < n; i++) x[i] = start === 'jam' ? i : Math.floor((i * L) / n)
  return { L, vmax, x, v: new Int32Array(n), cap: new Int32Array(n).fill(vmax), t: 0, passed: 0, rnd: mulberry32(seed) }
}

/** One parallel update. */
export function stepRoad(r: Road, p: number): void {
  const { L, x, v, cap } = r
  const n = x.length
  if (n === 0) {
    r.t++
    return
  }
  for (let i = 0; i < n; i++) {
    const ahead = x[(i + 1) % n]!
    const gap = n === 1 ? L - 1 : (ahead - x[i]! - 1 + L) % L
    let s = Math.min(v[i]! + 1, cap[i]!)
    s = Math.min(s, gap)
    if (s > 0 && r.rnd() < p) s--
    v[i] = s
  }
  for (let i = 0; i < n; i++) {
    const nx = x[i]! + v[i]!
    if (nx >= L) r.passed++
    x[i] = nx % L
  }
  // Keep the arrays in driving order: the car that wrapped past cell 0 is now first.
  let k = 0
  for (let i = 1; i < n; i++) if (x[i]! < x[k]!) k = i
  if (k !== 0) {
    rotate(x, k)
    rotate(v, k)
    rotate(cap, k)
  }
  r.t++
}

function rotate(a: Int32Array, k: number) {
  const b = a.slice()
  for (let i = 0; i < a.length; i++) a[i] = b[(i + k) % a.length]!
}

/** Density ρ = N/L and mean speed; flow J = ρ·⟨v⟩ (cars per cell per step). */
export function measure(r: Road): { density: number; meanSpeed: number; flow: number; stopped: number } {
  const n = r.x.length
  let s = 0
  let z = 0
  for (let i = 0; i < n; i++) {
    s += r.v[i]!
    if (r.v[i] === 0) z++
  }
  const meanSpeed = n ? s / n : 0
  return { density: n / r.L, meanSpeed, flow: (n / r.L) * meanSpeed, stopped: n ? z / n : 0 }
}

/** The deterministic (p = 0) fundamental diagram. */
export function deterministicFlow(density: number, vmax: number): number {
  return Math.min(density * vmax, 1 - density)
}

/** Time-averaged flow after a warm-up, from many steps. */
export function averageFlow(L: number, density: number, vmax: number, p: number, warm = 1000, steps = 3000, seed = 1): number {
  const r = createRoad(L, density * L, vmax, seed)
  for (let k = 0; k < warm; k++) stepRoad(r, p)
  let J = 0
  for (let k = 0; k < steps; k++) {
    stepRoad(r, p)
    J += measure(r).flow
  }
  return J / steps
}

/** Occupancy of each cell (−1 empty, else the car's speed), for space–time pictures. */
export function occupancy(r: Road, out: Int8Array): void {
  out.fill(-1)
  for (let i = 0; i < r.x.length; i++) out[r.x[i]!] = r.v[i]!
}
