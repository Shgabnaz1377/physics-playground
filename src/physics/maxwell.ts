/**
 * Maxwell's equations in 2D by the finite-difference time-domain (Yee) method.
 *
 * TM polarisation: the electric field points out of the plane (E_z) and the
 * magnetic field lies in it (H_x, H_y). In units with ε0 = μ0 = c = 1 and a
 * grid spacing of 1, the equations are
 *
 *   ∂H_x/∂t = −∂E_z/∂y,   ∂H_y/∂t = ∂E_z/∂x,   ε ∂E_z/∂t = ∂H_y/∂x − ∂H_x/∂y − σ E_z.
 *
 * The fields are staggered in space (E_z at cell centres, H_x half a cell up,
 * H_y half a cell right) and in time (H half a step behind E), which makes
 * both derivatives centred: the scheme is second order and, without loss,
 * conserves a discrete energy exactly. It is stable for a Courant number
 * S = dt ≤ 1/√2.
 *
 * Materials: each cell has a relative permittivity ε (refractive index √ε),
 * a conductivity σ (lossy material), or is a perfect conductor (E_z = 0).
 * The outer frame is an absorbing layer whose electric and magnetic
 * conductivities are matched (σ* : μ = σ : ε), so a wave meets no change in
 * impedance as it enters and dies away inside.
 */

export const MAX_COURANT = Math.SQRT1_2

export interface Fdtd {
  readonly nx: number
  readonly ny: number
  readonly S: number
  ez: Float64Array
  hx: Float64Array
  hy: Float64Array
  /** E update: ez = ca·ez + cb·curl H. */
  readonly ca: Float64Array
  readonly cb: Float64Array
  /** H update coefficients in the absorbing layer (1 and S elsewhere). */
  readonly da: Float64Array
  readonly db: Float64Array
  readonly eps: Float64Array
  readonly sigma: Float64Array
  readonly pec: Uint8Array
  /** Width of the absorbing layer in cells. */
  readonly pml: number
  readonly periodicY: boolean
  t: number
  steps: number
}

export interface FdtdOptions {
  S?: number
  /** Width of the absorbing frame (0 for a closed box with conducting walls). */
  absorb?: number
  /** Wrap the top and bottom edges together (for plane waves in tests). */
  periodicY?: boolean
}

export function createFdtd(nx: number, ny: number, opts: FdtdOptions = {}): Fdtd {
  const n = nx * ny
  const S = Math.min(opts.S ?? 0.5, MAX_COURANT)
  const g: Fdtd = {
    nx,
    ny,
    S,
    ez: new Float64Array(n),
    hx: new Float64Array(n),
    hy: new Float64Array(n),
    ca: new Float64Array(n),
    cb: new Float64Array(n),
    da: new Float64Array(n),
    db: new Float64Array(n),
    eps: new Float64Array(n).fill(1),
    sigma: new Float64Array(n),
    pec: new Uint8Array(n),
    pml: opts.absorb ?? 0,
    periodicY: opts.periodicY ?? false,
    t: 0,
    steps: 0,
  }
  updateCoefficients(g)
  return g
}

/** Conductivity of the absorbing layer at depth d (0 at its inner edge). */
function layerSigma(g: Fdtd, x: number, y: number): number {
  const w = g.pml
  if (w <= 0) return 0
  const dx = Math.max(0, w - x, x - (g.nx - 1 - w))
  const dy = g.periodicY ? 0 : Math.max(0, w - y, y - (g.ny - 1 - w))
  const d = Math.max(dx, dy) / w
  // Graded as d³ so the reflection from the gradient itself stays small.
  return 0.35 * d * d * d
}

/** Recompute update coefficients after changing eps, sigma or pec. */
export function updateCoefficients(g: Fdtd): void {
  const { nx, ny, S } = g
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const i = y * nx + x
      const eps = g.eps[i]!
      const s = g.sigma[i]! + layerSigma(g, x, y) * eps
      const k = (s * S) / (2 * eps)
      g.ca[i] = g.pec[i] ? 0 : (1 - k) / (1 + k)
      g.cb[i] = g.pec[i] ? 0 : S / eps / (1 + k)
      // Magnetic loss matched to the layer (μ = 1): σ* = σ_layer.
      const km = (layerSigma(g, x, y) * S) / 2
      g.da[i] = (1 - km) / (1 + km)
      g.db[i] = S / (1 + km)
    }
  }
}

/** Set a material on every cell for which `inside(x, y)` holds, and refresh the coefficients. */
export function paint(g: Fdtd, inside: (x: number, y: number) => boolean, m: { eps?: number; sigma?: number; pec?: boolean }): void {
  for (let y = 0; y < g.ny; y++) {
    for (let x = 0; x < g.nx; x++) {
      if (!inside(x, y)) continue
      const i = y * g.nx + x
      if (m.eps !== undefined) g.eps[i] = m.eps
      if (m.sigma !== undefined) g.sigma[i] = m.sigma
      if (m.pec !== undefined) g.pec[i] = m.pec ? 1 : 0
    }
  }
  updateCoefficients(g)
}

