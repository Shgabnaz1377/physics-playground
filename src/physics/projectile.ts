/**
 * Projectiles with quadratic air drag.
 *
 * A ball of mass m, cross-section A and drag coefficient C_d in air of
 * density ρ feels a drag force ½ ρ C_d A v² against its velocity, so
 *
 *   dv/dt = −g ŷ − k |v| v,   k = ρ C_d A / (2m)  (per metre).
 *
 * Falling straight down it approaches the terminal speed √(g/k). Without
 * drag (k = 0) the range on level ground is v² sin 2θ / g, longest at 45°.
 */

export const G = 9.81
export const AIR_DENSITY = 1.2

export interface Ball {
  name: string
  /** kg */
  mass: number
  /** m */
  diameter: number
  /** Drag coefficient. */
  cd: number
}

export const BALLS = {
  'shot-put': { name: 'shot put', mass: 7.26, diameter: 0.12, cd: 0.47 },
  baseball: { name: 'baseball', mass: 0.145, diameter: 0.074, cd: 0.35 },
  golf: { name: 'golf ball', mass: 0.0459, diameter: 0.0427, cd: 0.25 },
  football: { name: 'football', mass: 0.43, diameter: 0.22, cd: 0.25 },
  'ping-pong': { name: 'ping-pong ball', mass: 0.0027, diameter: 0.04, cd: 0.5 },
  shuttlecock: { name: 'shuttlecock', mass: 0.0051, diameter: 0.068, cd: 0.6 },
} as const satisfies Record<string, Ball>

export type BallName = keyof typeof BALLS

/** Drag constant k = ρ C_d A / (2m), in 1/m. */
export function dragK(b: Ball, rho = AIR_DENSITY): number {
  const A = (Math.PI * b.diameter * b.diameter) / 4
  return (rho * b.cd * A) / (2 * b.mass)
}

export function terminalSpeed(k: number, g = G): number {
  return k > 0 ? Math.sqrt(g / k) : Infinity
}

export interface Flight {
  /** x, y pairs every `dt`, ending exactly on the ground. */
  path: Float64Array
  dt: number
  range: number
  time: number
  maxHeight: number
  landingSpeed: number
  /** Below the horizontal, degrees. */
  landingAngle: number
}

type State = [number, number, number, number]

function deriv(s: State, k: number, g: number): State {
  const v = Math.hypot(s[2], s[3])
  return [s[2], s[3], -k * v * s[2], -g - k * v * s[3]]
}

function rk4(s: State, h: number, k: number, g: number): State {
  const a = deriv(s, k, g)
  const b = deriv([s[0] + 0.5 * h * a[0], s[1] + 0.5 * h * a[1], s[2] + 0.5 * h * a[2], s[3] + 0.5 * h * a[3]], k, g)
  const c = deriv([s[0] + 0.5 * h * b[0], s[1] + 0.5 * h * b[1], s[2] + 0.5 * h * b[2], s[3] + 0.5 * h * b[3]], k, g)
  const d = deriv([s[0] + h * c[0], s[1] + h * c[1], s[2] + h * c[2], s[3] + h * c[3]], k, g)
  return [
    s[0] + (h / 6) * (a[0] + 2 * b[0] + 2 * c[0] + d[0]),
    s[1] + (h / 6) * (a[1] + 2 * b[1] + 2 * c[1] + d[1]),
    s[2] + (h / 6) * (a[2] + 2 * b[2] + 2 * c[2] + d[2]),
    s[3] + (h / 6) * (a[3] + 2 * b[3] + 2 * c[3] + d[3]),
  ]
}

/**
 * Flies a ball launched at speed v0 (m/s) and angle (degrees) from height h0
 * until it lands, with RK4 steps of dt; the last step is cut so that it ends
 * on the ground.
 */
export function fly(v0: number, angleDeg: number, k: number, opts: { h0?: number; dt?: number; g?: number; maxTime?: number } = {}): Flight {
  const { h0 = 0, dt = 0.005, g = G, maxTime = 120 } = opts
  const th = (angleDeg * Math.PI) / 180
  let s: State = [0, h0, v0 * Math.cos(th), v0 * Math.sin(th)]
  const pts: number[] = [s[0], s[1]]
  let maxH = h0
  let t = 0
  for (let i = 0; i < maxTime / dt; i++) {
    const n = rk4(s, dt, k, g)
    if (n[1] < 0 && t > 0) {
      // Bisect the step for the moment y = 0.
      let lo = 0
      let hi = dt
      for (let j = 0; j < 50; j++) {
        const mid = 0.5 * (lo + hi)
        if (rk4(s, mid, k, g)[1] > 0) lo = mid
        else hi = mid
      }
      const f = rk4(s, 0.5 * (lo + hi), k, g)
      t += 0.5 * (lo + hi)
      pts.push(f[0], 0)
      const v = Math.hypot(f[2], f[3])
      return {
        path: Float64Array.from(pts),
        dt,
        range: f[0],
        time: t,
        maxHeight: maxH,
        landingSpeed: v,
        landingAngle: (Math.atan2(-f[3], f[2]) * 180) / Math.PI,
      }
    }
    s = n
    t += dt
    maxH = Math.max(maxH, s[1])
    pts.push(s[0], s[1])
  }
  return { path: Float64Array.from(pts), dt, range: s[0], time: t, maxHeight: maxH, landingSpeed: NaN, landingAngle: NaN }
}

/** Range in vacuum on level ground. */
export function vacuumRange(v0: number, angleDeg: number, g = G): number {
  return (v0 * v0 * Math.sin((2 * angleDeg * Math.PI) / 180)) / g
}

/** The launch angle (degrees) with the longest range, by golden-section search. */
export function bestAngle(v0: number, k: number, h0 = 0): { angle: number; range: number } {
  const range = (a: number) => fly(v0, a, k, { h0, dt: 0.01 }).range
  let a = 1
  let b = 89
  const r = (Math.sqrt(5) - 1) / 2
  let c = b - r * (b - a)
  let d = a + r * (b - a)
  let fc = range(c)
  let fd = range(d)
  for (let i = 0; i < 40; i++) {
    if (fc > fd) {
      b = d
      d = c
      fd = fc
      c = b - r * (b - a)
      fc = range(c)
    } else {
      a = c
      c = d
      fc = fd
      d = a + r * (b - a)
      fd = range(d)
    }
  }
  const angle = 0.5 * (a + b)
  return { angle, range: range(angle) }
}
