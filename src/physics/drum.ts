/**
 * A circular drum: the vibrating membrane of radius a = 1, fixed at its rim.
 *
 * Its normal modes are φ_mn(r, θ) = J_m(j_mn r) · cos(mθ) or sin(mθ), where
 * j_mn is the n-th positive zero of the Bessel function J_m, so the rim stays
 * still. Mode (m, n) has m nodal diameters and n − 1 nodal circles, and
 * vibrates at ω_mn = c j_mn. The overtones are not whole multiples of the
 * fundamental, which is why a drum, unlike a string, has no clear pitch.
 */

/** Bessel function J_m(x), from its integral (1/π)∫₀^π cos(mτ − x sin τ) dτ. */
export function besselJ(m: number, x: number): number {
  // The integrand is smooth and periodic, so the trapezoid rule converges
  // exponentially once the step resolves the oscillation.
  const n = 2 * Math.ceil(Math.abs(x)) + m + 48
  let sum = 0
  for (let k = 0; k <= n; k++) {
    const t = (Math.PI * k) / n
    const w = k === 0 || k === n ? 0.5 : 1
    sum += w * Math.cos(m * t - x * Math.sin(t))
  }
  return sum / n
}

/**
 * J_m(x) by Miller's backward recurrence, normalised with J_0 + 2(J_2 + J_4 + …) = 1: a few dozen
 * multiplications instead of the integral's hundred cosines, for filling large tables.
 */
export function besselJFast(m: number, x: number): number {
  const ax = Math.abs(x)
  if (ax < 1e-12) return m === 0 ? 1 : 0
  const top = 2 * Math.ceil((Math.max(m, ax) + 20 + Math.sqrt(40 * Math.max(m, ax))) / 2)
  let next = 0
  let cur = 1e-30
  let sum = 0
  let jm = 0
  for (let k = top; k > 0; k--) {
    const prev = ((2 * k) / ax) * cur - next
    next = cur
    cur = prev
    // cur is now j_{k-1}.
    if (k - 1 === m) jm = cur
    if ((k - 1) % 2 === 0) sum += k - 1 === 0 ? cur : 2 * cur
    if (Math.abs(cur) > 1e250) {
      cur *= 1e-250
      next *= 1e-250
      sum *= 1e-250
      jm *= 1e-250
    }
  }
  const v = jm / sum
  return x < 0 && m % 2 === 1 ? -v : v
}

/** The n-th positive zero (n = 1, 2, …) of J_m. */
export function besselZero(m: number, n: number): number {
  let count = 0
  let a = m === 0 ? 0.5 : m + 0.5
  let fa = besselJFast(m, a)
  // J_m has no zero below m (for m ≥ 1), and its zeros are more than 2.4 apart, so a 0.5 scan can't miss one.
  for (let i = 0; i < 100000; i++) {
    const b = a + 0.5
    const fb = besselJFast(m, b)
    if (fa === 0 || fa * fb < 0) {
      count++
      if (count === n) {
        let lo = a
        let hi = b
        let flo = fa
        for (let k = 0; k < 56; k++) {
          const mid = 0.5 * (lo + hi)
          const fm = besselJFast(m, mid)
          if (flo * fm <= 0) hi = mid
          else {
            lo = mid
            flo = fm
          }
        }
        return 0.5 * (lo + hi)
      }
    }
    a = b
    fa = fb
  }
  return NaN
}

export interface Mode {
  m: number
  n: number
  /** 'c' for cos(mθ), 's' for sin(mθ) (only for m ≥ 1). */
  kind: 'c' | 's'
  /** j_mn, so ω = c j_mn for a drum of radius 1. */
  j: number
}

/** All modes with m ≤ mMax and n ≤ nMax, sorted by frequency. */
export function modes(mMax: number, nMax: number): Mode[] {
  const out: Mode[] = []
  for (let m = 0; m <= mMax; m++)
    for (let n = 1; n <= nMax; n++) {
      const j = besselZero(m, n)
      out.push({ m, n, kind: 'c', j })
      if (m > 0) out.push({ m, n, kind: 's', j })
    }
  return out.sort((p, q) => p.j - q.j || p.m - q.m || (p.kind < q.kind ? -1 : 1))
}

/** The mode shape at (r, θ), 0 outside the drum. */
export function modeShape(md: Mode, r: number, th: number): number {
  if (r > 1) return 0
  const ang = md.m === 0 ? 1 : md.kind === 'c' ? Math.cos(md.m * th) : Math.sin(md.m * th)
  return besselJ(md.m, md.j * r) * ang
}

/** ∫ φ² dA over the unit disc, in closed form: (2π or π) · J_{m+1}(j)²/2, with 2π only for m = 0. */
export function modeNorm(md: Mode): number {
  const jp = besselJ(md.m + 1, md.j)
  return (md.m === 0 ? Math.PI : Math.PI / 2) * jp * jp
}

/** A polar quadrature grid over the unit disc: points with their area weights. */
export interface Quadrature {
  r: Float64Array
  th: Float64Array
  w: Float64Array
}

export function discQuadrature(nr = 80, nth = 96): Quadrature {
  const N = nr * nth
  const q = { r: new Float64Array(N), th: new Float64Array(N), w: new Float64Array(N) }
  // Gauss–Legendre would be nicer; the midpoint rule in r and θ is plenty here.
  for (let i = 0; i < nr; i++)
    for (let k = 0; k < nth; k++) {
      const idx = i * nth + k
      const r = (i + 0.5) / nr
      q.r[idx] = r
      q.th[idx] = (2 * Math.PI * k) / nth
      q.w[idx] = r * (1 / nr) * ((2 * Math.PI) / nth)
    }
  return q
}

