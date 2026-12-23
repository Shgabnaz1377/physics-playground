/**
 * A two-dimensional ideal gas in a cylinder closed by a moving piston, run through a Carnot cycle.
 *
 * Particles fly freely and bounce off the walls. Random binary collisions (as in direct simulation
 * Monte Carlo) conserve energy and momentum and keep the velocities isotropic. The floor can touch a
 * heat bath, which re-emits each particle that hits it with the bath's wall distribution. Units: the
 * particle mass and Boltzmann's constant are 1, so the mean kinetic energy per particle is T
 * (two degrees of freedom), P A = N T, and adiabats follow T A = const (γ = 2).
 */
import { gaussian } from '@/lib/random'

export interface Gas {
  n: number
  x: Float64Array
  y: Float64Array
  vx: Float64Array
  vy: Float64Array
  /** Width of the cylinder. */
  width: number
  /** Height of the piston. */
  h: number
  /** Piston velocity (positive = expanding). */
  u: number
  /** Temperature of the bath touching the floor, or 0 when the floor is insulated. */
  bath: number
  /** Collisions per particle per unit time. */
  collisionRate: number
  /** Work done by the gas on the piston, and heat taken from the bath, since the last reset. */
  work: number
  heat: number
  /** Momentum given to the piston (for measuring pressure). */
  impulse: number
  rnd: () => number
}

export function createGas(n: number, width: number, h: number, T: number, rnd: () => number): Gas {
  const g: Gas = {
    n,
    x: new Float64Array(n),
    y: new Float64Array(n),
    vx: new Float64Array(n),
    vy: new Float64Array(n),
    width,
    h,
    u: 0,
    bath: 0,
    collisionRate: 4,
    work: 0,
    heat: 0,
    impulse: 0,
    rnd,
  }
  const s = Math.sqrt(T)
  for (let i = 0; i < n; i++) {
    g.x[i] = rnd() * width
    g.y[i] = rnd() * h
    g.vx[i] = s * gaussian(rnd)
    g.vy[i] = s * gaussian(rnd)
  }
  return g
}

export function kinetic(g: Gas): number {
  let e = 0
  for (let i = 0; i < g.n; i++) e += 0.5 * (g.vx[i]! ** 2 + g.vy[i]! ** 2)
  return e
}

/** Kinetic temperature: mean kinetic energy per particle (two degrees of freedom, k = 1). */
export function temperature(g: Gas): number {
  return kinetic(g) / g.n
}

/** Area (the 2D volume) of the gas. */
export function area(g: Gas): number {
  return g.width * g.h
}

/** Advance the gas by dt: free flight, wall and piston reflections, bath re-emission, collisions. */
export function advance(g: Gas, dt: number): void {
  const { n, x, y, vx, vy, width, rnd } = g
  g.h += g.u * dt
  const h = g.h
  const u = g.u
  for (let i = 0; i < n; i++) {
    let xi = x[i]! + vx[i]! * dt
    let yi = y[i]! + vy[i]! * dt
    if (xi < 0) {
      xi = -xi
      vx[i] = -vx[i]!
    } else if (xi > width) {
      xi = 2 * width - xi
      vx[i] = -vx[i]!
    }
    if (yi < 0) {
      if (g.bath > 0) {
        // Re-emit from the bath: flux-weighted normal speed, Gaussian tangential speed.
        const e0 = 0.5 * (vx[i]! ** 2 + vy[i]! ** 2)
        const s = Math.sqrt(g.bath)
        vy[i] = s * Math.sqrt(-2 * Math.log(1 - rnd()))
        vx[i] = s * gaussian(rnd)
        g.heat += 0.5 * (vx[i]! ** 2 + vy[i]! ** 2) - e0
        yi = Math.min(-yi, h * 0.5)
      } else {
        yi = -yi
        vy[i] = -vy[i]!
      }
    } else if (yi > h && vy[i]! > u) {
      // Elastic bounce off the moving piston: in its frame the normal velocity reverses.
      const v0 = vy[i]!
      const v1 = 2 * u - v0
      g.work += 0.5 * (v0 * v0 - v1 * v1)
      g.impulse += v0 - v1
      vy[i] = v1
      yi = 2 * h - yi
    }
    if (yi > h) yi = h
    x[i] = xi
    y[i] = yi
  }
  // Random binary collisions: rotate each chosen pair's relative velocity to a random direction.
  let m = (g.collisionRate * n * dt) / 2
  while (m > 0) {
    if (m < 1 && rnd() > m) break
    m -= 1
    const a = Math.floor(rnd() * n)
    let b = Math.floor(rnd() * (n - 1))
    if (b >= a) b++
    const cx = 0.5 * (vx[a]! + vx[b]!)
    const cy = 0.5 * (vy[a]! + vy[b]!)
    const rx = vx[a]! - vx[b]!
    const ry = vy[a]! - vy[b]!
    const r = 0.5 * Math.hypot(rx, ry)
    const th = 2 * Math.PI * rnd()
    vx[a] = cx + r * Math.cos(th)
    vy[a] = cy + r * Math.sin(th)
    vx[b] = cx - r * Math.cos(th)
    vy[b] = cy - r * Math.sin(th)
  }
}

