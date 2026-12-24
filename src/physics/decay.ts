/**
 * Radioactive decay: single species and a two-step chain A → B → C (C stable).
 * Times in seconds; half-lives T, decay constants λ = ln 2 / T.
 */

export function lambda(halfLife: number): number {
  return Math.LN2 / halfLife
}

/** Bateman's solution for the chain, starting from N0 of A. */
export function bateman(N0: number, l1: number, l2: number, t: number): [number, number, number] {
  const a = N0 * Math.exp(-l1 * t)
  let b: number
  if (Math.abs(l2 - l1) < 1e-9 * Math.max(l1, l2)) b = N0 * l1 * t * Math.exp(-l1 * t)
  else b = ((N0 * l1) / (l2 - l1)) * (Math.exp(-l1 * t) - Math.exp(-l2 * t))
  return [a, b, N0 - a - b]
}

/** When the daughter population peaks. */
export function daughterPeak(l1: number, l2: number): number {
  if (Math.abs(l2 - l1) < 1e-12) return 1 / l1
  return Math.log(l2 / l1) / (l2 - l1)
}

/**
 * One Monte Carlo step: each nucleus decays with probability 1 − e^(−λ dt),
 * independently and with no memory of its age. species: 0 = A, 1 = B, 2 = C.
 * Returns the number of decays of A and of B.
 */
export function stepNuclei(
  species: Uint8Array,
  l1: number,
  l2: number,
  dt: number,
  rnd: () => number,
  chain: boolean,
): [number, number] {
  const p1 = 1 - Math.exp(-l1 * dt)
  const p2 = 1 - Math.exp(-l2 * dt)
  let d1 = 0
  let d2 = 0
  for (let i = 0; i < species.length; i++) {
    const s = species[i]!
    if (s === 0) {
      if (rnd() < p1) {
        species[i] = chain ? 1 : 2
        d1++
      }
    } else if (s === 1 && rnd() < p2) {
      species[i] = 2
      d2++
    }
  }
  return [d1, d2]
}

export function count(species: Uint8Array): [number, number, number] {
  const c: [number, number, number] = [0, 0, 0]
  for (let i = 0; i < species.length; i++) c[species[i]!]++
  return c
}
