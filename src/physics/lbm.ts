/**
 * Lattice Boltzmann method, D2Q9 with BGK collisions.
 *
 * Each cell stores nine populations f_k, the density of particles moving with lattice velocity
 * c_k. One step streams every population one cell along its velocity, then relaxes it towards a
 * local equilibrium with relaxation time τ. Mass and momentum are conserved by the collision, and
 * the Chapman–Enskog expansion shows that the moments obey the Navier–Stokes equations with
 * kinematic viscosity ν = (τ − ½)/3 in lattice units (Δx = Δt = 1, sound speed 1/√3).
 *
 * Walls use halfway bounce-back: a population that would stream into a solid cell comes back
 * reversed to where it started, which puts a no-slip wall half a cell beyond the last fluid node.
 * A body force F (to drive channel flow) enters through Guo's forcing term.
 */

export const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1] as const
export const CY = [0, 0, 1, 0, -1, 1, 1, -1, -1] as const
export const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36] as const
/** Index of the opposite velocity: c_{OPP[k]} = −c_k. */
export const OPP = [0, 3, 4, 1, 2, 7, 8, 5, 6] as const

export interface Lattice {
  nx: number
  ny: number
  tau: number
  /** Populations, structure of arrays: f[k * nx * ny + y * nx + x]. */
  f: Float64Array
  tmp: Float64Array
  /** 1 where the cell is solid. */
  solid: Uint8Array
  rho: Float64Array
  ux: Float64Array
  uy: Float64Array
  /** Periodic in x (otherwise a velocity inlet at x = 0 and an open outlet at x = nx − 1). */
  periodicX: boolean
  /** Periodic in y (otherwise walls just outside y = 0 and y = ny − 1). */
  periodicY: boolean
  /** When not periodic in y: free-slip (mirror) walls instead of no-slip ones. */
  slipY: boolean
  /** Where each population is pulled from during streaming; rebuilt when `dirty` is set. */
  src: Int32Array
  /** Set after changing `solid` so that the streaming table is rebuilt. */
  dirty: boolean
  /** Inlet speed when not periodic in x. */
  inlet: number
  fx: number
  fy: number
  steps: number
}

export function viscosity(tau: number): number {
  return (tau - 0.5) / 3
}

export function tauFor(nu: number): number {
  return 3 * nu + 0.5
}

/** Equilibrium population k for density ρ and velocity (ux, uy). */
export function feq(k: number, rho: number, ux: number, uy: number): number {
  const cu = CX[k]! * ux + CY[k]! * uy
  return W[k]! * rho * (1 + 3 * cu + 4.5 * cu * cu - 1.5 * (ux * ux + uy * uy))
}

export function createLattice(
  nx: number,
  ny: number,
  tau: number,
  opts: Partial<Pick<Lattice, 'periodicX' | 'periodicY' | 'slipY' | 'inlet' | 'fx' | 'fy'>> = {},
): Lattice {
  const n = nx * ny
  const lat: Lattice = {
    nx,
    ny,
    tau,
    f: new Float64Array(9 * n),
    tmp: new Float64Array(9 * n),
    solid: new Uint8Array(n),
    rho: new Float64Array(n).fill(1),
    ux: new Float64Array(n),
    uy: new Float64Array(n),
    periodicX: opts.periodicX ?? true,
    periodicY: opts.periodicY ?? true,
    slipY: opts.slipY ?? false,
    src: new Int32Array(9 * n),
    dirty: true,
    inlet: opts.inlet ?? 0,
    fx: opts.fx ?? 0,
    fy: opts.fy ?? 0,
    steps: 0,
  }
  initialise(lat, () => [1, lat.periodicX ? 0 : lat.inlet, 0])
  return lat
}

/** Sets every cell to equilibrium with the density and velocity returned by `field(x, y)`. */
export function initialise(lat: Lattice, field: (x: number, y: number) => [number, number, number]): void {
  const { nx, ny, f } = lat
  const n = nx * ny
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const i = y * nx + x
      let [rho, ux, uy] = field(x, y)
      if (lat.solid[i]) {
        rho = 1
        ux = 0
        uy = 0
      }
      lat.rho[i] = rho
      lat.ux[i] = ux
      lat.uy[i] = uy
      for (let k = 0; k < 9; k++) f[k * n + i] = feq(k, rho, ux, uy)
    }
  }
  lat.steps = 0
}

