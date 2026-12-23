/**
 * The Bak–Tang–Wiesenfeld sandpile, the first model of self-organised
 * criticality.
 *
 * Each cell of an n × n grid holds some grains. A cell with 4 or more topples:
 * it loses 4 grains and each neighbour gains one; grains pushed off the edge
 * are lost. Dropping grains one at a time drives the pile to a critical
 * state in which avalanches of every size occur, with a power-law
 * distribution, and the mean height tends to 17/8 = 2.125.
 *
 * The final state after a drop does not depend on the order of topplings
 * (Dhar's abelian property), which is what lets the stable configurations
 * form a group, with an identity element of striking fractal structure.
 */

export interface Sandpile {
  readonly n: number
  readonly h: Int32Array
  /** Grains lost off the edge, in total. */
  lost: number
}

export function createPile(n: number, fill = 0): Sandpile {
  return { n, h: new Int32Array(n * n).fill(fill), lost: 0 }
}

export function clonePile(s: Sandpile): Sandpile {
  return { n: s.n, h: s.h.slice(), lost: s.lost }
}

export function grains(s: Sandpile): number {
  let t = 0
  for (let i = 0; i < s.h.length; i++) t += s.h[i]!
  return t
}

export interface Avalanche {
  /** Number of topplings. */
  size: number
  /** Number of distinct cells that toppled (counted only when a `toppled` array is passed). */
  area: number
}

/**
 * Topple until stable, using a stack of unstable cells (one toppling at a
 * time, in an arbitrary order). `toppled`, if given, counts topplings per cell.
 */
export function relax(s: Sandpile, seeds?: Iterable<number>, toppled?: Int32Array): Avalanche {
  const { n, h } = s
  const stack: number[] = []
  if (seeds) {
    for (const i of seeds) if (h[i]! >= 4) stack.push(i)
  } else {
    for (let i = 0; i < h.length; i++) if (h[i]! >= 4) stack.push(i)
  }
  let size = 0
  let area = 0
  const touched = toppled ?? new Int32Array(0)
  const mark = toppled !== undefined
  while (stack.length) {
    const i = stack.pop()!
    const v = h[i]!
    if (v < 4) continue
    // Topple as many times as the cell allows in one go.
    const k = v >> 2
    h[i] = v - 4 * k
    size += k
    if (mark) {
      if (touched[i] === 0) area++
      touched[i] = touched[i]! + k
    }
    const x = i % n
    const y = (i - x) / n
    if (x > 0) push(i - 1)
    else s.lost += k
    if (x < n - 1) push(i + 1)
    else s.lost += k
    if (y > 0) push(i - n)
    else s.lost += k
    if (y < n - 1) push(i + n)
    else s.lost += k
    function push(j: number) {
      const before = h[j]!
      h[j] = before + k
      if (before < 4 && before + k >= 4) stack.push(j)
    }
  }
  return { size, area }
}

/** Topple every unstable cell at once, repeatedly (the parallel order). */
export function relaxParallel(s: Sandpile): number {
  const { n, h } = s
  let size = 0
  const add = new Int32Array(h.length)
  for (;;) {
    let any = false
    add.fill(0)
    for (let i = 0; i < h.length; i++) {
      if (h[i]! < 4) continue
      any = true
      const k = h[i]! >> 2
      h[i] = h[i]! - 4 * k
      size += k
      const x = i % n
      const y = (i - x) / n
      if (x > 0) add[i - 1] = add[i - 1]! + k
      else s.lost += k
      if (x < n - 1) add[i + 1] = add[i + 1]! + k
      else s.lost += k
      if (y > 0) add[i - n] = add[i - n]! + k
      else s.lost += k
      if (y < n - 1) add[i + n] = add[i + n]! + k
      else s.lost += k
    }
    if (!any) return size
    for (let i = 0; i < h.length; i++) h[i] = h[i]! + add[i]!
  }
}

/** Drop one grain at cell i and relax. */
export function drop(s: Sandpile, i: number, toppled?: Int32Array): Avalanche {
  s.h[i] = s.h[i]! + 1
  return relax(s, [i], toppled)
}

