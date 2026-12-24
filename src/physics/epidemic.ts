/**
 * SIR epidemics: the mean-field equations and an agent model on a grid.
 *
 * Mean field (everyone meets everyone), with s, i, r fractions of the population:
 *   ds/dt = −β s i,   di/dt = β s i − γ i,   dr/dt = γ i,   R0 = β / γ.
 *
 * Agent model: one person per cell of an n × n torus. Each day every infectious
 * person makes `contacts` contacts; each one is someone in the 5 × 5 block around
 * them (24 neighbours), or with
 * probability `mixing` a random person anywhere. A contact with a susceptible
 * infects with probability p, and each infectious person recovers with
 * probability γ a day. With p = R0 γ / contacts, R0 matches the mean field when
 * mixing is complete.
 */

export interface Sir {
  s: number
  i: number
  r: number
}

/** One RK4 step of the mean-field SIR equations. */
export function sirStep(x: Sir, beta: number, gamma: number, dt: number): Sir {
  const f = (s: number, i: number) => [-beta * s * i, beta * s * i - gamma * i] as const
  const [a1, b1] = f(x.s, x.i)
  const [a2, b2] = f(x.s + (dt / 2) * a1, x.i + (dt / 2) * b1)
  const [a3, b3] = f(x.s + (dt / 2) * a2, x.i + (dt / 2) * b2)
  const [a4, b4] = f(x.s + dt * a3, x.i + dt * b3)
  const s = x.s + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4)
  const i = x.i + (dt / 6) * (b1 + 2 * b2 + 2 * b3 + b4)
  return { s, i, r: 1 - s - i }
}

/** Integrate the mean field for `days`, returning one state per day (index 0 is the start). */
export function sirCurve(start: Sir, R0: number, gamma: number, days: number, substeps = 8): Sir[] {
  const out = [start]
  let x = start
  for (let d = 0; d < days; d++) {
    for (let k = 0; k < substeps; k++) x = sirStep(x, R0 * gamma, gamma, 1 / substeps)
    out.push(x)
  }
  return out
}

/**
 * Fraction of the susceptibles eventually infected when a tiny seed starts an
 * epidemic among a fraction s0 of susceptible people: the root z > 0 of
 * z = 1 − exp(−R0 s0 z). Zero when R0 s0 ≤ 1.
 */
export function finalSize(R0: number, s0 = 1): number {
  const R = R0 * s0
  if (R <= 1) return 0
  let z = 1 - 1 / (2 * R)
  for (let it = 0; it < 100; it++) {
    const g = z - 1 + Math.exp(-R * z)
    const dg = 1 - R * Math.exp(-R * z)
    const nz = z - g / dg
    if (Math.abs(nz - z) < 1e-14) return nz
    z = nz
  }
  return z
}

/** Fraction that must be immune before an outbreak shrinks from the start. */
export const herdThreshold = (R0: number) => Math.max(0, 1 - 1 / R0)

/** Peak fraction infectious at once, from a tiny seed in a fully susceptible population. */
export const peakInfected = (R0: number) => (R0 <= 1 ? 0 : 1 - (1 + Math.log(R0)) / R0)

export const enum State {
  S = 0,
  I = 1,
  R = 2,
  V = 3,
}

export interface Outbreak {
  n: number
  state: Uint8Array
  /** Day each person was infected, or −1. */
  infectedOn: Int32Array
  day: number
  /** Running counts. */
  counts: [number, number, number, number]
  /** Infectious people, as cell indices. */
  active: number[]
}

export interface OutbreakRates {
  R0: number
  /** Recovery probability per day (mean infectious time 1/γ days). */
  gamma: number
  /** Fraction of contacts made with a random person anywhere instead of a neighbour. */
  mixing: number
  contacts: number
}

export function createOutbreak(n: number, vaccinated: number, rnd: () => number): Outbreak {
  const state = new Uint8Array(n * n)
  let v = 0
  for (let k = 0; k < state.length; k++)
    if (rnd() < vaccinated) {
      state[k] = State.V
      v++
    }
  return { n, state, infectedOn: new Int32Array(n * n).fill(-1), day: 0, counts: [n * n - v, 0, 0, v], active: [] }
}

/** Infect a susceptible person; returns whether it took. */
export function infect(o: Outbreak, cell: number): boolean {
  if (o.state[cell] !== State.S) return false
  o.state[cell] = State.I
  o.infectedOn[cell] = o.day
  o.counts[State.S]--
  o.counts[State.I]++
  o.active.push(cell)
  return true
}

/** Seed `count` random susceptibles (or as many as there are). */
export function seedOutbreak(o: Outbreak, count: number, rnd: () => number) {
  let tries = 0
  let done = 0
  while (done < count && tries++ < 100 * count + 1000) if (infect(o, Math.floor(rnd() * o.state.length))) done++
}

/**
 * Advance one day. Infections made today become infectious tomorrow, so the
 * result doesn't depend on the order people are visited in.
 */
export function stepOutbreak(o: Outbreak, r: OutbreakRates, rnd: () => number) {
  const n = o.n
  const N = n * n
  const p = Math.min(1, (r.R0 * r.gamma) / r.contacts)
  const today = o.active
  const next: number[] = []
  const fresh: number[] = []
  for (const c of today) {
    const x = c % n
    const y = (c - x) / n
    for (let k = 0; k < r.contacts; k++) {
      let t: number
      if (rnd() < r.mixing) t = Math.floor(rnd() * N)
      else {
        // A random cell of the 5 × 5 block around this person, excluding themselves.
        const d = Math.floor(rnd() * 24)
        const idx = d < 12 ? d : d + 1
        const dx = (idx % 5) - 2
        const dy = Math.floor(idx / 5) - 2
        t = ((y + dy + n) % n) * n + ((x + dx + n) % n)
      }
      if (o.state[t] === State.S && rnd() < p) {
        o.state[t] = State.I
        o.infectedOn[t] = o.day + 1
        o.counts[State.S]--
        o.counts[State.I]++
        fresh.push(t)
      }
    }
    if (rnd() < r.gamma) {
      o.state[c] = State.R
      o.counts[State.I]--
      o.counts[State.R]++
    } else next.push(c)
  }
  for (const t of fresh) next.push(t)
  o.active = next
  o.day++
}

/** Fraction of the population ever infected so far (infectious now or recovered). */
export function attackRate(o: Outbreak): number {
  return (o.counts[State.I] + o.counts[State.R]) / o.state.length
}

/** Run to the end (no one infectious) and return the attack rate among the unvaccinated. */
export function runToEnd(o: Outbreak, r: OutbreakRates, rnd: () => number, maxDays = 5000): number {
  const unvacc = o.state.length - o.counts[State.V]
  while (o.active.length && o.day < maxDays) stepOutbreak(o, r, rnd)
  return unvacc ? (o.counts[State.I] + o.counts[State.R]) / unvacc : 0
}