/** Index of the velocity mirrored in y: c = (cx, −cy). */
const MIRROR_Y = [0, 1, 4, 3, 2, 8, 7, 6, 5] as const

/**
 * Precomputes, for every cell and velocity, the index in `f` that streaming pulls from, so that
 * the inner loop is a plain gather. Bounce-back, mirror walls and the outlet are all encoded here.
 */
export function buildStreaming(lat: Lattice): void {
  const { nx, ny, solid, periodicX, periodicY, slipY, src } = lat
  const n = nx * ny
  for (let k = 0; k < 9; k++) {
    const cx = CX[k]!
    const cy = CY[k]!
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const i = y * nx + x
        // Outlet: zero gradient, i.e. pull exactly what the column upstream pulls.
        const xx = !periodicX && x === nx - 1 ? nx - 2 : x
        const ii = y * nx + xx
        let sx = xx - cx
        let sy = y - cy
        let kk = k
        let bounce = false
        if (sy < 0 || sy >= ny) {
          if (periodicY) sy = (sy + ny) % ny
          else if (slipY) {
            // Mirror wall: the population arrives with its y velocity reversed, from beside us.
            sy = y
            kk = MIRROR_Y[k]!
          } else bounce = true
        }
        if (sx < 0 || sx >= nx) {
          if (periodicX) sx = (sx + nx) % nx
          else {
            // Inlet column: overwritten after the step, so anything finite will do.
            src[k * n + i] = k * n + i
            continue
          }
        }
        if (bounce || solid[sy * nx + sx]) src[k * n + i] = OPP[k]! * n + ii
        else src[k * n + i] = kk * n + sy * nx + sx
      }
    }
  }
  lat.dirty = false
}

/** Advances the lattice by one time step: stream (pull) and collide in one pass. */
export function step(lat: Lattice): void {
  if (lat.dirty) buildStreaming(lat)
  const { nx, ny, solid, src, tau, rho: R, ux: UX, uy: UY } = lat
  const f = lat.f
  const out = lat.tmp
  const n = nx * ny
  const omega = 1 / tau
  const fx = lat.fx
  const fy = lat.fy
  const forced = fx !== 0 || fy !== 0
  const pre = 1 - omega / 2
  const n2 = 2 * n
  const n3 = 3 * n
  const n4 = 4 * n
  const n5 = 5 * n
  const n6 = 6 * n
  const n7 = 7 * n
  const n8 = 8 * n
  for (let i = 0; i < n; i++) {
    if (solid[i]) {
      UX[i] = 0
      UY[i] = 0
      R[i] = 1
      continue
    }
    const f0 = f[src[i]!]!
    const f1 = f[src[n + i]!]!
    const f2 = f[src[n2 + i]!]!
    const f3 = f[src[n3 + i]!]!
    const f4 = f[src[n4 + i]!]!
    const f5 = f[src[n5 + i]!]!
    const f6 = f[src[n6 + i]!]!
    const f7 = f[src[n7 + i]!]!
    const f8 = f[src[n8 + i]!]!
    const rho = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8
    const ux = (f1 - f3 + f5 - f6 - f7 + f8 + fx / 2) / rho
    const uy = (f2 - f4 + f5 + f6 - f7 - f8 + fy / 2) / rho
    R[i] = rho
    UX[i] = ux
    UY[i] = uy
    const usq = 1.5 * (ux * ux + uy * uy)
    const r9 = (rho * 4) / 9
    const r36 = rho / 36
    const r9b = rho / 9
    const a = 1 - usq
    // Rest, axis and diagonal equilibria written out (c·u for each velocity).
    const e1 = ux
    const e2 = uy
    const e5 = ux + uy
    const e6 = uy - ux
    out[i] = f0 + omega * (r9 * a - f0)
    out[n + i] = f1 + omega * (r9b * (a + 3 * e1 + 4.5 * e1 * e1) - f1)
    out[n2 + i] = f2 + omega * (r9b * (a + 3 * e2 + 4.5 * e2 * e2) - f2)
    out[n3 + i] = f3 + omega * (r9b * (a - 3 * e1 + 4.5 * e1 * e1) - f3)
    out[n4 + i] = f4 + omega * (r9b * (a - 3 * e2 + 4.5 * e2 * e2) - f4)
    out[n5 + i] = f5 + omega * (r36 * (a + 3 * e5 + 4.5 * e5 * e5) - f5)
    out[n6 + i] = f6 + omega * (r36 * (a + 3 * e6 + 4.5 * e6 * e6) - f6)
    out[n7 + i] = f7 + omega * (r36 * (a - 3 * e5 + 4.5 * e5 * e5) - f7)
    out[n8 + i] = f8 + omega * (r36 * (a - 3 * e6 + 4.5 * e6 * e6) - f8)
    if (forced) {
      for (let k = 0; k < 9; k++) {
        const cx = CX[k]!
        const cy = CY[k]!
        const cu = cx * ux + cy * uy
        out[k * n + i]! += pre * W[k]! * (3 * ((cx - ux) * fx + (cy - uy) * fy) + 9 * cu * (cx * fx + cy * fy))
      }
    }
  }
  if (!lat.periodicX) {
    // Inlet: equilibrium at the prescribed speed.
    for (let y = 0; y < ny; y++) {
      const i0 = y * nx
      if (solid[i0]) continue
      for (let k = 0; k < 9; k++) out[k * n + i0] = feq(k, 1, lat.inlet, 0)
      R[i0] = 1
      UX[i0] = lat.inlet
      UY[i0] = 0
    }
  }
  // Solid cells keep their (unused) populations so that totals stay well defined.
  for (let i = 0; i < n; i++) if (solid[i]) for (let k = 0; k < 9; k++) out[k * n + i] = f[k * n + i]!
  lat.tmp = f
  lat.f = out
  lat.steps++
}

