/**
 * Hydrogen-atom eigenstates in atomic units (lengths in Bohr radii a₀, energies in Hartree):
 * ψ_nlm(r, θ, φ) = R_nl(r) Y_lm(θ, φ) with E_n = −1/(2n²). The angular part uses the real spherical
 * harmonics (the p_x, d_xy … orbitals of chemistry), which are real combinations of ±m.
 */

function factorial(n: number): number {
  let f = 1
  for (let k = 2; k <= n; k++) f *= k
  return f
}

/** Generalised Laguerre polynomial L_k^α(x) by the three-term recurrence. */
export function laguerre(k: number, alpha: number, x: number): number {
  if (k === 0) return 1
  let prev = 1
  let cur = 1 + alpha - x
  for (let j = 1; j < k; j++) {
    const next = ((2 * j + 1 + alpha - x) * cur - (j + alpha) * prev) / (j + 1)
    prev = cur
    cur = next
  }
  return cur
}

/** Associated Legendre function P_l^m(x) for m ≥ 0, with the Condon–Shortley phase. */
export function legendre(l: number, m: number, x: number): number {
  let pmm = 1
  if (m > 0) {
    const s = Math.sqrt(Math.max(0, (1 - x) * (1 + x)))
    let fact = 1
    for (let i = 1; i <= m; i++) {
      pmm *= -fact * s
      fact += 2
    }
  }
  if (l === m) return pmm
  let pm1 = x * (2 * m + 1) * pmm
  if (l === m + 1) return pm1
  let pl = 0
  for (let ll = m + 2; ll <= l; ll++) {
    pl = (x * (2 * ll - 1) * pm1 - (ll + m - 1) * pmm) / (ll - m)
    pmm = pm1
    pm1 = pl
  }
  return pl
}

/** Normalised radial function R_nl(r): ∫ R² r² dr = 1. */
export function radial(n: number, l: number, r: number): number {
  const rho = (2 * r) / n
  const norm = Math.sqrt((2 / n) ** 3 * (factorial(n - l - 1) / (2 * n * factorial(n + l))))
  return norm * Math.exp(-rho / 2) * rho ** l * laguerre(n - l - 1, 2 * l + 1, rho)
}

/** Real spherical harmonic: m > 0 ~ cos mφ, m < 0 ~ sin |m|φ, normalised over the sphere. */
export function realYlm(l: number, m: number, cosTheta: number, phi: number): number {
  const am = Math.abs(m)
  const k = Math.sqrt(((2 * l + 1) / (4 * Math.PI)) * (factorial(l - am) / factorial(l + am)))
  const p = legendre(l, am, cosTheta)
  if (m === 0) return k * p
  // The (−1)^m undoes the Condon–Shortley phase so that p_x points along +x.
  const sign = am % 2 ? -1 : 1
  return sign * Math.SQRT2 * k * p * (m > 0 ? Math.cos(am * phi) : Math.sin(am * phi))
}

export function psi(n: number, l: number, m: number, x: number, y: number, z: number): number {
  const r = Math.hypot(x, y, z)
  if (r === 0) return l === 0 ? radial(n, 0, 0) * realYlm(0, 0, 1, 0) : 0
  return radial(n, l, r) * realYlm(l, m, z / r, Math.atan2(y, x))
}

export function energy(n: number): number {
  return -1 / (2 * n * n)
}

/** ⟨r⟩ = (3n² − l(l + 1)) / 2 in Bohr radii. */
export function meanRadius(n: number, l: number): number {
  return (3 * n * n - l * (l + 1)) / 2
}

/** Chemistry name of a real orbital as [main, subscript], e.g. ['2p', 'x'] or ['3d', 'z²']. */
export function orbitalName(n: number, l: number, m: number): [string, string] {
  const letter = 'spdfghik'[l] ?? `(l=${l})`
  const sub: Record<string, string> = {
    '1,0': 'z',
    '1,1': 'x',
    '1,-1': 'y',
    '2,0': 'z²',
    '2,1': 'xz',
    '2,-1': 'yz',
    '2,2': 'x²−y²',
    '2,-2': 'xy',
  }
  return [`${n}${letter}`, l === 0 ? '' : (sub[`${l},${m}`] ?? `m=${m}`)]
}

/**
 * Radius of the sphere that holds the fraction `frac` of the probability, ∫₀^r (r R)² dr = frac,
 * found by integrating the radial density outwards (Bohr radii).
 */
export function radiusContaining(n: number, l: number, frac: number): number {
  const dr = 0.01 * n
  const rMax = 8 * n * n + 20
  let total = 0
  for (let r = dr / 2; r < rMax; r += dr) total += (r * radial(n, l, r)) ** 2
  let acc = 0
  for (let r = dr / 2; r < rMax; r += dr) {
    acc += (r * radial(n, l, r)) ** 2
    if (acc >= frac * total) return r + dr / 2
  }
  return rMax
}

/** Radius beyond which a state has almost no probability: used to frame the pictures. */
export function extent(n: number, l: number): number {
  return meanRadius(n, l) * 1.6 + 4
}

/**
 * Points distributed as |ψ|²: the radius from the radial distribution r²R² (inverse CDF on a grid)
 * and the direction by rejection against |Y|², which is bounded by (2l + 1)/2π for real harmonics.
 * Returns flat [x, y, z, sign, …], where sign is the sign of ψ at the point.
 */
export function samplePoints(n: number, l: number, m: number, count: number, rand: () => number): Float32Array {
  const L = extent(n, l)
  const N = 2000
  const cdf = new Float64Array(N + 1)
  for (let i = 1; i <= N; i++) {
    const r = ((i - 0.5) / N) * L
    cdf[i] = cdf[i - 1]! + r * r * radial(n, l, r) ** 2
  }
  const total = cdf[N]!
  const bound = (2 * l + 1) / (2 * Math.PI)
  const out = new Float32Array(count * 4)
  for (let k = 0; k < count; k++) {
    // Radius: binary search in the CDF, then linear interpolation inside the cell.
    const u = rand() * total
    let lo = 0
    let hi = N
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (cdf[mid]! < u) lo = mid
      else hi = mid
    }
    const r = ((lo + (u - cdf[lo]!) / (cdf[hi]! - cdf[lo]! || 1)) / N) * L
    // Direction: uniform on the sphere, accepted with probability |Y|²/bound.
    let ct = 0
    let ph = 0
    let y = 0
    for (let tries = 0; tries < 10_000; tries++) {
      ct = rand() * 2 - 1
      ph = rand() * 2 * Math.PI
      y = realYlm(l, m, ct, ph)
      if (rand() * bound < y * y) break
    }
    const st = Math.sqrt(1 - ct * ct)
    out[4 * k] = r * st * Math.cos(ph)
    out[4 * k + 1] = r * st * Math.sin(ph)
    out[4 * k + 2] = r * ct
    out[4 * k + 3] = radial(n, l, r) * y >= 0 ? 1 : -1
  }
  return out
}
