/**
 * Electrostatics of point charges in units where Coulomb's constant is 1:
 * E(r) = Σ qᵢ (r − rᵢ)/|r − rᵢ|³ and V(r) = Σ qᵢ/|r − rᵢ|. The charges sit in the plane z = 0 and
 * everything is evaluated in that plane, which is how field-line pictures are usually drawn.
 */

export interface Charge {
  x: number
  y: number
  q: number
}

/** Field at (x, y, z) from all charges. Returns [Ex, Ey, Ez]. */
export function field3(charges: readonly Charge[], x: number, y: number, z = 0): [number, number, number] {
  let ex = 0
  let ey = 0
  let ez = 0
  for (const c of charges) {
    const dx = x - c.x
    const dy = y - c.y
    const r2 = dx * dx + dy * dy + z * z
    const inv = c.q / (r2 * Math.sqrt(r2))
    ex += dx * inv
    ey += dy * inv
    ez += z * inv
  }
  return [ex, ey, ez]
}

/** In-plane field (Ex, Ey) at (x, y). */
export function field(charges: readonly Charge[], x: number, y: number): [number, number] {
  let ex = 0
  let ey = 0
  for (const c of charges) {
    const dx = x - c.x
    const dy = y - c.y
    const r2 = dx * dx + dy * dy
    const inv = c.q / (r2 * Math.sqrt(r2))
    ex += dx * inv
    ey += dy * inv
  }
  return [ex, ey]
}

export function potential(charges: readonly Charge[], x: number, y: number, z = 0): number {
  let v = 0
  for (const c of charges) v += c.q / Math.hypot(x - c.x, y - c.y, z)
  return v
}

/**
 * Flux of E out of a sphere of radius R about (cx, cy, 0), by midpoint quadrature in the polar angle
 * and the azimuth. Gauss's law says it is 4π times the charge inside.
 */
export function fluxThroughSphere(charges: readonly Charge[], cx: number, cy: number, R: number, n = 64): number {
  let flux = 0
  const dTheta = Math.PI / n
  const dPhi = (2 * Math.PI) / (2 * n)
  for (let i = 0; i < n; i++) {
    const th = (i + 0.5) * dTheta
    const st = Math.sin(th)
    const ct = Math.cos(th)
    for (let j = 0; j < 2 * n; j++) {
      const ph = (j + 0.5) * dPhi
      const nx = st * Math.cos(ph)
      const ny = st * Math.sin(ph)
      const nz = ct
      const [ex, ey, ez] = field3(charges, cx + R * nx, cy + R * ny, R * nz)
      flux += (ex * nx + ey * ny + ez * nz) * R * R * st * dTheta * dPhi
    }
  }
  return flux
}

export interface LineOptions {
  /** Lines per unit of charge. */
  perCharge: number
  /** Arc-length step of the tracer. */
  step: number
  /** Stop after this arc length. */
  maxLength: number
  /** Distance from a charge at which lines start and end. */
  radius: number
  /** Bounding box: lines stop once they leave it. */
  bounds: { x0: number; y0: number; x1: number; y1: number }
}

export interface FieldLine {
  /** Flat [x0, y0, x1, y1, …]. */
  points: number[]
  /** Index of the charge the line starts from, and of the one it ends on (−1 if it leaves). */
  from: number
  to: number
}

/**
 * Field lines: from each charge of the sign that holds most of the charge, `perCharge·|q|` lines start
 * evenly around it and follow E/|E| (or −E for negative sources) with RK4 steps of fixed arc length,
 * stopping on another charge, at the edge of the box or after `maxLength`. Lines of the other sign's
 * charges that no traced line reaches are then traced backwards from them, so every charge has lines.
 */
export function fieldLines(charges: readonly Charge[], opts: LineOptions): FieldLine[] {
  let pos = 0
  let neg = 0
  for (const c of charges) {
    if (c.q > 0) pos += c.q
    else neg -= c.q
  }
  const sourceSign = pos >= neg ? 1 : -1
  const lines: FieldLine[] = []
  const arrivals = charges.map(() => 0)
  charges.forEach((c, i) => {
    if (Math.sign(c.q) !== sourceSign) return
    for (const line of linesFrom(charges, i, sourceSign, opts)) {
      if (line.to >= 0) arrivals[line.to]!++
      lines.push(line)
    }
  })
  // Sinks that received fewer lines than their share (for example in a +1/−3 pair) get the rest
  // traced backwards from them, out to infinity.
  charges.forEach((c, i) => {
    if (Math.sign(c.q) === sourceSign || c.q === 0) return
    const want = Math.round(opts.perCharge * Math.abs(c.q))
    const missing = want - arrivals[i]!
    if (missing <= 0) return
    for (const line of linesFrom(charges, i, -sourceSign, opts, missing)) {
      if (line.to >= 0 && Math.sign(charges[line.to]!.q) === sourceSign) continue // already drawn from the other end
      lines.push(line)
    }
  })
  return lines
}