/** Total mass Σρ over the fluid cells. */
export function totalMass(lat: Lattice): number {
  const n = lat.nx * lat.ny
  let m = 0
  for (let i = 0; i < n; i++) {
    if (lat.solid[i]) continue
    for (let k = 0; k < 9; k++) m += lat.f[k * n + i]!
  }
  return m
}

/** Vorticity ∂u_y/∂x − ∂u_x/∂y by central differences (zero on the border and in solids). */
export function vorticity(lat: Lattice, out: Float32Array): void {
  const { nx, ny, ux, uy, solid } = lat
  out.fill(0)
  for (let y = 1; y < ny - 1; y++) {
    for (let x = 1; x < nx - 1; x++) {
      const i = y * nx + x
      if (solid[i]) continue
      out[i] = (uy[i + 1]! - uy[i - 1]! - ux[i + nx]! + ux[i - nx]!) / 2
    }
  }
}

/** Marks a filled disc as solid. */
export function addDisc(lat: Lattice, cx: number, cy: number, r: number): void {
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(lat.ny - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(lat.nx - 1, Math.ceil(cx + r)); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) lat.solid[y * lat.nx + x] = 1
    }
  }
  lat.dirty = true
}

/**
 * Force on the solid cells by momentum exchange: every population that bounces off a wall
 * transfers 2 f c to it. Call right after `step`, which leaves the post-collision populations.
 */
export function wallForce(lat: Lattice): [number, number] {
  const { nx, ny, f, solid } = lat
  const n = nx * ny
  let Fx = 0
  let Fy = 0
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const i = y * nx + x
      if (solid[i]) continue
      for (let k = 1; k < 9; k++) {
        let tx = x + CX[k]!
        let ty = y + CY[k]!
        if (tx < 0 || tx >= nx) {
          if (!lat.periodicX) continue
          tx = (tx + nx) % nx
        }
        if (ty < 0 || ty >= ny) {
          if (!lat.periodicY) continue
          ty = (ty + ny) % ny
        }
        if (!solid[ty * nx + tx]) continue
        const v = f[k * n + i]!
        Fx += 2 * v * CX[k]!
        Fy += 2 * v * CY[k]!
      }
    }
  }
  return [Fx, Fy]
}

/** Strouhal number measured for an unconfined cylinder, 49 < Re < 178 (Williamson's 1988 fit). */
export function strouhalWilliamson(re: number): number {
  return -3.3265 / re + 0.1816 + 1.6e-4 * re
}