/** Sum of two configurations, stabilised (the sandpile group operation). */
export function add(a: Sandpile, b: Sandpile): Sandpile {
  const c = clonePile(a)
  for (let i = 0; i < c.h.length; i++) c.h[i] = c.h[i]! + b.h[i]!
  c.lost = 0
  relax(c)
  return c
}

/**
 * The identity of the sandpile group on an n × n grid: e = (6 − (6)°)°,
 * where 6 is the configuration with 6 grains everywhere and ° means
 * stabilise.
 */
export function identity(n: number): Sandpile {
  const six = createPile(n, 6)
  relax(six)
  const e = createPile(n)
  for (let i = 0; i < e.h.length; i++) e.h[i] = 6 - six.h[i]!
  relax(e)
  e.lost = 0
  return e
}

/** Logarithmically binned histogram of avalanche sizes, and a least-squares slope of log P against log s. */
export function powerLawFit(sizes: ArrayLike<number>, minSize = 1, bins = 16): { centers: number[]; density: number[]; slope: number } {
  let max = 1
  for (let i = 0; i < sizes.length; i++) max = Math.max(max, sizes[i]!)
  const lo = Math.log(minSize)
  const hi = Math.log(max + 1)
  const w = (hi - lo) / bins
  const counts = new Array(bins).fill(0) as number[]
  let total = 0
  for (let i = 0; i < sizes.length; i++) {
    const s = sizes[i]!
    if (s < minSize) continue
    const b = Math.min(bins - 1, Math.floor((Math.log(s) - lo) / w))
    counts[b]!++
    total++
  }
  const centers: number[] = []
  const density: number[] = []
  for (let b = 0; b < bins; b++) {
    const a = Math.exp(lo + b * w)
    const z = Math.exp(lo + (b + 1) * w)
    centers.push(Math.sqrt(a * z))
    density.push(total ? counts[b]! / total / (z - a) : 0)
  }
  // Fit over the bins with enough counts, skipping the cut-off at the largest sizes.
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  let m = 0
  for (let b = 0; b < bins; b++) {
    if (counts[b]! < 20) continue
    const x = Math.log(centers[b]!)
    const y = Math.log(density[b]!)
    sx += x
    sy += y
    sxx += x * x
    sxy += x * y
    m++
  }
  const slope = m >= 3 ? (m * sxy - sx * sy) / (m * sxx - sx * sx) : NaN
  return { centers, density, slope }
}

/**
 * Relaxation that can be paused and resumed, so a large pile can be shown
 * toppling frame by frame. The result is the same as `relax` (abelian).
 */
export class Relaxer {
  private readonly stack: number[] = []
  topplings = 0

  constructor(readonly s: Sandpile) {
    for (let i = 0; i < s.h.length; i++) if (s.h[i]! >= 4) this.stack.push(i)
  }

  /** Mark a cell that may have become unstable. */
  seed(i: number): void {
    if (this.s.h[i]! >= 4) this.stack.push(i)
  }

  get done(): boolean {
    return this.stack.length === 0
  }

  /** Topple until stable or until `budget` cells have been processed; returns true when stable. */
  run(budget: number, toppled?: Int32Array): boolean {
    const { n, h } = this.s
    const stack = this.stack
    const s = this.s
    while (stack.length && budget-- > 0) {
      const i = stack.pop()!
      const v = h[i]!
      if (v < 4) continue
      const k = v >> 2
      h[i] = v - 4 * k
      this.topplings += k
      if (toppled) toppled[i] = toppled[i]! + k
      const x = i % n
      const y = (i - x) / n
      if (x > 0) bump(i - 1)
      else s.lost += k
      if (x < n - 1) bump(i + 1)
      else s.lost += k
      if (y > 0) bump(i - n)
      else s.lost += k
      if (y < n - 1) bump(i + n)
      else s.lost += k
      function bump(j: number) {
        const before = h[j]!
        h[j] = before + k
        if (before < 4 && before + k >= 4) stack.push(j)
      }
    }
    return stack.length === 0
  }
}
