/**
 * Bell's theorem with pairs of spin-½ particles in the singlet state.
 *
 * Alice measures her particle's spin along the angle a, Bob his along b
 * (angles in the plane, radians). Each gets +1 or −1. Two sources:
 *
 *  - quantum: the singlet. Each side alone sees ±1 with probability ½, and
 *    the correlation is E(a, b) = ⟨AB⟩ = −cos(a − b);
 *  - local hidden variables: each pair carries a hidden angle λ, uniform on
 *    the circle, and each side answers from λ and its own setting only:
 *    A = sign cos(a − λ), B = −sign cos(b − λ). Its correlation is the
 *    straight-line E = −1 + 2|a − b|/π (for |a − b| ≤ π).
 *
 * CHSH combination: S = E(a, b) − E(a, b′) + E(a′, b) + E(a′, b′). Any local
 * hidden-variable theory obeys |S| ≤ 2; quantum mechanics reaches 2√2.
 */

export type Source = 'quantum' | 'hidden'

export interface Outcome {
  A: 1 | -1
  B: 1 | -1
}

/** One pair from the source, measured at angles a (Alice) and b (Bob). */
export function measurePair(source: Source, a: number, b: number, rnd: () => number): Outcome {
  if (source === 'quantum') {
    const A: 1 | -1 = rnd() < 0.5 ? 1 : -1
    // Singlet: opposite results with probability cos²((a − b)/2).
    const opposite = rnd() < Math.cos((a - b) / 2) ** 2
    return { A, B: opposite ? (-A as 1 | -1) : A }
  }
  const lambda = 2 * Math.PI * rnd()
  const A: 1 | -1 = Math.cos(a - lambda) >= 0 ? 1 : -1
  const B: 1 | -1 = Math.cos(b - lambda) >= 0 ? -1 : 1
  return { A, B }
}

/** Wraps an angle difference into [0, π]. */
function sep(a: number, b: number): number {
  let d = Math.abs(a - b) % (2 * Math.PI)
  if (d > Math.PI) d = 2 * Math.PI - d
  return d
}

/** The exact correlation ⟨AB⟩ for each source. */
export function correlation(source: Source, a: number, b: number): number {
  return source === 'quantum' ? -Math.cos(a - b) : -1 + (2 * sep(a, b)) / Math.PI
}

export function chsh(Eab: number, Eab2: number, Ea2b: number, Ea2b2: number): number {
  return Eab - Eab2 + Ea2b + Ea2b2
}

export function exactS(source: Source, a: number, a2: number, b: number, b2: number): number {
  const E = (x: number, y: number) => correlation(source, x, y)
  return chsh(E(a, b), E(a, b2), E(a2, b), E(a2, b2))
}

/** Running tallies for the four setting pairs (a or a′) × (b or b′). */
export class Tally {
  /** n[i][j] pairs and s[i][j] = Σ AB, with i = 0 for a, 1 for a′; j likewise for b. */
  readonly n = [
    [0, 0],
    [0, 0],
  ]
  readonly s = [
    [0, 0],
    [0, 0],
  ]
  /** Alice's +1 count per own setting and per Bob's setting, for the no-signalling check. */
  readonly aliceUp = [
    [0, 0],
    [0, 0],
  ]

  add(i: 0 | 1, j: 0 | 1, o: Outcome): void {
    this.n[i]![j]!++
    this.s[i]![j]! += o.A * o.B
    if (o.A === 1) this.aliceUp[i]![j]!++
  }

  E(i: 0 | 1, j: 0 | 1): number {
    const n = this.n[i]![j]!
    return n ? this.s[i]![j]! / n : NaN
  }

  get total(): number {
    return this.n[0]![0]! + this.n[0]![1]! + this.n[1]![0]! + this.n[1]![1]!
  }

  S(): number {
    return chsh(this.E(0, 0), this.E(0, 1), this.E(1, 0), this.E(1, 1))
  }

  /** Standard error of S: each E has variance (1 − E²)/n. */
  SError(): number {
    let v = 0
    for (const i of [0, 1] as const)
      for (const j of [0, 1] as const) {
        const n = this.n[i]![j]!
        if (!n) return NaN
        const e = this.E(i, j)
        v += (1 - e * e) / n
      }
    return Math.sqrt(v)
  }
}

/**
 * Runs `pairs` pairs with each side picking its setting at random for each
 * pair, as in a real Bell test, and returns the tally.
 */
export function runBellTest(
  source: Source,
  settings: { a: number; a2: number; b: number; b2: number },
  pairs: number,
  rnd: () => number,
  into = new Tally(),
): Tally {
  for (let k = 0; k < pairs; k++) {
    const i = rnd() < 0.5 ? 0 : 1
    const j = rnd() < 0.5 ? 0 : 1
    const o = measurePair(source, i ? settings.a2 : settings.a, j ? settings.b2 : settings.b, rnd)
    into.add(i, j, o)
  }
  return into
}
