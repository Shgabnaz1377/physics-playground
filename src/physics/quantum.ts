/**
 * The 1D time-dependent Schrödinger equation in units with ħ = m = 1,
 *
 *     i ∂ψ/∂t = −½ ∂²ψ/∂x² + V(x) ψ − i W(x) ψ,
 *
 * on a uniform grid with ψ = 0 beyond both ends. W ≥ 0 is an optional complex absorbing
 * potential near the edges, so a wave packet that leaves the region of interest disappears
 * instead of reflecting off the end of the grid.
 *
 * Time stepping is Crank–Nicolson, (1 + iΔt H/2) ψⁿ⁺¹ = (1 − iΔt H/2) ψⁿ. It is unconditionally
 * stable and, for real V and W = 0, exactly unitary: the norm Σ|ψ|²Δx is conserved to rounding.
 * With W > 0 the norm lost in a step is exactly 2Δt Σ W |ψ̄|² Δx, where ψ̄ = (ψⁿ + ψⁿ⁺¹)/2, so the
 * probability absorbed on each side can be accounted for to rounding error too.
 *
 * Because H is time-independent and Crank–Nicolson is a function of H, the scheme has the same
 * stationary scattering states as the spatial discretisation, so transmission probabilities do not
 * depend on Δt. They are compared with the exact transfer-matrix result below.
 */

export interface QuantumGrid {
  n: number
  dx: number
  re: Float64Array
  im: Float64Array
  /** Real potential at each grid point. */
  V: Float64Array
  /** Absorbing potential (≥ 0) at each grid point. */
  W: Float64Array
}

export function createGrid(n: number, dx: number): QuantumGrid {
  return {
    n,
    dx,
    re: new Float64Array(n),
    im: new Float64Array(n),
    V: new Float64Array(n),
    W: new Float64Array(n),
  }
}

export function xAt(g: QuantumGrid, i: number): number {
  return i * g.dx
}

/** Normalised Gaussian packet with ⟨x⟩ = x0, position spread σ and mean wavenumber k0. */
export function setGaussian(g: QuantumGrid, x0: number, sigma: number, k0: number): void {
  for (let i = 0; i < g.n; i++) {
    const x = xAt(g, i) - x0
    const a = Math.exp(-(x * x) / (4 * sigma * sigma))
    g.re[i] = a * Math.cos(k0 * x)
    g.im[i] = a * Math.sin(k0 * x)
  }
  const s = Math.sqrt(norm(g))
  for (let i = 0; i < g.n; i++) {
    g.re[i]! /= s
    g.im[i]! /= s
  }
}

/** Σ|ψ|² Δx */
export function norm(g: QuantumGrid): number {
  let s = 0
  for (let i = 0; i < g.n; i++) s += g.re[i]! * g.re[i]! + g.im[i]! * g.im[i]!
  return s * g.dx
}

/** Probability on grid points with x in [a, b). */
export function probabilityIn(g: QuantumGrid, a: number, b: number): number {
  const i0 = Math.max(0, Math.ceil(a / g.dx - 1e-9))
  const i1 = Math.min(g.n, Math.ceil(b / g.dx - 1e-9))
  let s = 0
  for (let i = i0; i < i1; i++) s += g.re[i]! * g.re[i]! + g.im[i]! * g.im[i]!
  return s * g.dx
}

export function meanX(g: QuantumGrid): number {
  let s = 0
  let w = 0
  for (let i = 0; i < g.n; i++) {
    const p = g.re[i]! * g.re[i]! + g.im[i]! * g.im[i]!
    s += p * xAt(g, i)
    w += p
  }
  return s / w
}

export function widthX(g: QuantumGrid): number {
  const m = meanX(g)
  let s = 0
  let w = 0
  for (let i = 0; i < g.n; i++) {
    const p = g.re[i]! * g.re[i]! + g.im[i]! * g.im[i]!
    const d = xAt(g, i) - m
    s += p * d * d
    w += p
  }
  return Math.sqrt(s / w)
}

