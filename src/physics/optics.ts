/**
 * Geometric optics: exact 2D ray tracing through glass shapes bounded by circular arcs and straight
 * lines, with Snell's law, total internal reflection and dispersion. Lengths are in millimetres,
 * wavelengths in nanometres. The optical axis is x; y points up.
 */

export interface Ray {
  x: number
  y: number
  dx: number
  dy: number
}

export type Curve = { kind: 'circle'; cx: number; cy: number; r: number } | { kind: 'line'; px: number; py: number; nx: number; ny: number }

export interface Element {
  /** Whether a point is inside the glass. */
  inside(x: number, y: number): boolean
  /** Curves that carry the boundary (only their parts where inside() changes count). */
  curves: Curve[]
  /** Refractive index at a wavelength. */
  index(nm: number): number
}

export interface Scene {
  elements: Element[]
  /** Index of the surrounding medium. */
  ambient: number
}

/** Fraunhofer lines used for dispersion: C (red), d (yellow), F (blue). */
export const LINE_C = 656.3
export const LINE_D = 587.6
export const LINE_F = 486.1

/** Glass with index nd at 587.6 nm and Cauchy dispersion n = A + B/λ², with B that of BK7 times `disp`. */
export function cauchy(nd: number, disp = 1): (nm: number) => number {
  const B = 4200 * disp
  return (nm) => nd + B / (nm * nm) - B / (LINE_D * LINE_D)
}

/** Abbe number (n_d − 1)/(n_F − n_C): low means strong dispersion. */
export function abbe(n: (nm: number) => number): number {
  return (n(LINE_D) - 1) / (n(LINE_F) - n(LINE_C))
}

/** Snell's law in vector form. Returns the refracted direction, or null for total internal reflection. */
export function refract(dx: number, dy: number, nx: number, ny: number, n1: number, n2: number): [number, number] | null {
  // Orient the normal against the incoming ray.
  let cos = -(dx * nx + dy * ny)
  if (cos < 0) {
    nx = -nx
    ny = -ny
    cos = -cos
  }
  const eta = n1 / n2
  const k = 1 - eta * eta * (1 - cos * cos)
  if (k < 0) return null
  const a = eta * cos - Math.sqrt(k)
  return [eta * dx + a * nx, eta * dy + a * ny]
}

/** Mirror reflection of a direction about a normal. */
export function reflect(dx: number, dy: number, nx: number, ny: number): [number, number] {
  const d = dx * nx + dy * ny
  return [dx - 2 * d * nx, dy - 2 * d * ny]
}

function hitsCurve(r: Ray, c: Curve, out: number[]): void {
  if (c.kind === 'line') {
    const den = r.dx * c.nx + r.dy * c.ny
    if (Math.abs(den) < 1e-14) return
    out.push(((c.px - r.x) * c.nx + (c.py - r.y) * c.ny) / den)
    return
  }
  const ox = r.x - c.cx
  const oy = r.y - c.cy
  const b = ox * r.dx + oy * r.dy
  const q = ox * ox + oy * oy - c.r * c.r
  const disc = b * b - q
  if (disc < 0) return
  const s = Math.sqrt(disc)
  out.push(-b - s, -b + s)
}

function normalAt(c: Curve, x: number, y: number): [number, number] {
  if (c.kind === 'line') return [c.nx, c.ny]
  const nx = x - c.cx
  const ny = y - c.cy
  const l = Math.hypot(nx, ny)
  return [nx / l, ny / l]
}

/** Index of refraction at a point, for a wavelength. */
export function indexAt(scene: Scene, x: number, y: number, nm: number): number {
  for (const e of scene.elements) if (e.inside(x, y)) return e.index(nm)
  return scene.ambient
}

const EPS = 1e-7

/**
 * The next boundary a ray meets: distance along it, the point, and the surface normal there.
 * A candidate counts only if the glass changes across it, so arcs are clipped by the other surfaces.
 */
export function nextHit(scene: Scene, r: Ray): { t: number; x: number; y: number; nx: number; ny: number } | null {
  let best: { t: number; x: number; y: number; nx: number; ny: number } | null = null
  const ts: number[] = []
  for (const e of scene.elements) {
    for (const c of e.curves) {
      ts.length = 0
      hitsCurve(r, c, ts)
      for (const t of ts) {
        if (!(t > 1e-6) || (best && t >= best.t)) continue
        const x = r.x + t * r.dx
        const y = r.y + t * r.dy
        const [nx, ny] = normalAt(c, x, y)
        const d = 1e-5
        if (e.inside(x + d * nx, y + d * ny) === e.inside(x - d * nx, y - d * ny)) continue
        best = { t, x, y, nx, ny }
      }
    }
  }
  return best
}

export interface TraceResult {
  /** Polyline of the ray, as x, y pairs. */
  points: number[]
  /** The final ray (position and direction) after the last surface. */
  out: Ray
  /** Number of total internal reflections on the way. */
  tir: number
}

