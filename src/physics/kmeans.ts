/**
 * k-means clustering by Lloyd's algorithm.
 *
 * Given points x_i and k centres c_j, repeat:
 *   1. assign each point to its nearest centre;
 *   2. move each centre to the mean of its points.
 * Each step can only lower the inertia Σ_i |x_i − c_{label(i)}|², so the
 * algorithm always converges, but only to a local minimum that depends on
 * where the centres started. k-means++ seeding (Arthur and Vassilvitskii,
 * 2007) picks starting centres far apart, each with probability ∝ D², the
 * squared distance to the nearest centre already chosen.
 */

import { gaussian, mulberry32 } from '@/lib/random'

export const DATASETS = ['blobs', 'uneven', 'stretched', 'moons', 'uniform'] as const
export type Dataset = (typeof DATASETS)[number]

/** Points as interleaved x, y in roughly [−1, 1]². */
export function makeData(kind: Dataset, n: number, seed: number): Float64Array {
  const rnd = mulberry32(seed)
  const out = new Float64Array(2 * n)
  const put = (i: number, x: number, y: number) => {
    out[2 * i] = x
    out[2 * i + 1] = y
  }
  switch (kind) {
    case 'blobs': {
      const c = [
        [-0.55, 0.45],
        [0.5, 0.5],
        [0.0, -0.5],
        [-0.6, -0.55],
        [0.6, -0.3],
      ]
      for (let i = 0; i < n; i++) {
        const [cx, cy] = c[i % c.length]!
        put(i, cx! + 0.09 * gaussian(rnd), cy! + 0.09 * gaussian(rnd))
      }
      break
    }
    case 'uneven': {
      // One big diffuse cluster and two small tight ones.
      for (let i = 0; i < n; i++) {
        const u = rnd()
        if (u < 0.7) put(i, -0.3 + 0.32 * gaussian(rnd), 0.1 + 0.32 * gaussian(rnd))
        else if (u < 0.85) put(i, 0.7 + 0.06 * gaussian(rnd), 0.6 + 0.06 * gaussian(rnd))
        else put(i, 0.65 + 0.06 * gaussian(rnd), -0.6 + 0.06 * gaussian(rnd))
      }
      break
    }
    case 'stretched': {
      // Three long thin parallel clusters: k-means prefers round ones.
      for (let i = 0; i < n; i++) {
        const row = i % 3
        put(i, -0.9 + 1.8 * rnd(), -0.5 + 0.5 * row + 0.05 * gaussian(rnd))
      }
      break
    }
    case 'moons': {
      for (let i = 0; i < n; i++) {
        const t = Math.PI * rnd()
        if (i % 2) put(i, -0.35 + 0.6 * Math.cos(t) + 0.05 * gaussian(rnd), -0.1 + 0.6 * Math.sin(t) + 0.05 * gaussian(rnd))
        else put(i, 0.35 - 0.6 * Math.cos(t) + 0.05 * gaussian(rnd), 0.1 - 0.6 * Math.sin(t) + 0.05 * gaussian(rnd))
      }
      break
    }
    case 'uniform':
      for (let i = 0; i < n; i++) put(i, -0.95 + 1.9 * rnd(), -0.95 + 1.9 * rnd())
      break
  }
  return out
}

function d2(p: ArrayLike<number>, i: number, c: ArrayLike<number>, j: number): number {
  const dx = p[2 * i]! - c[2 * j]!
  const dy = p[2 * i + 1]! - c[2 * j + 1]!
  return dx * dx + dy * dy
}

/** k distinct points chosen uniformly at random as starting centres. */
export function initRandom(p: Float64Array, k: number, rnd: () => number): Float64Array {
  const n = p.length / 2
  const c = new Float64Array(2 * k)
  const picked = new Set<number>()
  for (let j = 0; j < k; j++) {
    let i = Math.floor(rnd() * n)
    while (picked.has(i) && picked.size < n) i = Math.floor(rnd() * n)
    picked.add(i)
    c[2 * j] = p[2 * i]!
    c[2 * j + 1] = p[2 * i + 1]!
  }
  return c
}

/** k-means++ seeding. */
export function initPlusPlus(p: Float64Array, k: number, rnd: () => number): Float64Array {
  const n = p.length / 2
  const c = new Float64Array(2 * k)
  const first = Math.floor(rnd() * n)
  c[0] = p[2 * first]!
  c[1] = p[2 * first + 1]!
  const D = new Float64Array(n).fill(Infinity)
  for (let j = 1; j < k; j++) {
    let total = 0
    for (let i = 0; i < n; i++) {
      D[i] = Math.min(D[i]!, d2(p, i, c, j - 1))
      total += D[i]!
    }
    let r = rnd() * total
    let pick = n - 1
    for (let i = 0; i < n; i++) {
      r -= D[i]!
      if (r <= 0) {
        pick = i
        break
      }
    }
    c[2 * j] = p[2 * pick]!
    c[2 * j + 1] = p[2 * pick + 1]!
  }
  return c
}

/** Assigns every point to its nearest centre; returns the inertia. */
export function assign(p: Float64Array, c: Float64Array, labels: Int32Array): number {
  const n = p.length / 2
  const k = c.length / 2
  let inertia = 0
  for (let i = 0; i < n; i++) {
    let best = 0
    let bd = Infinity
    for (let j = 0; j < k; j++) {
      const d = d2(p, i, c, j)
      if (d < bd) {
        bd = d
        best = j
      }
    }
    labels[i] = best
    inertia += bd
  }
  return inertia
}

/** Moves each centre to the mean of its points (a centre with none stays put). */
export function update(p: Float64Array, labels: Int32Array, c: Float64Array): void {
  const k = c.length / 2
  const sx = new Float64Array(k)
  const sy = new Float64Array(k)
  const cnt = new Int32Array(k)
  for (let i = 0; i < labels.length; i++) {
    const j = labels[i]!
    sx[j] = sx[j]! + p[2 * i]!
    sy[j] = sy[j]! + p[2 * i + 1]!
    cnt[j]!++
  }
  for (let j = 0; j < k; j++)
    if (cnt[j]) {
      c[2 * j] = sx[j]! / cnt[j]!
      c[2 * j + 1] = sy[j]! / cnt[j]!
    }
}

export interface Result {
  centres: Float64Array
  labels: Int32Array
  inertia: number
  iterations: number
}

/** Runs Lloyd's algorithm from the given centres until assignments stop changing. */
export function lloyd(p: Float64Array, start: Float64Array, maxIter = 300): Result {
  const c = Float64Array.from(start)
  const labels = new Int32Array(p.length / 2).fill(-1)
  const prev = new Int32Array(p.length / 2)
  let inertia = assign(p, c, labels)
  let it = 0
  for (; it < maxIter; it++) {
    prev.set(labels)
    update(p, labels, c)
    inertia = assign(p, c, labels)
    let same = true
    for (let i = 0; i < labels.length; i++)
      if (labels[i] !== prev[i]) {
        same = false
        break
      }
    if (same) break
  }
  return { centres: c, labels, inertia, iterations: it + 1 }
}

/** Lowest inertia over `restarts` k-means++ runs. */
export function bestOf(p: Float64Array, k: number, restarts: number, seed: number): Result {
  const rnd = mulberry32(seed)
  let best: Result | null = null
  for (let r = 0; r < restarts; r++) {
    const res = lloyd(p, initPlusPlus(p, k, rnd))
    if (!best || res.inertia < best.inertia) best = res
  }
  return best!
}