/**
 * Projects a function f(r, θ) onto the modes: c_k = ∫ f φ_k dA / ∫ φ_k² dA.
 */
export function project(f: (r: number, th: number) => number, ms: readonly Mode[], q: Quadrature = discQuadrature()): Float64Array {
  const fv = new Float64Array(q.r.length)
  for (let i = 0; i < fv.length; i++) fv[i] = f(q.r[i]!, q.th[i]!)
  const out = new Float64Array(ms.length)
  ms.forEach((md, k) => {
    let s = 0
    for (let i = 0; i < fv.length; i++) s += fv[i]! * modeShape(md, q.r[i]!, q.th[i]!) * q.w[i]!
    out[k] = s / modeNorm(md)
  })
  return out
}

/**
 * A strike: the membrane starts flat with a velocity bump of width `width`
 * centred at (r0, θ0). Returns the amplitude of sin(ω t) for each mode, so
 * that u = Σ A_k sin(ω_k t) φ_k.
 */
export function strike(ms: readonly Mode[], r0: number, th0: number, width: number, q?: Quadrature): Float64Array {
  const x0 = r0 * Math.cos(th0)
  const y0 = r0 * Math.sin(th0)
  const v = (r: number, th: number) => {
    const dx = r * Math.cos(th) - x0
    const dy = r * Math.sin(th) - y0
    return Math.exp(-(dx * dx + dy * dy) / (2 * width * width))
  }
  const c = project(v, ms, q)
  ms.forEach((md, k) => (c[k] = c[k]! / md.j))
  return c
}

/**
 * Mode shapes tabulated once, for fast strikes and drawing: radial parts on
 * a fine radius table and angular parts per point, so projecting a strike
 * or summing the modes is a plain multiply-add.
 */
export class DrumBasis {
  readonly modes: Mode[]
  private readonly q: Quadrature
  /** φ_k at each quadrature point, mode-major. */
  private readonly qv: Float32Array
  private readonly norms: Float64Array

  /** `rt` is the size of the radial lookup table: 512 is smooth at any zoom, a thumbnail needs far fewer. */
  constructor(
    mMax: number,
    nMax: number,
    nr = 80,
    nth = 96,
    private readonly rt = 512,
  ) {
    this.modes = modes(mMax, nMax)
    this.q = discQuadrature(nr, nth)
    this.norms = Float64Array.from(this.modes, modeNorm)
    this.qv = this.tabulate(this.q.r, this.q.th)
  }

  /** φ_k at arbitrary points (r ≤ 1 inside), mode-major: out[k·N + i]. */
  tabulate(r: ArrayLike<number>, th: ArrayLike<number>): Float32Array {
    const N = r.length
    const K = this.modes.length
    const out = new Float32Array(K * N)
    const RT = this.rt
    // The cos and sin modes of each (m, n) share one radial table, and every mode with the same m
    // shares the angular factors cos(mθ), sin(mθ), computed once per point.
    const radials = new Map<string, Float64Array>()
    const angular = new Map<string, Float64Array>()
    const angleOf = (m: number, kind: string) => {
      const key = `${m}${kind}`
      let a = angular.get(key)
      if (!a) {
        a = new Float64Array(N)
        for (let i = 0; i < N; i++) a[i] = kind === 'c' ? Math.cos(m * th[i]!) : Math.sin(m * th[i]!)
        angular.set(key, a)
      }
      return a
    }
    this.modes.forEach((md, k) => {
      const key = `${md.m},${md.n}`
      let radial = radials.get(key)
      if (!radial) {
        radial = new Float64Array(RT + 1)
        for (let i = 0; i <= RT; i++) radial[i] = besselJFast(md.m, (md.j * i) / RT)
        radials.set(key, radial)
      }
      const angle = md.m === 0 ? null : angleOf(md.m, md.kind)
      for (let i = 0; i < N; i++) {
        const ri = r[i]!
        if (ri > 1) continue
        const x = ri * RT
        const i0 = Math.min(RT - 1, Math.floor(x))
        const f = x - i0
        const rad = radial[i0]! * (1 - f) + radial[i0 + 1]! * f
        out[k * N + i] = angle ? rad * angle[i]! : rad
      }
    })
    return out
  }

  /** Amplitudes A_k of sin(ω_k t) after a strike, as in `strike`, but fast. */
  strike(r0: number, th0: number, width: number): Float64Array {
    const { r, th, w } = this.q
    const N = r.length
    const x0 = r0 * Math.cos(th0)
    const y0 = r0 * Math.sin(th0)
    const v = new Float64Array(N)
    for (let i = 0; i < N; i++) {
      const dx = r[i]! * Math.cos(th[i]!) - x0
      const dy = r[i]! * Math.sin(th[i]!) - y0
      v[i] = Math.exp(-(dx * dx + dy * dy) / (2 * width * width)) * w[i]!
    }
    return Float64Array.from(this.modes, (md, k) => {
      let s = 0
      const off = k * N
      for (let i = 0; i < N; i++) s += v[i]! * this.qv[off + i]!
      return s / this.norms[k]! / md.j
    })
  }
}
