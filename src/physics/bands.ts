/**
 * Electrons in a one-dimensional crystal: the Kronig–Penney model.
 *
 * The potential repeats every a = 1: a well of width a − b at V = 0, then a
 * barrier of width b and height V0. Units ħ = m = 1, so a free electron has
 * E = k²/2.
 *
 * Across one period the pair (ψ, ψ') is multiplied by a real 2 × 2 transfer
 * matrix M with det M = 1. Bloch's theorem asks for ψ(x + a) = e^{ika} ψ(x),
 * i.e. an eigenvalue e^{ika} of M, which exists for real k exactly when
 *
 *   D(E) = ½ tr M(E) = cos(ka)  lies in [−1, 1].
 *
 * Energies where |D| > 1 have no travelling solution: the band gaps.
 */

export const A = 1

export interface Lattice {
  /** Barrier height. */
  V0: number
  /** Barrier width (0 < b < a). */
  b: number
}

type M2 = [number, number, number, number]

/** Transfer matrix of a flat region of potential V and width d at energy E. */
export function regionMatrix(E: number, V: number, d: number): M2 {
  const e = 2 * (E - V)
  if (Math.abs(e) < 1e-14) return [1, d, 0, 1]
  if (e > 0) {
    const q = Math.sqrt(e)
    const c = Math.cos(q * d)
    const s = Math.sin(q * d)
    return [c, s / q, -q * s, c]
  }
  const k = Math.sqrt(-e)
  const c = Math.cosh(k * d)
  const s = Math.sinh(k * d)
  return [c, s / k, k * s, c]
}

function mul(p: M2, q: M2): M2 {
  return [p[0] * q[0] + p[1] * q[2], p[0] * q[1] + p[1] * q[3], p[2] * q[0] + p[3] * q[2], p[2] * q[1] + p[3] * q[3]]
}

/** One full period: the well first (from x = 0), then the barrier. */
export function cellMatrix(l: Lattice, E: number): M2 {
  return mul(regionMatrix(E, l.V0, l.b), regionMatrix(E, 0, A - l.b))
}

/** D(E) = ½ tr M. */
export function blochD(l: Lattice, E: number): number {
  const m = cellMatrix(l, E)
  return 0.5 * (m[0] + m[3])
}

/** Crystal momentum k in [0, π] for an allowed energy, NaN in a gap. */
export function blochK(l: Lattice, E: number): number {
  const d = blochD(l, E)
  return Math.abs(d) <= 1 ? Math.acos(d) / A : NaN
}

export interface Band {
  lo: number
  hi: number
}

/** 0 below the allowed strip (D < −1), 1 inside it, 2 above it (D > 1). */
function strip(l: Lattice, E: number): number {
  const d = blochD(l, E)
  return d < -1 ? 0 : d > 1 ? 2 : 1
}

/**
 * Energy bands up to Emax. Every scan step whose ends fall in different
 * strips is bisected, so bands far narrower than the step are still found.
 * A band that touches the next one (no barrier: D just grazes ±1) is split
 * at the touching point, so bands are always counted one per Brillouin zone.
 */
export function bands(l: Lattice, Emax: number, scan = 4000): Band[] {
  const Emin = Math.min(0, l.V0) + 1e-9
  // Transitions between strips, as [energy, strip before, strip after].
  const marks: [number, number, number][] = []
  const refine = (a: number, sa: number, b: number, sb: number): void => {
    if (sa === sb) return
    if (b - a < 1e-12 * Math.max(1, b)) {
      marks.push([0.5 * (a + b), sa, sb])
      return
    }
    const m = 0.5 * (a + b)
    const sm = strip(l, m)
    refine(a, sa, m, sm)
    refine(m, sm, b, sb)
  }
  const h = (Emax - Emin) / scan
  let prev = strip(l, Emin)
  let d0 = blochD(l, Emin)
  let d1 = blochD(l, Emin + h)
  for (let i = 1; i <= scan; i++) {
    const E = Emin + h * i
    const s = strip(l, E)
    refine(E - h, prev, E, s)
    // A graze of ±1 inside an allowed run: D has an extremum next to ±1.
    if (i < scan) {
      const d2 = blochD(l, E + h)
      if (s === 1 && prev === 1 && (d1 - d0) * (d2 - d1) < 0 && Math.abs(d1) > 0.999) {
        let a = E - h
        let b = E + h
        const sign = d1 > 0 ? 1 : -1
        for (let k = 0; k < 80; k++) {
          const m1 = a + (b - a) / 3
          const m2 = b - (b - a) / 3
          if (sign * blochD(l, m1) > sign * blochD(l, m2)) b = m2
          else a = m1
        }
        marks.push([0.5 * (a + b), 1, 1])
      }
      d0 = d1
      d1 = d2
    }
    prev = s
  }
  marks.sort((x, y) => x[0] - y[0])
  const out: Band[] = []
  let start = strip(l, Emin) === 1 ? Emin : NaN
  for (const [E, before, after] of marks) {
    if (before === 1 && Number.isFinite(start)) {
      out.push({ lo: start, hi: E })
      start = NaN
    }
    if (after === 1) start = E
  }
  if (Number.isFinite(start)) out.push({ lo: start, hi: Emax })
  return out
}

