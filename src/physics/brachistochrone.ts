/**
 * Beads sliding without friction along curves, from rest, under gravity.
 *
 * Coordinates: x to the right, y measured DOWN from the start A = (0, 0). On any
 * curve the speed after dropping a height y is v = √(2 g y). A curve is stored as
 * a polyline; on each straight piece the acceleration is constant, so the time
 * across it is exactly 2L / (v₁ + v₂) and positions in between are exact too.
 */

export interface Pt {
  x: number
  y: number
}

export interface Track {
  pts: Pt[]
  /** Arc length at each point. */
  s: Float64Array
  /** Time at which a bead released at rest from pts[0] reaches each point (∞ if it can't). */
  t: Float64Array
  g: number
}

export function makeTrack(pts: Pt[], g = 9.81, y0 = 0): Track {
  const n = pts.length
  const s = new Float64Array(n)
  const t = new Float64Array(n)
  const v = (y: number) => Math.sqrt(Math.max(0, 2 * g * (y - y0)))
  for (let i = 1; i < n; i++) {
    const a = pts[i - 1]!
    const b = pts[i]!
    const L = Math.hypot(b.x - a.x, b.y - a.y)
    s[i] = s[i - 1]! + L
    const vs = v(a.y) + v(b.y)
    // A point above the start can never be reached (no friction, but no extra energy either).
    t[i] = b.y < y0 - 1e-12 ? Infinity : t[i - 1]! + (L === 0 ? 0 : vs > 0 ? (2 * L) / vs : Infinity)
  }
  return { pts, s, t, g }
}

/** Total time to the end of the track. */
export const travelTime = (tr: Track) => tr.t[tr.t.length - 1]!

/**
 * Where the bead is at time `time`: position and speed. After the end it stays at
 * the end; on a track that climbs above the start it stalls where its speed runs out.
 */
export function positionAt(tr: Track, time: number, y0 = 0): { x: number; y: number; v: number; done: boolean } {
  const { pts, t, g } = tr
  const n = pts.length
  if (time >= t[n - 1]!) {
    const e = pts[n - 1]!
    return { x: e.x, y: e.y, v: Math.sqrt(Math.max(0, 2 * g * (e.y - y0))), done: true }
  }
  // Binary search for the piece.
  let lo = 0
  let hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (t[mid]! <= time) lo = mid
    else hi = mid
  }
  const a = pts[lo]!
  const b = pts[hi]!
  const L = Math.hypot(b.x - a.x, b.y - a.y)
  const v1 = Math.sqrt(Math.max(0, 2 * g * (a.y - y0)))
  const acc = L > 0 ? (g * (b.y - a.y)) / L : 0
  let tau = time - t[lo]!
  // On a piece it can't finish (it climbs above the start), the bead stops where its speed runs out.
  if (acc < 0) tau = Math.min(tau, v1 / -acc)
  const d = Math.min(L, v1 * tau + 0.5 * acc * tau * tau)
  const f = L > 0 ? d / L : 0
  return { x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y), v: v1 + acc * tau, done: false }
}

/** Sample a parametric curve on [0, 1] into n pieces. */
export function sample(fn: (u: number) => Pt, n = 400): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => fn(i / n))
}

/** Solve for the cycloid through A = 0 and B: returns the rolling radius r and end angle θ. */
export function cycloidThrough(B: Pt): { r: number; theta: number } {
  // (θ − sin θ) / (1 − cos θ) = B.x / B.y, increasing in θ on (0, 2π).
  const target = B.x / B.y
  let lo = 1e-9
  let hi = 2 * Math.PI - 1e-9
  for (let i = 0; i < 200; i++) {
    const m = (lo + hi) / 2
    if ((m - Math.sin(m)) / (1 - Math.cos(m)) < target) lo = m
    else hi = m
  }
  const theta = (lo + hi) / 2
  return { r: B.y / (1 - Math.cos(theta)), theta }
}

/** The brachistochrone's exact time from A to B: θ √(r / g). */
export function cycloidTime(B: Pt, g = 9.81): number {
  const { r, theta } = cycloidThrough(B)
  return theta * Math.sqrt(r / g)
}

/**
 * Sample the cycloid evenly in θ, except that pieces near the start are made
 * finer (θ ∝ u²) so the infinite-slope start is resolved.
 */
export function cycloidPoints(B: Pt, n = 400): Pt[] {
  const { r, theta } = cycloidThrough(B)
  return sample((u) => {
    const th = theta * u * u
    return { x: r * (th - Math.sin(th)), y: r * (1 - Math.cos(th)) }
  }, n)
}

export function straightPoints(B: Pt): Pt[] {
  return [
    { x: 0, y: 0 },
    { x: B.x, y: B.y },
  ]
}

/** Exact time down a straight ramp: √(2L / (g sin α)). */
export function straightTime(B: Pt, g = 9.81): number {
  const L = Math.hypot(B.x, B.y)
  return Math.sqrt((2 * L * L) / (g * B.y))
}