/** ⟨ψ|H|ψ⟩ / ⟨ψ|ψ⟩ with the real part of H (kinetic + V), using the same stencil as the solver. */
export function energy(g: QuantumGrid): number {
  const { n, re, im, V, dx } = g
  const c = 1 / (2 * dx * dx)
  let e = 0
  let w = 0
  for (let i = 0; i < n; i++) {
    const rl = i > 0 ? re[i - 1]! : 0
    const il = i > 0 ? im[i - 1]! : 0
    const rr = i < n - 1 ? re[i + 1]! : 0
    const ir = i < n - 1 ? im[i + 1]! : 0
    // (Hψ)_i
    const hr = -c * (rl - 2 * re[i]! + rr) + V[i]! * re[i]!
    const hi = -c * (il - 2 * im[i]! + ir) + V[i]! * im[i]!
    e += re[i]! * hr + im[i]! * hi
    w += re[i]! * re[i]! + im[i]! * im[i]!
  }
  return e / w
}

/**
 * Quadratic absorbing layer of the given width at both ends: W = strength · s², s ∈ [0, 1]
 * the depth into the layer. A smooth ramp reflects little for the wavenumbers used here.
 */
export function setAbsorbingEdges(g: QuantumGrid, width: number, strength: number): void {
  const L = (g.n - 1) * g.dx
  for (let i = 0; i < g.n; i++) {
    const x = xAt(g, i)
    const s = Math.max(0, (width - x) / width, (x - (L - width)) / width)
    g.W[i] = s > 0 ? strength * s * s : 0
  }
}

/** A piecewise-constant potential: value[r] on [edges[r-1], edges[r]), with edges sorted. */
export interface Piecewise {
  edges: number[]
  values: number[]
}

export function potentialAt(p: Piecewise, x: number): number {
  let r = 0
  while (r < p.edges.length && x >= p.edges[r]!) r++
  return p.values[r]!
}

export function setPotential(g: QuantumGrid, p: Piecewise): void {
  if (p.values.length !== p.edges.length + 1) throw new Error('need one more value than edges')
  for (let i = 0; i < g.n; i++) g.V[i] = potentialAt(p, xAt(g, i))
}

/**
 * Crank–Nicolson propagator. The tridiagonal left-hand matrix does not change between steps,
 * so its LU (Thomas) factorisation is computed once in the constructor; call rebuild() after
 * changing V, W or dt.
 */
export class CrankNicolson {
  /** Probability absorbed by W on the left and right halves of the grid since the last reset. */
  absorbedLeft = 0
  absorbedRight = 0
  time = 0

  private cpRe: Float64Array
  private cpIm: Float64Array
  private invRe: Float64Array
  private invIm: Float64Array
  private dRe: Float64Array
  private dIm: Float64Array
  private oldRe: Float64Array
  private oldIm: Float64Array

  constructor(
    readonly g: QuantumGrid,
    public dt: number,
  ) {
    const n = g.n
    this.cpRe = new Float64Array(n)
    this.cpIm = new Float64Array(n)
    this.invRe = new Float64Array(n)
    this.invIm = new Float64Array(n)
    this.dRe = new Float64Array(n)
    this.dIm = new Float64Array(n)
    this.oldRe = new Float64Array(n)
    this.oldIm = new Float64Array(n)
    this.rebuild()
  }

  resetCounters(): void {
    this.absorbedLeft = 0
    this.absorbedRight = 0
    this.time = 0
  }

  /** Factorise A = 1 + iΔt H/2: diagonal a_j, both off-diagonals b = −iΔt/(4Δx²). */
  rebuild(): void {
    const { n, V, W, dx } = this.g
    const dt = this.dt
    const bIm = -dt / (4 * dx * dx) // b = i·bIm
    let prevRe = 0
    let prevIm = 0 // c'_{j-1}
    for (let j = 0; j < n; j++) {
      // a_j = 1 + Δt W/2 + iΔt/2 (1/Δx² + V)
      const aRe = 1 + (dt * W[j]!) / 2
      const aIm = (dt / 2) * (1 / (dx * dx) + V[j]!)
      // denom = a_j − b c'_{j−1};  b c' = i·bIm (pr + i pi) = −bIm·pi + i bIm·pr
      const dRe = aRe + bIm * prevIm
      const dIm = aIm - bIm * prevRe
      const m = dRe * dRe + dIm * dIm
      const iRe = dRe / m
      const iIm = -dIm / m
      this.invRe[j] = iRe
      this.invIm[j] = iIm
      // c'_j = b / denom = i·bIm (iRe + i iIm) = −bIm·iIm + i bIm·iRe
      prevRe = -bIm * iIm
      prevIm = bIm * iRe
      this.cpRe[j] = prevRe
      this.cpIm[j] = prevIm
    }
  }

