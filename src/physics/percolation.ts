/**
 * Site percolation on an L × L lattice.
 *
 * Every site gets a fixed random number u_i, and a site is occupied when u_i < p. Raising p
 * therefore only ever adds sites, so one picture evolves smoothly with p. Occupied neighbours
 * form clusters, found with union–find. In an infinite lattice an infinite cluster appears
 * exactly at the threshold p_c: 0.592746… for sites on the square lattice (known only
 * numerically) and exactly ½ on the triangular lattice (by its self-matching symmetry).
 *
 * The Newman–Ziff algorithm adds sites one at a time in random order and merges clusters as it
 * goes, so a single sweep gives the spanning threshold of one sample in O(N α(N)).
 */

export type Lattice = 'square' | 'triangular'

export const P_C: Record<Lattice, number> = { square: 0.592746, triangular: 0.5 }

/**
 * Neighbour offsets. The triangular lattice is drawn as a square grid with rows shifted by half a
 * cell, which adds the two diagonal neighbours (x+1, y−1) and (x−1, y+1).
 */
function neighbours(lattice: Lattice): [number, number][] {
  const sq: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
  return lattice === 'square' ? sq : [...sq, [1, -1], [-1, 1]]
}

/** Union–find with path halving and union by size. */
export class DisjointSets {
  parent: Int32Array
  size: Int32Array
  constructor(n: number) {
    this.parent = new Int32Array(n)
    this.size = new Int32Array(n).fill(1)
    for (let i = 0; i < n; i++) this.parent[i] = i
  }
  find(i: number): number {
    const p = this.parent
    while (p[i] !== i) {
      p[i] = p[p[i]!]!
      i = p[i]!
    }
    return i
  }
  /** Merges the sets of a and b; returns the root of the merged set. */
  union(a: number, b: number): number {
    let ra = this.find(a)
    let rb = this.find(b)
    if (ra === rb) return ra
    if (this.size[ra]! < this.size[rb]!) [ra, rb] = [rb, ra]
    this.parent[rb] = ra
    this.size[ra]! += this.size[rb]!
    return ra
  }
}

export interface Clusters {
  /** Root label of each occupied site, −1 for empty sites. */
  label: Int32Array
  /** Size of the cluster of each root (indexed by root). */
  sizeOf: (root: number) => number
  count: number
  occupied: number
  largestRoot: number
  largest: number
  /** Root of a cluster touching both the top and bottom rows, or −1. */
  spanningRoot: number
}

/** Labels the clusters of the sites with u < p. */
export function clusters(u: Float64Array, L: number, p: number, lattice: Lattice): Clusters {
  const n = L * L
  const ds = new DisjointSets(n)
  const occ = new Uint8Array(n)
  for (let i = 0; i < n; i++) occ[i] = u[i]! < p ? 1 : 0
  const nb = neighbours(lattice)
  for (let y = 0; y < L; y++) {
    for (let x = 0; x < L; x++) {
      const i = y * L + x
      if (!occ[i]) continue
      for (const [dx, dy] of nb) {
        // Each bond once: only look forwards.
        if (dy < 0 || (dy === 0 && dx < 0)) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= L || ny < 0 || ny >= L) continue
        const j = ny * L + nx
        if (occ[j]) ds.union(i, j)
      }
    }
  }
  const label = new Int32Array(n).fill(-1)
  let count = 0
  let occupied = 0
  let largest = 0
  let largestRoot = -1
  for (let i = 0; i < n; i++) {
    if (!occ[i]) continue
    occupied++
    const r = ds.find(i)
    label[i] = r
    if (r === i) count++
    if (ds.size[r]! > largest) {
      largest = ds.size[r]!
      largestRoot = r
    }
  }
  const top = new Set<number>()
  for (let x = 0; x < L; x++) if (label[x]! >= 0) top.add(label[x]!)
  let spanningRoot = -1
  for (let x = 0; x < L && spanningRoot < 0; x++) {
    const r = label[(L - 1) * L + x]!
    if (r >= 0 && top.has(r)) spanningRoot = r
  }
  return { label, sizeOf: (r) => ds.size[r]!, count, occupied, largestRoot, largest, spanningRoot }
}

/** Fresh random field u_i for an L × L lattice. */
export function randomField(L: number, rand: () => number): Float64Array {
  const u = new Float64Array(L * L)
  for (let i = 0; i < u.length; i++) u[i] = rand()
  return u
}

/**
 * Newman–Ziff sweep: occupies sites in random order until a cluster joins the top and bottom rows.
 * Returns the fraction of sites occupied at that moment, one sample of the spanning threshold.
 */
export function spanningThreshold(L: number, lattice: Lattice, rand: () => number): number {
  const n = L * L
  // Two virtual nodes, joined to every site of the top and bottom rows.
  const TOP = n
  const BOTTOM = n + 1
  const ds = new DisjointSets(n + 2)
  const occ = new Uint8Array(n)
  const order = new Int32Array(n)
  for (let i = 0; i < n; i++) order[i] = i
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const t = order[i]!
    order[i] = order[j]!
    order[j] = t
  }
  const nb = neighbours(lattice)
  for (let k = 0; k < n; k++) {
    const i = order[k]!
    occ[i] = 1
    const x = i % L
    const y = (i - x) / L
    if (y === 0) ds.union(i, TOP)
    if (y === L - 1) ds.union(i, BOTTOM)
    for (const [dx, dy] of nb) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || nx >= L || ny < 0 || ny >= L) continue
      const j = ny * L + nx
      if (occ[j]) ds.union(i, j)
    }
    if (ds.find(TOP) === ds.find(BOTTOM)) return (k + 1) / n
  }
  return 1
}

/** Sizes of all clusters except the largest, for the mean cluster size χ = Σ s² / Σ s. */
export function meanClusterSize(c: Clusters): number {
  let s1 = 0
  let s2 = 0
  const seen = new Set<number>()
  for (let i = 0; i < c.label.length; i++) {
    const r = c.label[i]!
    if (r < 0 || r === c.largestRoot || seen.has(r)) continue
    seen.add(r)
    const s = c.sizeOf(r)
    s1 += s
    s2 += s * s
  }
  return s1 ? s2 / s1 : 0
}
