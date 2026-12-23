/**
 * Charged particles in uniform fields: m dv/dt = q (E + v × B), with B along z (out of the screen)
 * and E in the plane. Integrated with the Boris pusher, the standard scheme of plasma codes: in a pure
 * magnetic field it rotates the velocity exactly, so the speed is conserved to rounding error for any
 * step size and circles close on themselves.
 */

export interface Fields {
  /** In-plane electric field. */
  Ex: number
  Ey: number
  /** Magnetic field along z. */
  Bz: number
  /** Optional gradient of Bz along y: Bz(y) = Bz + gradB·y (for the grad-B drift). */
  gradB?: number
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  /** Charge-to-mass ratio q/m (sign gives the sense of gyration). */
  qm: number
}

export function bAt(f: Fields, y: number): number {
  return f.Bz + (f.gradB ?? 0) * y
}

/** One Boris step of length dt. */
export function borisStep(p: Particle, f: Fields, dt: number): void {
  const h = 0.5 * p.qm * dt
  // Half electric kick.
  let vx = p.vx + h * f.Ex
  let vy = p.vy + h * f.Ey
  // Magnetic rotation by the angle qB dt / m.
  const t = h * bAt(f, p.y)
  const s = (2 * t) / (1 + t * t)
  const px = vx + vy * t
  const py = vy - vx * t
  vx += py * s
  vy -= px * s
  // Second half kick and drift.
  vx += h * f.Ex
  vy += h * f.Ey
  p.vx = vx
  p.vy = vy
  p.x += dt * vx
  p.y += dt * vy
}

/** Larmor (gyro) radius m v⊥ / |q B|. */
export function larmorRadius(speed: number, qm: number, B: number): number {
  return speed / Math.abs(qm * B)
}

/** Cyclotron period 2π m / |q B|, independent of speed. */
export function cyclotronPeriod(qm: number, B: number): number {
  return (2 * Math.PI) / Math.abs(qm * B)
}

/** E × B drift velocity E × B / B² for B along z: (Ey/B, −Ex/B). Same for every charge and mass. */
export function exbDrift(f: Fields): [number, number] {
  return [f.Ey / f.Bz, -f.Ex / f.Bz]
}

/**
 * Grad-B drift for B = Bz(y) ẑ with gradient along y: v = −(m v⊥² / 2qB) (∇B × B)/B², which here is
 * along x with speed (v⊥²/2) · gradB / (qm · B²) and a sign that depends on the charge.
 */
export function gradBDrift(speed: number, qm: number, f: Fields): number {
  return -((speed * speed) / 2) * (f.gradB ?? 0) / (qm * f.Bz * f.Bz)
}

/** Kinetic energy per unit mass plus the electric potential energy per unit mass, −(q/m) E·r. */
export function energy(p: Particle, f: Fields): number {
  return 0.5 * (p.vx * p.vx + p.vy * p.vy) - p.qm * (f.Ex * p.x + f.Ey * p.y)
}