// ---- The Carnot cycle --------------------------------------------------------------------------

export type Stage = 0 | 1 | 2 | 3
export const STAGE_NAMES = ['isothermal expansion (hot bath)', 'adiabatic expansion', 'isothermal compression (cold bath)', 'adiabatic compression']

/** Piston heights at the four corners of an ideal Carnot cycle with γ = 2 (T·A constant on adiabats). */
export function carnotCorners(h1: number, ratio: number, Th: number, Tc: number): [number, number, number, number] {
  const h2 = h1 * ratio
  return [h1, h2, (h2 * Th) / Tc, (h1 * Th) / Tc]
}

/** Ideal work per cycle, N(Th − Tc) ln r, and heat from the hot bath, N Th ln r. */
export function carnotIdeal(n: number, ratio: number, Th: number, Tc: number): { work: number; heat: number; efficiency: number } {
  const L = Math.log(ratio)
  return { work: n * (Th - Tc) * L, heat: n * Th * L, efficiency: 1 - Tc / Th }
}

export interface Engine {
  gas: Gas
  stage: Stage
  corners: [number, number, number, number]
  Th: number
  Tc: number
  speed: number
  /** Totals for the cycle in progress and the last completed one. */
  cycleWork: number
  cycleHeatIn: number
  last: { work: number; heatIn: number } | null
  cycles: number
}

/** Start the engine at corner 1 (smallest volume, hot), equilibrated with the hot bath. */
export function createEngine(n: number, h1: number, ratio: number, Th: number, Tc: number, speed: number, rnd: () => number): Engine {
  const gas = createGas(n, 1, h1, Th, rnd)
  const e: Engine = { gas, stage: 0, corners: carnotCorners(h1, ratio, Th, Tc), Th, Tc, speed, cycleWork: 0, cycleHeatIn: 0, last: null, cycles: 0 }
  enterStage(e, 0)
  return e
}

function enterStage(e: Engine, s: Stage) {
  e.stage = s
  const g = e.gas
  g.bath = s === 0 ? e.Th : s === 2 ? e.Tc : 0
  g.u = s === 0 || s === 1 ? e.speed : -e.speed
}

/** Advance the engine, moving to the next stage when the piston reaches the next corner. */
export function runEngine(e: Engine, dt: number): void {
  const g = e.gas
  const target = e.corners[(e.stage + 1) % 4]!
  const w0 = g.work
  const q0 = g.heat
  // Do not overshoot the corner.
  const remaining = (target - g.h) / g.u
  const step = remaining > 0 && remaining < dt ? remaining : dt
  advance(g, step)
  e.cycleWork += g.work - w0
  if (e.stage === 0) e.cycleHeatIn += g.heat - q0
  if ((g.u > 0 && g.h >= target - 1e-12) || (g.u < 0 && g.h <= target + 1e-12)) {
    g.h = target
    const next = ((e.stage + 1) % 4) as Stage
    if (next === 0) {
      e.last = { work: e.cycleWork, heatIn: e.cycleHeatIn }
      e.cycles++
      e.cycleWork = 0
      e.cycleHeatIn = 0
    }
    enterStage(e, next)
  }
}
