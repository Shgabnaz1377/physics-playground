/**
 * Motion seen from a rotating frame: the Coriolis and centrifugal forces.
 *
 * A frame turning at angular speed Ω (anticlockwise seen from above) sees a free
 * body accelerate as
 *   a' = −2 Ω × v' + Ω² r'   (Coriolis + centrifugal, in the plane),
 * even though in the inertial frame it moves in a straight line.
 */

export interface State2 {
  x: number
  y: number
  vx: number
  vy: number
}

/** Rotate a point by angle a (anticlockwise). */
export function rotate(x: number, y: number, a: number): [number, number] {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [c * x - s * y, s * x + c * y]
}

/**
 * A ball moving freely (straight line) in the inertial frame, seen from a frame
 * rotating at Ω that coincided with it at t = 0: rotate its position by −Ωt.
 */
export function straightInRotatingFrame(x0: number, y0: number, vx: number, vy: number, omega: number, t: number): [number, number] {
  return rotate(x0 + vx * t, y0 + vy * t, -omega * t)
}

/** Velocity in the rotating frame of something with inertial velocity v at position r: v' = v − Ω × r. */
export function toRotatingVelocity(x: number, y: number, vx: number, vy: number, omega: number): [number, number] {
  return [vx + omega * y, vy - omega * x]
}

/** One RK4 step of the rotating-frame equations of motion of a free body. */
export function rotatingStep(s: State2, omega: number, dt: number): State2 {
  const f = (q: State2): State2 => ({
    x: q.vx,
    y: q.vy,
    // −2Ω × v' with Ω along +z: (2Ω vy, −2Ω vx); centrifugal Ω² r.
    vx: 2 * omega * q.vy + omega * omega * q.x,
    vy: -2 * omega * q.vx + omega * omega * q.y,
  })
  const add = (a: State2, b: State2, h: number): State2 => ({ x: a.x + h * b.x, y: a.y + h * b.y, vx: a.vx + h * b.vx, vy: a.vy + h * b.vy })
  const k1 = f(s)
  const k2 = f(add(s, k1, dt / 2))
  const k3 = f(add(s, k2, dt / 2))
  const k4 = f(add(s, k3, dt))
  return {
    x: s.x + (dt / 6) * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
    y: s.y + (dt / 6) * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
    vx: s.vx + (dt / 6) * (k1.vx + 2 * k2.vx + 2 * k3.vx + k4.vx),
    vy: s.vy + (dt / 6) * (k1.vy + 2 * k2.vy + 2 * k3.vy + k4.vy),
  }
}

/**
 * Foucault's pendulum, small swings, in the local frame (x east, y north) at
 * latitude φ on a planet turning at Ω: only the vertical part Ω sin φ matters,
 *   ẍ = −ω₀² x + 2 Ω sinφ ẏ,   ÿ = −ω₀² y − 2 Ω sinφ ẋ.
 */
export function foucaultStep(s: State2, w0: number, omegaZ: number, dt: number): State2 {
  const f = (q: State2): State2 => ({
    x: q.vx,
    y: q.vy,
    vx: -w0 * w0 * q.x + 2 * omegaZ * q.vy,
    vy: -w0 * w0 * q.y - 2 * omegaZ * q.vx,
  })
  const add = (a: State2, b: State2, h: number): State2 => ({ x: a.x + h * b.x, y: a.y + h * b.y, vx: a.vx + h * b.vx, vy: a.vy + h * b.vy })
  const k1 = f(s)
  const k2 = f(add(s, k1, dt / 2))
  const k3 = f(add(s, k2, dt / 2))
  const k4 = f(add(s, k3, dt))
  return {
    x: s.x + (dt / 6) * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
    y: s.y + (dt / 6) * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
    vx: s.vx + (dt / 6) * (k1.vx + 2 * k2.vx + 2 * k3.vx + k4.vx),
    vy: s.vy + (dt / 6) * (k1.vy + 2 * k2.vy + 2 * k3.vy + k4.vy),
  }
}