/** Advance H by half a step and E by the rest: one full time step. */
export function stepFdtd(g: Fdtd): void {
  const { nx, ny, ez, hx, hy, da, db, ca, cb } = g
  const per = g.periodicY
  // H_x(x, y + ½) and H_y(x + ½, y).
  for (let y = 0; y < ny; y++) {
    const up = y + 1 < ny ? y + 1 : per ? 0 : -1
    const row = y * nx
    const rowUp = up * nx
    for (let x = 0; x < nx; x++) {
      const i = row + x
      const e = ez[i]!
      if (up >= 0) hx[i] = da[i]! * hx[i]! - db[i]! * (ez[rowUp + x]! - e)
      else hx[i] = 0
      if (x + 1 < nx) hy[i] = da[i]! * hy[i]! + db[i]! * (ez[i + 1]! - e)
      else hy[i] = 0
    }
  }
  // E_z(x, y); the outermost cells are conducting walls.
  for (let y = 0; y < ny; y++) {
    const dn = y > 0 ? y - 1 : per ? ny - 1 : -1
    const row = y * nx
    for (let x = 0; x < nx; x++) {
      const i = row + x
      if (x === 0 || x === nx - 1 || dn < 0 || (!per && y === ny - 1)) {
        ez[i] = 0
        continue
      }
      const curl = hy[i]! - hy[i - 1]! - (hx[i]! - hx[dn * nx + x]!)
      ez[i] = ca[i]! * ez[i]! + cb[i]! * curl
    }
  }
  g.t += g.S
  g.steps++
}

/** Add a soft source to E_z at a cell (adds to, rather than overwrites, the field). */
export function inject(g: Fdtd, x: number, y: number, value: number): void {
  const i = y * g.nx + x
  if (!g.pec[i]) g.ez[i] = g.ez[i]! + value * g.cb[i]!
}

/**
 * Electromagnetic energy ½Σ(ε E_z² + H_x² + H_y²). H is half a step behind E,
 * so this is not exactly constant in a closed box: it wobbles around the
 * conserved value, by more for sharper features (about 10 % for a pulse a
 * few cells wide, much less for smooth fields).
 */
export function energy(g: Fdtd): number {
  let s = 0
  for (let i = 0; i < g.ez.length; i++) s += g.eps[i]! * g.ez[i]! ** 2 + g.hx[i]! ** 2 + g.hy[i]! ** 2
  return 0.5 * s
}

/**
 * The quantity the Yee scheme conserves exactly in a lossless closed box:
 * ½Σ(ε E_z^n² + H^{n−½}·H^{n+½}). Pass the fields from before a step; the
 * grid holds H^{n+½} after it.
 */
export function yeeEnergy(g: Fdtd, ezBefore: Float64Array, hxBefore: Float64Array, hyBefore: Float64Array): number {
  let s = 0
  for (let i = 0; i < g.ez.length; i++) s += g.eps[i]! * ezBefore[i]! ** 2 + hxBefore[i]! * g.hx[i]! + hyBefore[i]! * g.hy[i]!
  return 0.5 * s
}

/**
 * Numerical dispersion of the Yee scheme: the angular frequency of a mode
 * with wavenumbers (kx, ky) in cells⁻¹, in a medium of index n.
 *   sin(ω S/2)/S = (1/n) √(sin²(kx/2) + sin²(ky/2))
 */
export function yeeOmega(kx: number, ky: number, S: number, n = 1): number {
  const r = (S / n) * Math.sqrt(Math.sin(kx / 2) ** 2 + Math.sin(ky / 2) ** 2)
  return (2 / S) * Math.asin(Math.min(1, r))
}

/**
 * Lowest cut-off of a guide between two conducting plates a width w apart.
 * E_z lies along the plates, so it must vanish on both: the lowest mode is
 * sin(πy/w), which can only propagate if ω > π/w (wavelength below 2w).
 */
export function plateCutoff(w: number): number {
  return Math.PI / w
}

/** Normal-incidence amplitude reflection coefficient from index n1 into n2. */
export function fresnelNormal(n1: number, n2: number): number {
  return (n1 - n2) / (n1 + n2)
}

/** Steering angle of a phased array: sin θ = Δφ / (k d), NaN if no beam. */
export function steeringAngle(dphi: number, wavelength: number, spacing: number): number {
  const s = (dphi * wavelength) / (2 * Math.PI * spacing)
  return Math.abs(s) <= 1 ? Math.asin(s) : NaN
}

/** A smooth turn-on so a continuous source doesn't splash broadband noise. */
export function ramp(t: number, rise: number): number {
  if (t >= rise) return 1
  const u = t / rise
  return u * u * (3 - 2 * u)
}