  step(): void {
    const { n, re, im, V, W, dx } = this.g
    const { cpRe, cpIm, invRe, invIm, dRe, dIm, oldRe, oldIm, dt } = this
    const bIm = -dt / (4 * dx * dx)
    oldRe.set(re)
    oldIm.set(im)
    // Forward sweep: r = Bψ with B = 1 − iΔt H/2 (diagonal conj-like, off-diagonal −b), then d'.
    let pRe = 0
    let pIm = 0
    for (let j = 0; j < n; j++) {
      const sRe = (j > 0 ? re[j - 1]! : 0) + (j < n - 1 ? re[j + 1]! : 0)
      const sIm = (j > 0 ? im[j - 1]! : 0) + (j < n - 1 ? im[j + 1]! : 0)
      // B diagonal: 1 − Δt W/2 − iΔt/2 (1/Δx² + V); off-diagonal: −b = −i·bIm
      const bdRe = 1 - (dt * W[j]!) / 2
      const bdIm = -(dt / 2) * (1 / (dx * dx) + V[j]!)
      let rRe = bdRe * re[j]! - bdIm * im[j]! + bIm * sIm
      let rIm = bdRe * im[j]! + bdIm * re[j]! - bIm * sRe
      // r − b d'_{j−1} with b = i·bIm
      rRe += bIm * pIm
      rIm -= bIm * pRe
      // d'_j = (r − b d'_{j−1}) / denom_j
      pRe = rRe * invRe[j]! - rIm * invIm[j]!
      pIm = rRe * invIm[j]! + rIm * invRe[j]!
      dRe[j] = pRe
      dIm[j] = pIm
    }
    // Back substitution.
    re[n - 1] = dRe[n - 1]!
    im[n - 1] = dIm[n - 1]!
    for (let j = n - 2; j >= 0; j--) {
      const xr = re[j + 1]!
      const xi = im[j + 1]!
      re[j] = dRe[j]! - (cpRe[j]! * xr - cpIm[j]! * xi)
      im[j] = dIm[j]! - (cpRe[j]! * xi + cpIm[j]! * xr)
    }
    // Exact bookkeeping of the probability removed by W in this step.
    const half = n >> 1
    let left = 0
    let right = 0
    for (let j = 0; j < n; j++) {
      const w = W[j]!
      if (w === 0) continue
      const mr = 0.5 * (re[j]! + oldRe[j]!)
      const mi = 0.5 * (im[j]! + oldIm[j]!)
      const loss = 2 * dt * w * (mr * mr + mi * mi) * dx
      if (j < half) left += loss
      else right += loss
    }
    this.absorbedLeft += left
    this.absorbedRight += right
    this.time += dt
  }
}

// ---------------------------------------------------------------------------------------------
// Exact stationary scattering for piecewise-constant potentials (transfer matrices).

type C = [number, number]
const cmul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
const cadd = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]]
const csub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]]
const cdiv = (a: C, b: C): C => {
  const m = b[0] * b[0] + b[1] * b[1]
  return [(a[0] * b[0] + a[1] * b[1]) / m, (a[1] * b[0] - a[0] * b[1]) / m]
}
const cexp = (a: C): C => {
  const r = Math.exp(a[0])
  return [r * Math.cos(a[1]), r * Math.sin(a[1])]
}
/** Principal square root of a real number as a complex value. */
const csqrtReal = (x: number): C => (x >= 0 ? [Math.sqrt(x), 0] : [0, Math.sqrt(-x)])

/**
 * Transmission probability of a plane wave with energy E > values[0] incident from the left on a
 * piecewise-constant potential. Inside region r the solution is A e^{ik(x−s)} + B e^{−ik(x−s)}
 * with s the region's left edge (local coordinates keep evanescent terms from overflowing).
 * Start on the right with (A, B) = (1, 0), match ψ and ψ′ at each edge going left, and read off
 * T = (k_out/k_in) / |A_in|².
 */