/**
 * Exact small-swing solution released from rest at (A, 0): the swing plane turns
 * clockwise (seen from above, northern hemisphere) at Ω sin φ while the bob
 * swings at √(ω₀² + Ω_z²).
 */
export function foucaultExact(A: number, w0: number, omegaZ: number, t: number): [number, number] {
  const w = Math.sqrt(w0 * w0 + omegaZ * omegaZ)
  // In a frame turning with the plane the motion is x = A cos wt + (Ω_z A / w) sin wt (a thin ellipse, here
  // released from rest in the Earth frame), then rotated by −Ω_z t.
  const xr = A * Math.cos(w * t)
  const yr = ((omegaZ * A) / w) * Math.sin(w * t)
  return rotate(xr, yr, -omegaZ * t)
}

/** Sidereal day in seconds, and the Foucault period at latitude φ (degrees): one sidereal day / sin φ. */
export const SIDEREAL_DAY = 86164.1
export const EARTH_OMEGA = (2 * Math.PI) / SIDEREAL_DAY
export function foucaultPeriodHours(latDeg: number): number {
  const s = Math.abs(Math.sin((latDeg * Math.PI) / 180))
  return s < 1e-9 ? Infinity : SIDEREAL_DAY / s / 3600
}

/** Angle of the swing plane from the principal axis of the motion's spread (radians, 0..π). */
export function swingAngle(pts: { x: number; y: number }[]): number {
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const p of pts) {
    sxx += p.x * p.x
    syy += p.y * p.y
    sxy += p.x * p.y
  }
  const a = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  return (a + Math.PI) % Math.PI
}

/**
 * A throw on a carousel of radius R turning at Ω: from the edge at (−R, 0) or
 * the centre, with speed v relative to the thrower, aimed `aim` radians
 * anticlockwise from straight across (+x). Returns the inertial start.
 */
export function carouselThrow(R: number, omega: number, v: number, aim: number, from: 'edge' | 'centre'): State2 {
  const x = from === 'edge' ? -R : 0
  const y = 0
  // Inertial velocity = velocity relative to the carousel + Ω × r.
  return { x, y, vx: v * Math.cos(aim) - omega * y, vy: v * Math.sin(aim) + omega * x }
}

/** When a straight inertial path from inside a circle of radius R first reaches it. */
export function exitTime(s: State2, R: number): number {
  const a = s.vx * s.vx + s.vy * s.vy
  const b = 2 * (s.x * s.vx + s.y * s.vy)
  const c = s.x * s.x + s.y * s.y - R * R
  const disc = b * b - 4 * a * c
  if (a === 0 || disc < 0) return Infinity
  const t1 = (-b + Math.sqrt(disc)) / (2 * a)
  return t1 > 1e-9 ? t1 : Infinity
}

/** Where the ball leaves the carousel, in carousel coordinates, as an angle round the rim (0 = the catcher at (R, 0)). */
export function landingAngle(R: number, omega: number, v: number, aim: number, from: 'edge' | 'centre'): number {
  const s = carouselThrow(R, omega, v, aim, from)
  const t = exitTime(s, R)
  const [x, y] = straightInRotatingFrame(s.x, s.y, s.vx, s.vy, omega, t)
  return Math.atan2(y, x)
}

/** The aim (radians) that lands on the catcher opposite, by bisection over (−π/2, π/2); NaN if none. */
export function aimToHit(R: number, omega: number, v: number, from: 'edge' | 'centre'): number {
  let lo = -Math.PI / 2 + 1e-6
  let hi = Math.PI / 2 - 1e-6
  const f = (a: number) => landingAngle(R, omega, v, a, from)
  let flo = f(lo)
  const fhi = f(hi)
  if (flo * fhi > 0) return NaN
  for (let k = 0; k < 80; k++) {
    const m = (lo + hi) / 2
    const fm = f(m)
    if (fm * flo <= 0) hi = m
    else {
      lo = m
      flo = fm
    }
  }
  return (lo + hi) / 2
}