/** Energy in band n (0-based) at crystal momentum k ∈ [0, π], by bisection on D. */
export function bandEnergy(l: Lattice, band: Band, k: number): number {
  const target = Math.cos(k * A)
  let a = band.lo
  let b = band.hi
  // D runs monotonically across a band; go by its direction, not by the
  // sign at an end, which is zero at k = 0 and k = π.
  const dir = Math.sign(blochD(l, b) - blochD(l, a)) || 1
  for (let i = 0; i < 80; i++) {
    const m = 0.5 * (a + b)
    if (dir * (blochD(l, m) - target) < 0) a = m
    else b = m
  }
  return 0.5 * (a + b)
}

/** Weak-potential (nearly free electron) estimate of the n-th gap: 2|V_n|. */
export function nearlyFreeGap(l: Lattice, n: number): number {
  // Fourier component of a barrier of height V0 and width b in a period of 1.
  return (2 * Math.abs(l.V0 * Math.sin(n * Math.PI * l.b))) / (n * Math.PI)
}

/**
 * The Bloch wave for energy E on [0, cells·a], sampled at n points, as real
 * and imaginary parts normalised to max |ψ| = 1.
 *
 * In a band, ψ(x + a) = e^{ik} ψ(x) with real k. In a gap the eigenvalue λ of
 * the cell matrix is real; the solution with |λ| < 1 is returned, which dies
 * off by the factor `decay` = |λ| per cell (k is NaN).
 */
export function blochWave(
  l: Lattice,
  E: number,
  cells: number,
  n: number,
): { re: Float64Array; im: Float64Array; k: number; decay: number } {
  const m = cellMatrix(l, E)
  const d = 0.5 * (m[0] + m[3])
  const inBand = Math.abs(d) <= 1
  const k = inBand ? Math.acos(d) : NaN
  // Eigenvalue λ (complex in a band, real in a gap) and eigenvector of M.
  const lr = inBand ? Math.cos(k) : d - Math.sign(d) * Math.sqrt(d * d - 1)
  const li = inBand ? Math.sin(k) : 0
  let v0r = m[1]
  let v0i = 0
  let v1r = lr - m[0]
  let v1i = li
  if (Math.hypot(v0r, v1r, v1i) < 1e-9) {
    // The first row vanishes (M diagonal at a band edge): use the second.
    v0r = lr - m[3]
    v0i = li
    v1r = m[2]
    v1i = 0
  }
  const re = new Float64Array(n)
  const im = new Float64Array(n)
  const L = cells * A
  let max = 0
  for (let j = 0; j < n; j++) {
    const x = (j / (n - 1)) * L
    const c = Math.min(cells - 1, Math.floor(x / A))
    const xi = x - c * A
    // λ^c from whole cells, times the propagation inside the cell.
    const mag = inBand ? 1 : Math.abs(lr) ** c
    const sgn = inBand ? 1 : lr < 0 && c % 2 ? -1 : 1
    const pr = inBand ? Math.cos(k * c) : sgn * mag
    const pi = inBand ? Math.sin(k * c) : 0
    let t: M2
    if (xi <= A - l.b) t = regionMatrix(E, 0, xi)
    else t = mul(regionMatrix(E, l.V0, xi - (A - l.b)), regionMatrix(E, 0, A - l.b))
    const sr = t[0] * v0r + t[1] * v1r
    const si = t[0] * v0i + t[1] * v1i
    re[j] = sr * pr - si * pi
    im[j] = sr * pi + si * pr
    max = Math.max(max, Math.hypot(re[j]!, im[j]!))
  }
  if (max > 0)
    for (let j = 0; j < n; j++) {
      re[j] = re[j]! / max
      im[j] = im[j]! / max
    }
  return { re, im, k, decay: inBand ? 1 : Math.abs(lr) }
}

/** Ground state of a single finite square well of width w and depth V0 (even solution). */
export function finiteWellGround(w: number, V0: number): number {
  // Even state: q tan(q w/2) = κ with q² + κ² = 2 V0. Bisect on q in (0, min(π/w, √(2V0))).
  const qmax = Math.min(Math.PI / w, Math.sqrt(2 * V0)) - 1e-12
  let a = 1e-12
  let b = qmax
  const f = (q: number) => q * Math.tan((q * w) / 2) - Math.sqrt(Math.max(0, 2 * V0 - q * q))
  for (let i = 0; i < 200; i++) {
    const m = 0.5 * (a + b)
    if (f(m) > 0) b = m
    else a = m
  }
  const q = 0.5 * (a + b)
  return (q * q) / 2
}

/**
 * Fermi level for `electrons` per cell (two per band, for spin), and whether
 * the crystal is a metal (Fermi level inside a band) or an insulator.
 */
export function fermi(l: Lattice, bs: Band[], electrons: number): { E: number; metal: boolean; band: number; gap: number } {
  const full = Math.floor(electrons / 2)
  const frac = electrons / 2 - full
  if (frac < 1e-9 && full > 0) {
    const top = bs[full - 1]
    const next = bs[full]
    return { E: top ? top.hi : NaN, metal: false, band: full - 1, gap: top && next ? next.lo - top.hi : NaN }
  }
  const b = bs[full]
  if (!b) return { E: NaN, metal: true, band: full, gap: NaN }
  // States fill k from 0 up to frac·π in the reduced zone (both signs of k).
  const E = bandEnergy(l, b, frac * Math.PI)
  return { E, metal: true, band: full, gap: NaN }
}