/** Trace a ray through the scene until it leaves every element, or for `maxBounces` surfaces. */
export function trace(scene: Scene, ray: Ray, nm: number, maxBounces = 24, tail = 600): TraceResult {
  let r = { ...ray }
  const l0 = Math.hypot(r.dx, r.dy)
  r.dx /= l0
  r.dy /= l0
  const points = [r.x, r.y]
  let tir = 0
  for (let k = 0; k < maxBounces; k++) {
    const h = nextHit(scene, r)
    if (!h) break
    points.push(h.x, h.y)
    const n1 = indexAt(scene, h.x - EPS * 100 * r.dx, h.y - EPS * 100 * r.dy, nm)
    const n2 = indexAt(scene, h.x + EPS * 100 * r.dx, h.y + EPS * 100 * r.dy, nm)
    const d = refract(r.dx, r.dy, h.nx, h.ny, n1, n2)
    let dx: number
    let dy: number
    if (d) [dx, dy] = d
    else {
      ;[dx, dy] = reflect(r.dx, r.dy, h.nx, h.ny)
      tir++
    }
    const l = Math.hypot(dx, dy)
    r = { x: h.x, y: h.y, dx: dx / l, dy: dy / l }
  }
  points.push(r.x + tail * r.dx, r.y + tail * r.dy)
  return { points, out: r, tir }
}

/** Where a ray crosses the axis (y = 0), or NaN if it runs parallel to it. */
export function axisCrossing(r: Ray): number {
  if (Math.abs(r.dy) < 1e-15) return NaN
  return r.x - (r.y * r.dx) / r.dy
}

// ---- Elements ------------------------------------------------------------------------------

export interface LensSpec {
  /** Centre of the lens on the axis. */
  x0: number
  /** Signed radii, the usual convention: positive when the centre of curvature is to the right. */
  R1: number
  R2: number
  /** Centre thickness. */
  t: number
  /** Half-height of the lens. */
  H: number
  index: (nm: number) => number
}

/** A lens bounded by two spherical surfaces (or flats, for an infinite radius) and its rim. */
export function lens(s: LensSpec): Element {
  const v1 = s.x0 - s.t / 2
  const v2 = s.x0 + s.t / 2
  const c1 = v1 + s.R1
  const c2 = v2 + s.R2
  const right1 = (x: number, y: number) => {
    if (!Number.isFinite(s.R1)) return x >= v1
    const d = (x - c1) ** 2 + y * y
    return s.R1 > 0 ? d <= s.R1 * s.R1 : d >= s.R1 * s.R1 && x > c1
  }
  const left2 = (x: number, y: number) => {
    if (!Number.isFinite(s.R2)) return x <= v2
    const d = (x - c2) ** 2 + y * y
    return s.R2 < 0 ? d <= s.R2 * s.R2 : d >= s.R2 * s.R2 && x < c2
  }
  const curves: Curve[] = [
    Number.isFinite(s.R1) ? { kind: 'circle', cx: c1, cy: 0, r: Math.abs(s.R1) } : { kind: 'line', px: v1, py: 0, nx: 1, ny: 0 },
    Number.isFinite(s.R2) ? { kind: 'circle', cx: c2, cy: 0, r: Math.abs(s.R2) } : { kind: 'line', px: v2, py: 0, nx: 1, ny: 0 },
    { kind: 'line', px: 0, py: s.H, nx: 0, ny: 1 },
    { kind: 'line', px: 0, py: -s.H, nx: 0, ny: 1 },
  ]
  return { inside: (x, y) => Math.abs(y) <= s.H && right1(x, y) && left2(x, y), curves, index: s.index }
}

/** Effective focal length of a thick lens in air (lensmaker's equation). */
export function lensmaker(n: number, R1: number, R2: number, t: number): number {
  const i1 = Number.isFinite(R1) ? 1 / R1 : 0
  const i2 = Number.isFinite(R2) ? 1 / R2 : 0
  const p = (n - 1) * (i1 - i2 + ((n - 1) * t * i1 * i2) / n)
  return 1 / p
}

/** Back focal distance (from the second vertex to the paraxial focus) of a thick lens in air. */
export function backFocalDistance(n: number, R1: number, R2: number, t: number): number {
  const f = lensmaker(n, R1, R2, t)
  const i1 = Number.isFinite(R1) ? 1 / R1 : 0
  return f * (1 - ((n - 1) * t * i1) / n)
}

/** A triangular prism with apex angle A (radians) pointing up, base centred at (x0, base). */
export function prism(x0: number, base: number, side: number, A: number, index: (nm: number) => number): Element {
  const half = side * Math.sin(A / 2)
  const left: [number, number] = [x0 - half, base]
  const right: [number, number] = [x0 + half, base]
  // Outward normals of the three faces.
  const faces: [number, number, number, number][] = [
    [left[0], left[1], -Math.cos(A / 2), Math.sin(A / 2)],
    [right[0], right[1], Math.cos(A / 2), Math.sin(A / 2)],
    [left[0], left[1], 0, -1],
  ]
  return {
    inside: (x, y) => faces.every(([px, py, nx, ny]) => (x - px) * nx + (y - py) * ny <= 0),
    curves: faces.map(([px, py, nx, ny]) => ({ kind: 'line' as const, px, py, nx, ny })),
    index,
  }
}

/** Minimum deviation of a prism with apex angle A and index n: 2 asin(n sin(A/2)) − A. */
export function minimumDeviation(n: number, A: number): number {
  return 2 * Math.asin(n * Math.sin(A / 2)) - A
}

/** A body of water (or any medium) filling y < level, between x1 and x2. */
export function pool(level: number, x1: number, x2: number, depth: number, index: (nm: number) => number): Element {
  return {
    inside: (x, y) => y <= level && y >= level - depth && x >= x1 && x <= x2,
    curves: [{ kind: 'line', px: 0, py: level, nx: 0, ny: 1 }],
    index,
  }
}

/** Critical angle for light going from index n1 into a lower index n2. */
export function criticalAngle(n1: number, n2: number): number {
  return Math.asin(n2 / n1)
}