/** Circular arc through A and B whose tangent at A is vertical (centre level with A). */
export function arcPoints(B: Pt, n = 400): Pt[] {
  const c = (B.x * B.x + B.y * B.y) / (2 * B.x)
  const end = Math.atan2(B.y, B.x - c)
  // Angles are measured at the centre (c, 0): A is at π and B at `end`.
  // Finer pieces near A, where the arc starts vertical.
  return sample((u) => {
    const a = Math.PI - (Math.PI - end) * u * u
    return { x: c + c * Math.cos(a), y: c * Math.sin(a) }
  }, n)
}

/** Drop straight down to B's depth, then run flat to B: the "fall first" extreme. */
export function dropPoints(B: Pt, bend = 0.15): Pt[] {
  // A rounded corner of radius bend·B.y, so the bead doesn't stop dead at the corner.
  const rad = Math.min(bend * B.y, B.x * 0.5)
  const out: Pt[] = [{ x: 0, y: 0 }]
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI - (i / 40) * (Math.PI / 2)
    out.push({ x: rad + rad * Math.cos(a), y: B.y - rad + rad * Math.sin(a) })
  }
  out.push({ x: B.x, y: B.y })
  return out
}

/** A cubic Bézier from A to B with two draggable handles. */
export function bezierPoints(B: Pt, c1: Pt, c2: Pt, n = 400): Pt[] {
  return sample((u) => {
    // A is the origin, so its (1 − u)³ term drops out.
    const v = 1 - u
    const b = 3 * v * v * u
    const c = 3 * v * u * u
    const d = u * u * u
    return { x: b * c1.x + c * c2.x + d * B.x, y: b * c1.y + c * c2.y + d * B.y }
  }, n)
}

/**
 * The tautochrone: a cycloid bowl whose lowest point is at (πr, 2r). A bead let
 * go from rest anywhere on it reaches the bottom after π √(r/g), whatever the height.
 * Returns the part of the bowl from the release angle θ0 down to the bottom.
 */
export function tautochronePoints(r: number, theta0: number, n = 300): Pt[] {
  return sample((u) => {
    const th = theta0 + (Math.PI - theta0) * u
    return { x: r * (th - Math.sin(th)), y: r * (1 - Math.cos(th)) }
  }, n)
}

/**
 * Exact motion in the cycloid bowl x = r(θ − sin θ), y = r(1 − cos θ), bottom at θ = π.
 * The arc length from the bottom is σ = −4r cos(θ/2), and the bead moves with
 * σ(t) = σ₀ cos(ωt), ω = √(g / 4r): simple harmonic whatever the amplitude.
 */
export function tautochroneAt(r: number, theta0: number, time: number, g = 9.81): number {
  const sigma0 = -4 * r * Math.cos(theta0 / 2)
  const sigma = sigma0 * Math.cos(Math.sqrt(g / (4 * r)) * time)
  return 2 * Math.acos(Math.max(-1, Math.min(1, -sigma / (4 * r))))
}

/**
 * A simple pendulum of length R let go from angle φ₀ (from the vertical): RK4 in
 * time, returning the time it first reaches the bottom.
 */
export function pendulumQuarter(R: number, phi0: number, g = 9.81, dt = 1e-4): number {
  let phi = phi0
  let w = 0
  let t = 0
  const f = (p: number) => -(g / R) * Math.sin(p)
  while (phi > 0 && t < 100) {
    const k1p = w
    const k1w = f(phi)
    const k2p = w + (dt / 2) * k1w
    const k2w = f(phi + (dt / 2) * k1p)
    const k3p = w + (dt / 2) * k2w
    const k3w = f(phi + (dt / 2) * k2p)
    const k4p = w + dt * k3w
    const k4w = f(phi + dt * k3p)
    const nphi = phi + (dt / 6) * (k1p + 2 * k2p + 2 * k3p + k4p)
    const nw = w + (dt / 6) * (k1w + 2 * k2w + 2 * k3w + k4w)
    if (nphi <= 0) return t + (dt * phi) / (phi - nphi)
    phi = nphi
    w = nw
    t += dt
  }
  return t
}

/** One RK4 step of a simple pendulum, for animating: returns [φ, ω]. */
export function pendulumStep(R: number, phi: number, w: number, dt: number, g = 9.81): [number, number] {
  const f = (p: number) => -(g / R) * Math.sin(p)
  const k1p = w
  const k1w = f(phi)
  const k2p = w + (dt / 2) * k1w
  const k2w = f(phi + (dt / 2) * k1p)
  const k3p = w + (dt / 2) * k2w
  const k3w = f(phi + (dt / 2) * k2p)
  const k4p = w + dt * k3w
  const k4w = f(phi + dt * k3p)
  return [phi + (dt / 6) * (k1p + 2 * k2p + 2 * k3p + k4p), w + (dt / 6) * (k1w + 2 * k2w + 2 * k3w + k4w)]
}