function linesFrom(charges: readonly Charge[], i: number, dir: number, opts: LineOptions, count?: number): FieldLine[] {
  const c = charges[i]!
  const n = count ?? Math.round(opts.perCharge * Math.abs(c.q))
  const out: FieldLine[] = []
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * 2 * Math.PI
    out.push(trace(charges, i, c.x + opts.radius * Math.cos(a), c.y + opts.radius * Math.sin(a), dir, opts))
  }
  return out
}

function trace(charges: readonly Charge[], from: number, x: number, y: number, dir: number, opts: LineOptions): FieldLine {
  const points = [charges[from]!.x, charges[from]!.y, x, y]
  const h = opts.step
  const { x0, y0, x1, y1 } = opts.bounds
  const unit = (px: number, py: number): [number, number] => {
    const [ex, ey] = field(charges, px, py)
    const m = Math.hypot(ex, ey) || 1
    return [(dir * ex) / m, (dir * ey) / m]
  }
  let to = -1
  for (let s = 0; s < opts.maxLength; s += h) {
    const [k1x, k1y] = unit(x, y)
    const [k2x, k2y] = unit(x + 0.5 * h * k1x, y + 0.5 * h * k1y)
    const [k3x, k3y] = unit(x + 0.5 * h * k2x, y + 0.5 * h * k2y)
    const [k4x, k4y] = unit(x + h * k3x, y + h * k3y)
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x)
    y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y)
    points.push(x, y)
    const hit = charges.findIndex((c, j) => j !== from && Math.hypot(x - c.x, y - c.y) < opts.radius)
    if (hit >= 0) {
      to = hit
      points.push(charges[hit]!.x, charges[hit]!.y)
      break
    }
    if (x < x0 || x > x1 || y < y0 || y > y1) break
  }
  return { points, from, to }
}

/**
 * Marching squares: line segments where a grid of values (row-major, nx × ny, spacing 1) crosses
 * `level`. Returns flat [xa, ya, xb, yb, …] in grid coordinates. Saddle cells are split by the
 * centre value.
 */
export function contour(values: Float64Array | Float32Array, nx: number, ny: number, level: number): number[] {
  const out: number[] = []
  const lerp = (a: number, b: number) => (level - a) / (b - a)
  for (let j = 0; j + 1 < ny; j++) {
    for (let i = 0; i + 1 < nx; i++) {
      const a = values[j * nx + i]! // top-left
      const b = values[j * nx + i + 1]! // top-right
      const c = values[(j + 1) * nx + i + 1]! // bottom-right
      const d = values[(j + 1) * nx + i]! // bottom-left
      if (!Number.isFinite(a + b + c + d)) continue
      const idx = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0)
      if (idx === 0 || idx === 15) continue
      const top = (): [number, number] => [i + lerp(a, b), j]
      const right = (): [number, number] => [i + 1, j + lerp(b, c)]
      const bottom = (): [number, number] => [i + lerp(d, c), j + 1]
      const left = (): [number, number] => [i, j + lerp(a, d)]
      const seg = (p: [number, number], q: [number, number]) => out.push(p[0], p[1], q[0], q[1])
      switch (idx) {
        case 1:
        case 14:
          seg(left(), bottom())
          break
        case 2:
        case 13:
          seg(bottom(), right())
          break
        case 3:
        case 12:
          seg(left(), right())
          break
        case 4:
        case 11:
          seg(top(), right())
          break
        case 6:
        case 9:
          seg(top(), bottom())
          break
        case 7:
        case 8:
          seg(left(), top())
          break
        case 5:
        case 10: {
          const centre = (a + b + c + d) / 4 > level
          if ((idx === 5) === centre) {
            seg(left(), top())
            seg(bottom(), right())
          } else {
            seg(left(), bottom())
            seg(top(), right())
          }
          break
        }
      }
    }
  }
  return out
}