export function transmission(p: Piecewise, E: number): number {
  const { edges, values } = p
  const R = values.length - 1
  if (E <= values[0]!) return 0
  if (E <= values[R]!) return 0
  const k = values.map((v) => {
    // Nudge away from k = 0, where the plane-wave basis degenerates.
    const d = 2 * (E - v)
    return csqrtReal(Math.abs(d) < 1e-12 ? 1e-12 : d)
  })
  let A: C = [1, 0]
  let B: C = [0, 0]
  for (let r = R; r >= 1; r--) {
    const xb = edges[r - 1]!
    const kr = k[r]!
    const kl = k[r - 1]!
    // Right side of the edge is at local coordinate 0 in region r.
    const psi = cadd(A, B)
    const dpsi = cmul([-kr[1], kr[0]], csub(A, B)) // ik (A − B)
    // Left side: local coordinate L = width of region r−1 (0 for the outermost region).
    const L = r - 1 >= 1 ? xb - edges[r - 2]! : 0
    const ikL: C = [-kl[1] * L, kl[0] * L]
    const ep = cexp(ikL)
    const em = cexp([-ikL[0], -ikL[1]])
    // Solve A' ep + B' em = psi,  ik(A' ep − B' em) = dpsi.
    const q = cdiv(dpsi, [-kl[1], kl[0]])
    A = cdiv(cmul([0.5, 0], cadd(psi, q)), ep)
    B = cdiv(cmul([0.5, 0], csub(psi, q)), em)
  }
  const kin = k[0]![0]
  const kout = k[R]![0]
  return kout / kin / (A[0] * A[0] + A[1] * A[1])
}

/** Closed form for a single rectangular barrier of height V0 and width a (V = 0 outside). */
export function rectangularBarrierT(V0: number, a: number, E: number): number {
  if (E <= 0) return 0
  if (Math.abs(E - V0) < 1e-12) return 1 / (1 + (V0 * a * a) / 2)
  if (E < V0) {
    const kappa = Math.sqrt(2 * (V0 - E))
    const s = Math.sinh(kappa * a)
    return 1 / (1 + (V0 * V0 * s * s) / (4 * E * (V0 - E)))
  }
  const q = Math.sqrt(2 * (E - V0))
  const s = Math.sin(q * a)
  return 1 / (1 + (V0 * V0 * s * s) / (4 * E * (E - V0)))
}

/**
 * Transmission of a Gaussian packet: T(E(k)) averaged over its momentum distribution,
 * |φ(k)|² ∝ exp(−(k − k0)²/(2σk²)) with σk = 1/(2σx). Plane waves with k ≤ 0 carry no
 * flux towards the barrier and are left out (negligible for the packets used here).
 */
export function packetTransmission(p: Piecewise, k0: number, sigmaX: number, samples = 801): number {
  const sk = 1 / (2 * sigmaX)
  const lo = Math.max(1e-6, k0 - 7 * sk)
  const hi = k0 + 7 * sk
  let s = 0
  let w = 0
  for (let i = 0; i < samples; i++) {
    const kk = lo + ((hi - lo) * i) / (samples - 1)
    const wt = Math.exp(-((kk - k0) ** 2) / (2 * sk * sk)) * (i === 0 || i === samples - 1 ? 0.5 : 1)
    s += wt * transmission(p, (kk * kk) / 2)
    w += wt
  }
  return s / w
}

/** Width of a free Gaussian packet: σ(t) = σ0 √(1 + (t / 2σ0²)²) for ħ = m = 1. */
export function freeWidth(sigma0: number, t: number): number {
  return sigma0 * Math.sqrt(1 + (t / (2 * sigma0 * sigma0)) ** 2)
}

// ---------------------------------------------------------------------------------------------
// The potentials offered in the app.

export type PotentialKind = 'barrier' | 'double' | 'step' | 'well'

/** Build a potential centred on xc. For 'double', `gap` is the distance between the barriers. */
export function buildPotential(kind: PotentialKind, xc: number, V0: number, a: number, gap: number): Piecewise {
  switch (kind) {
    case 'barrier':
      return { edges: [xc - a / 2, xc + a / 2], values: [0, V0, 0] }
    case 'well':
      return { edges: [xc - a / 2, xc + a / 2], values: [0, -V0, 0] }
    case 'step':
      return { edges: [xc], values: [0, V0] }
    case 'double': {
      const l = xc - gap / 2 - a
      return {
        edges: [l, l + a, l + a + gap, l + 2 * a + gap],
        values: [0, V0, 0, V0, 0],
      }
    }
  }
}

/** Snap every edge to the midpoint between grid points, where the grid's potential jumps. */
export function snapToGrid(p: Piecewise, dx: number): Piecewise {
  return { edges: p.edges.map((e) => (Math.ceil(e / dx - 1e-9) - 0.5) * dx), values: [...p.values] }
}
