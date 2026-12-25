/**
 * Identical particles sharing a ladder of equally spaced single-particle levels, ε = 0, 1, 2, …
 * (energies in units of the spacing, temperature in the same units, k_B = 1). What a state of the
 * gas is depends on the particles:
 *  - fermions: at most one per level (spinless, so the Pauli principle in its plainest form);
 *  - bosons: any number per level, and two particles swapped is the same state;
 *  - classical (distinguishable) particles: any number, and swapping two gives a new state, so an
 *    occupation pattern counts N!/∏nᵢ! times.
 * A Metropolis walk over occupation patterns samples the canonical ensemble (fixed N) for each.
 */

export type Stats = 'fermions' | 'bosons' | 'classical'

export interface Gas {
  stats: Stats
  /** Occupation of each level. */
  n: Int32Array
  N: number
  energy: number
  accepted: number
  tried: number
}

/** The gas at zero temperature: fermions fill the bottom N levels, the others all sit in the lowest. */
export function createGas(levels: number, N: number, stats: Stats): Gas {
  const n = new Int32Array(levels)
  let energy = 0
  if (stats === 'fermions') {
    const m = Math.min(N, levels)
    for (let i = 0; i < m; i++) {
      n[i] = 1
      energy += i
    }
    N = m
  } else n[0] = N
  return { stats, n, N, energy, accepted: 0, tried: 0 }
}

/**
 * Metropolis moves: pick a level and a neighbour (one up or one down) at random, and try to move one
 * particle across. The proposal is symmetric between patterns, so accepting with
 * min(1, w′/w · e^{−ΔE/T}) samples patterns with weight w · e^{−E/T}; w is 1 for fermions and bosons
 * and the number of ways N!/∏nᵢ! for classical particles.
 */
export function sweep(g: Gas, T: number, moves: number, rnd: () => number) {
  const L = g.n.length
  const n = g.n
  for (let k = 0; k < moves; k++) {
    const i = Math.floor(rnd() * L)
    const j = rnd() < 0.5 ? i - 1 : i + 1
    if (j < 0 || j >= L || n[i] === 0) continue
    g.tried++
    if (g.stats === 'fermions' && n[j]! > 0) continue
    const dE = j - i
    let ratio = Math.exp(-dE / T)
    if (g.stats === 'classical') ratio *= n[i]! / (n[j]! + 1)
    if (ratio >= 1 || rnd() < ratio) {
      n[i]!--
      n[j]!++
      g.energy += dE
      g.accepted++
    }
  }
}

/** Mean occupation of a level at energy ε for chemical potential μ, in the grand-canonical ensemble. */
export function occupancy(stats: Stats, eps: number, mu: number, T: number): number {
  const x = (eps - mu) / T
  if (stats === 'fermions') return 1 / (Math.exp(x) + 1)
  if (stats === 'bosons') return 1 / Math.expm1(x)
  return Math.exp(-x)
}

/** The chemical potential that puts N particles on `levels` levels on average (bisection). */
export function chemicalPotential(stats: Stats, levels: number, N: number, T: number): number {
  const total = (mu: number) => {
    let s = 0
    for (let i = 0; i < levels; i++) s += occupancy(stats, i, mu, T)
    return s
  }
  // Bosons need μ below the lowest level; the others can take any μ.
  let lo = -60 * T - levels
  let hi = stats === 'bosons' ? -1e-12 : levels + 60 * T
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2
    if (total(mid) > N) hi = mid
    else lo = mid
  }
  return (lo + hi) / 2
}

/**
 * Exact canonical mean occupations at fixed N, from the standard recursion over the one-particle
 * partition function z(β) = Σ e^{−βεᵢ}:
 *   Z_N = (1/N) Σ_k s^{k+1} z(kβ) Z_{N−k},   ⟨nᵢ⟩ = Σ_k s^{k+1} e^{−kβεᵢ} Z_{N−k} / Z_N,
 * with s = +1 for bosons and −1 for fermions. Classical: ⟨nᵢ⟩ = N e^{−βεᵢ} / z. Only for small N:
 * the fermion sums cancel badly as N grows.
 */
export function canonicalOccupancy(stats: Stats, levels: number, N: number, T: number): number[] {
  const b = 1 / T
  const z = (k: number) => {
    let s = 0
    for (let i = 0; i < levels; i++) s += Math.exp(-k * b * i)
    return s
  }
  if (stats === 'classical') {
    const z1 = z(1)
    return Array.from({ length: levels }, (_, i) => (N * Math.exp(-b * i)) / z1)
  }
  const s = stats === 'bosons' ? 1 : -1
  const Z = [1]
  for (let m = 1; m <= N; m++) {
    let acc = 0
    for (let k = 1; k <= m; k++) acc += s ** (k + 1) * z(k) * Z[m - k]!
    Z.push(acc / m)
  }
  return Array.from({ length: levels }, (_, i) => {
    let acc = 0
    for (let k = 1; k <= N; k++) acc += s ** (k + 1) * Math.exp(-k * b * i) * Z[N - k]!
    return acc / Z[N]!
  })
}
