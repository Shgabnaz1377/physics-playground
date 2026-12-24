/**
 * Two Einstein solids sharing energy. Each solid is N quantum oscillators holding whole quanta of
 * energy ε; the number of ways to spread q quanta over N oscillators is
 *   Ω(N, q) = (q + N − 1)! / (q! (N − 1)!).
 * Let the two solids swap quanta at random and every arrangement of the total is equally likely,
 * so the split that wins is the one with the most arrangements, Ω_A Ω_B. That is where the two
 * temperatures, 1/T = dS/dq with S = k ln Ω, are equal: heat flows from hot to cold simply because
 * there are overwhelmingly more ways for the energy to be shared.
 */

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
]

/** ln Γ(x) for x > 0 (Lanczos, about 15 digits). */
export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x)
  const z = x - 1
  let a = LANCZOS[0]!
  const t = z + 7.5
  for (let i = 1; i < 9; i++) a += LANCZOS[i]! / (z + i)
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a)
}

/** ln Ω(N, q): the entropy S/k of N oscillators holding q quanta. */
export function lnOmega(N: number, q: number): number {
  if (N <= 0) return q === 0 ? 0 : -Infinity
  return lnGamma(q + N) - lnGamma(q + 1) - lnGamma(N)
}

/** Probability of each split, q_A = 0 … q, when every arrangement of the total is equally likely. */
export function splitProbabilities(NA: number, NB: number, q: number): Float64Array {
  const ln = new Float64Array(q + 1)
  let max = -Infinity
  for (let a = 0; a <= q; a++) {
    ln[a] = lnOmega(NA, a) + lnOmega(NB, q - a)
    if (ln[a]! > max) max = ln[a]!
  }
  const out = new Float64Array(q + 1)
  let sum = 0
  for (let a = 0; a <= q; a++) {
    out[a] = Math.exp(ln[a]! - max)
    sum += out[a]!
  }
  for (let a = 0; a <= q; a++) out[a]! /= sum
  return out
}

/** Temperature kT/ε of N oscillators with q quanta, from 1/T = dS/dq (Stirling's form, for many of each). */
export function temperature(N: number, q: number): number {
  return q <= 0 ? 0 : 1 / Math.log(1 + N / q)
}

/** The two solids: quanta per oscillator, A first. */
export interface Solids {
  NA: number
  quanta: Uint16Array
}

/** Solid A of NA oscillators holding qA quanta and solid B of NB holding qB, spread at random within each. */
export function createSolids(NA: number, NB: number, qA: number, qB: number, rnd: () => number): Solids {
  const quanta = new Uint16Array(NA + NB)
  for (let k = 0; k < qA; k++) quanta[Math.floor(rnd() * NA)]!++
  for (let k = 0; k < qB; k++) quanta[NA + Math.floor(rnd() * NB)]!++
  return { NA, quanta }
}

/**
 * Pass quanta at random: pick an oscillator and, if it has a quantum, give it to another picked at
 * random. Moves are as likely forwards as back, so in the long run every arrangement is equally
 * likely. With the solids kept apart, quanta stay on their own side.
 */
export function exchange(s: Solids, steps: number, rnd: () => number, contact = true): void {
  const n = s.quanta.length
  const NA = s.NA
  const NB = n - NA
  for (let k = 0; k < steps; k++) {
    const i = Math.floor(rnd() * n)
    if (s.quanta[i] === 0) continue
    let j: number
    if (contact) j = Math.floor(rnd() * n)
    else j = i < NA ? Math.floor(rnd() * NA) : NA + Math.floor(rnd() * NB)
    s.quanta[i]!--
    s.quanta[j]!++
  }
}

/** Quanta held by solid A. */
export function energyA(s: Solids): number {
  let q = 0
  for (let i = 0; i < s.NA; i++) q += s.quanta[i]!
  return q
}
