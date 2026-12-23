/**
 * Magnetic fields of steady currents (Biot–Savart), in units with μ0 = 1.
 *
 * The picture is a plane. Two kinds of conductor are supported:
 *
 *  - straight wires perpendicular to the plane (current +I out of it), with
 *    the exact field B = I/(2πr) circling the wire;
 *  - circular loops whose axis lies along x in the plane, so the plane cuts
 *    each loop at two points, (cx, cy + R) and (cx, cy − R). Their field is
 *    the exact one, in complete elliptic integrals.
 */

export interface Wire {
  kind: 'wire'
  x: number
  y: number
  /** Current, positive out of the plane. */
  I: number
}

export interface Loop {
  kind: 'loop'
  /** Centre; the axis is the line y = cy. */
  cx: number
  cy: number
  R: number
  /** Current, positive when its field at the centre points along +x. */
  I: number
}

export type Conductor = Wire | Loop

/** Complete elliptic integrals K(m) and E(m), parameter m = k², by the AGM. */
export function ellipticKE(m: number): [number, number] {
  let a = 1
  let b = Math.sqrt(1 - m)
  let c = Math.sqrt(m)
  let sum = 0.5 * c * c
  let pow = 0.5
  for (let i = 0; i < 30 && Math.abs(c) > 1e-16; i++) {
    const an = 0.5 * (a + b)
    const bn = Math.sqrt(a * b)
    c = 0.5 * (a - b)
    a = an
    b = bn
    pow *= 2
    sum += pow * c * c
  }
  const K = Math.PI / (2 * a)
  return [K, K * (1 - sum)]
}

/**
 * Field of a loop of radius R carrying I, in cylindrical coordinates about its
 * own axis: axial distance z from its plane and radius ρ ≥ 0. Returns [Bz, Bρ].
 */
export function loopField(R: number, I: number, z: number, rho: number): [number, number] {
  const r2 = R * R + rho * rho + z * z
  const a2 = r2 - 2 * R * rho
  const b2 = r2 + 2 * R * rho
  if (a2 < 1e-18) return [NaN, NaN]
  const b = Math.sqrt(b2)
  const m = 1 - a2 / b2
  const [K, E] = ellipticKE(m)
  const C = I / Math.PI
  const Bz = (C / (2 * a2 * b)) * ((R * R - rho * rho - z * z) * E + a2 * K)
  const Brho = rho < 1e-12 ? 0 : ((C * z) / (2 * a2 * b * rho)) * (r2 * E - a2 * K)
  return [Bz, Brho]
}

/** Total field (Bx, By) in the plane at (x, y). */
export function field(cs: readonly Conductor[], x: number, y: number, out: [number, number] = [0, 0]): [number, number] {
  let bx = 0
  let by = 0
  for (const c of cs) {
    if (c.kind === 'wire') {
      const dx = x - c.x
      const dy = y - c.y
      const r2 = dx * dx + dy * dy
      if (r2 < 1e-18) continue
      const f = c.I / (2 * Math.PI * r2)
      bx += -f * dy
      by += f * dx
    } else {
      const dy = y - c.cy
      const rho = Math.abs(dy)
      const [Bz, Brho] = loopField(c.R, c.I, x - c.cx, rho)
      bx += Bz
      by += dy >= 0 ? Brho : -Brho
    }
  }
  out[0] = bx
  out[1] = by
  return out
}

/**
 * Numerical Biot–Savart sum over a loop cut into n straight pieces, at the
 * 3D point (x, y, z), for checking the elliptic-integral formula. The loop is
 * centred at (cx, cy, 0) in the plane x = cx.
 */
export function loopFieldNumeric(l: Loop, x: number, y: number, z: number, n = 4000): [number, number, number] {
  let bx = 0
  let by = 0
  let bz = 0
  for (let i = 0; i < n; i++) {
    const p0 = (2 * Math.PI * i) / n
    const p1 = (2 * Math.PI * (i + 1)) / n
    const pm = 0.5 * (p0 + p1)
    // Points on the loop: (cx, cy + R cos φ, R sin φ); dl along increasing φ.
    const sx = l.cx
    const sy = l.cy + l.R * Math.cos(pm)
    const sz = l.R * Math.sin(pm)
    const dlx = 0
    const dly = l.R * (Math.cos(p1) - Math.cos(p0))
    const dlz = l.R * (Math.sin(p1) - Math.sin(p0))
    const rx = x - sx
    const ry = y - sy
    const rz = z - sz
    const r3 = Math.hypot(rx, ry, rz) ** 3
    // dB = I dl × r / (4π r³)
    bx += (dly * rz - dlz * ry) / r3
    by += (dlz * rx - dlx * rz) / r3
    bz += (dlx * ry - dly * rx) / r3
  }
  const f = l.I / (4 * Math.PI)
  return [f * bx, f * by, f * bz]
}

