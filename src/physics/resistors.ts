/**
 * A square grid of equal resistors (1 Ω each), with some bonds possibly cut. One amp is fed in at
 * node A and taken out at node B; Kirchhoff's laws make the node voltages solve the discrete
 * Laplace equation Σ_neighbours (V_j − V_i) = −I_i, which is solved by conjugate gradients with
 * B held at 0 V. The voltage at A is then the resistance between A and B, in ohms.
 */
import { mulberry32 } from '@/lib/random'

export interface Grid {
  n: number
  /** Horizontal bond from (x, y) to (x+1, y): index y·(n−1) + x. 1 present, 0 cut. */
  h: Uint8Array
  /** Vertical bond from (x, y) to (x, y+1): index y·n + x. */
  v: Uint8Array
}

/** An n × n grid with each bond cut independently with probability `cut`. */
export function createGrid(n: number, cut: number, seed: number): Grid {
  const rnd = mulberry32(seed)
  const h = new Uint8Array(n * (n - 1))
  const v = new Uint8Array(n * (n - 1))
  for (let i = 0; i < h.length; i++) h[i] = rnd() < cut ? 0 : 1
  for (let i = 0; i < v.length; i++) v[i] = rnd() < cut ? 0 : 1
  return { n, h, v }
}

/** Calls f(neighbour, conductance) for each present bond of node i. */
function eachBond(g: Grid, i: number, f: (j: number) => void) {
  const n = g.n
  const x = i % n
  const y = (i - x) / n
  if (x > 0 && g.h[y * (n - 1) + x - 1]) f(i - 1)
  if (x < n - 1 && g.h[y * (n - 1) + x]) f(i + 1)
  if (y > 0 && g.v[(y - 1) * n + x]) f(i - n)
  if (y < n - 1 && g.v[y * n + x]) f(i + n)
}

export interface Solution {
  /** Node voltages; NaN where a node is cut off from B. */
  V: Float64Array
  /** Resistance between A and B (Infinity if they are not connected). */
  R: number
  iterations: number
}

export function solve(g: Grid, A: number, B: number, tol = 1e-10): Solution {
  const N = g.n * g.n
  const V = new Float64Array(N).fill(NaN)
  // The nodes joined to B: the only ones whose voltage is fixed by the circuit.
  const inComp = new Uint8Array(N)
  const queue = [B]
  inComp[B] = 1
  for (let q = 0; q < queue.length; q++) {
    eachBond(g, queue[q]!, (j) => {
      if (!inComp[j]) {
        inComp[j] = 1
        queue.push(j)
      }
    })
  }
  if (A === B) {
    V[B] = 0
    return { V, R: 0, iterations: 0 }
  }
  if (!inComp[A]) {
    for (const i of queue) V[i] = 0
    return { V, R: Infinity, iterations: 0 }
  }
  // Conjugate gradients on L V = b over the component, B pinned at 0.
  const x = new Float64Array(N)
  const r = new Float64Array(N)
  const d = new Float64Array(N)
  const Ad = new Float64Array(N)
  r[A] = 1
  d[A] = 1
  let rr = 1
  const apply = (src: Float64Array, out: Float64Array) => {
    for (const i of queue) {
      if (i === B) {
        out[i] = 0
        continue
      }
      let s = 0
      let deg = 0
      eachBond(g, i, (j) => {
        deg++
        if (j !== B) s += src[j]!
      })
      out[i] = deg * src[i]! - s
    }
  }
  let it = 0
  const max = 20 * N
  while (rr > tol * tol && it < max) {
    apply(d, Ad)
    let dAd = 0
    for (const i of queue) dAd += d[i]! * Ad[i]!
    const alpha = rr / dAd
    let rr2 = 0
    for (const i of queue) {
      x[i]! += alpha * d[i]!
      r[i]! -= alpha * Ad[i]!
      rr2 += r[i]! * r[i]!
    }
    const beta = rr2 / rr
    rr = rr2
    for (const i of queue) d[i] = r[i]! + beta * d[i]!
    it++
  }
  for (const i of queue) V[i] = x[i]!
  V[B] = 0
  return { V, R: x[A]!, iterations: it }
}

/** Current through the bond from i to j (positive from i to j), 1 Ω per bond. */
export const bondCurrent = (V: Float64Array, i: number, j: number) => V[i]! - V[j]!

/** The resistance between two nodes of the infinite grid, for the cases with closed forms. */
export const INFINITE_GRID = {
  neighbour: 0.5,
  diagonal: 2 / Math.PI,
  twoAlong: 2 - 4 / Math.PI,
}