/** ∮ B·dl counter-clockwise around a circle (centre, radius r), by the midpoint rule. */
export function ampere(cs: readonly Conductor[], cx: number, cy: number, r: number, n = 720): number {
  const b: [number, number] = [0, 0]
  let sum = 0
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * (i + 0.5)) / n
    field(cs, cx + r * Math.cos(t), cy + r * Math.sin(t), b)
    sum += (-b[0] * Math.sin(t) + b[1] * Math.cos(t)) * ((2 * Math.PI * r) / n)
  }
  return sum
}

/** The points where conductors pierce the plane, with the current out of it. */
export function piercings(cs: readonly Conductor[]): { x: number; y: number; I: number }[] {
  const out: { x: number; y: number; I: number }[] = []
  for (const c of cs) {
    if (c.kind === 'wire') out.push({ x: c.x, y: c.y, I: c.I })
    else {
      // A loop with its field along +x at the centre carries current out of
      // the plane at the top crossing and into it at the bottom one.
      out.push({ x: c.cx, y: c.cy + c.R, I: c.I })
      out.push({ x: c.cx, y: c.cy - c.R, I: -c.I })
    }
  }
  return out
}

/** Current enclosed by a circle, from the piercings (μ0 = 1, so this is ∮B·dl). */
export function enclosed(cs: readonly Conductor[], cx: number, cy: number, r: number): number {
  let I = 0
  for (const p of piercings(cs)) if (Math.hypot(p.x - cx, p.y - cy) < r) I += p.I
  return I
}

/** A solenoid of `turns` loops of radius R spread evenly over `length`, centred at x = 0. */
export function solenoid(turns: number, R: number, length: number, I: number): Loop[] {
  const out: Loop[] = []
  for (let i = 0; i < turns; i++) {
    const cx = turns === 1 ? 0 : -length / 2 + (length * i) / (turns - 1)
    out.push({ kind: 'loop', cx, cy: 0, R, I })
  }
  return out
}

/** Field on the axis of a single loop: I R² / (2 (R² + z²)^{3/2}). */
export function loopAxisField(R: number, I: number, z: number): number {
  return (I * R * R) / (2 * (R * R + z * z) ** 1.5)
}

/**
 * Traces a field line from (x, y) with second-order Runge–Kutta steps of
 * length h along the unit field direction, in both directions. Stops at the
 * edge of the box, near a conductor, or when it closes on itself.
 */
export function fieldLine(
  cs: readonly Conductor[],
  x0: number,
  y0: number,
  box: [number, number, number, number],
  h: number,
  maxSteps = 4000,
): number[] {
  const holes = piercings(cs)
  const b: [number, number] = [0, 0]
  const dir = (x: number, y: number, s: number): [number, number] | null => {
    field(cs, x, y, b)
    const m = Math.hypot(b[0], b[1])
    if (!(m > 1e-14)) return null
    return [(s * b[0]) / m, (s * b[1]) / m]
  }
  const trace = (s: number): number[] => {
    const pts: number[] = []
    let x = x0
    let y = y0
    for (let i = 0; i < maxSteps; i++) {
      const d1 = dir(x, y, s)
      if (!d1) break
      const d2 = dir(x + 0.5 * h * d1[0], y + 0.5 * h * d1[1], s)
      if (!d2) break
      x += h * d2[0]
      y += h * d2[1]
      pts.push(x, y)
      if (x < box[0] || x > box[1] || y < box[2] || y > box[3]) break
      if (holes.some((p) => Math.hypot(x - p.x, y - p.y) < 0.6 * h)) break
      if (i > 10 && Math.hypot(x - x0, y - y0) < 0.75 * h) {
        pts.push(x0, y0)
        return pts
      }
    }
    return pts
  }
  const fwd = trace(1)
  // A closed loop needs no backward half.
  if (fwd.length >= 4 && fwd[fwd.length - 2] === x0 && fwd[fwd.length - 1] === y0) return [x0, y0, ...fwd]
  const back = trace(-1)
  const out: number[] = []
  for (let i = back.length - 2; i >= 0; i -= 2) out.push(back[i]!, back[i + 1]!)
  out.push(x0, y0, ...fwd)
  return out
}
