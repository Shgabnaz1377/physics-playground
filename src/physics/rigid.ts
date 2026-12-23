/**
 * Torque-free rigid body: Euler's equations for the angular velocity in the body frame, and the
 * orientation as a unit quaternion. Principal axes are the body x, y, z axes.
 */

export type Vec3 = [number, number, number]
/** Quaternion [w, x, y, z]. */
export type Quat = [number, number, number, number]

export interface Cuboid {
  /** Centre in the body's construction frame. */
  c: Vec3
  /** Edge lengths along x, y, z. */
  s: Vec3
}

export interface Body {
  parts: Cuboid[]
  /** Centre of mass (unit density). */
  com: Vec3
  /** Principal moments about the centre of mass, along x, y, z. */
  I: Vec3
  mass: number
}

/**
 * Build a body from cuboids of equal density. The shapes used here are symmetric enough that x, y
 * and z are principal axes; the products of inertia are checked to vanish in the tests.
 */
export function makeBody(parts: Cuboid[]): Body {
  let m = 0
  const com: Vec3 = [0, 0, 0]
  for (const p of parts) {
    const v = p.s[0] * p.s[1] * p.s[2]
    m += v
    for (let k = 0; k < 3; k++) com[k] += v * p.c[k]!
  }
  for (let k = 0; k < 3; k++) com[k] /= m
  const I: Vec3 = [0, 0, 0]
  for (const p of parts) {
    const v = p.s[0] * p.s[1] * p.s[2]
    const d = [p.c[0] - com[0], p.c[1] - com[1], p.c[2] - com[2]]
    const [a, b, c] = p.s
    I[0] += (v * (b * b + c * c)) / 12 + v * (d[1]! ** 2 + d[2]! ** 2)
    I[1] += (v * (a * a + c * c)) / 12 + v * (d[0]! ** 2 + d[2]! ** 2)
    I[2] += (v * (a * a + b * b)) / 12 + v * (d[0]! ** 2 + d[1]! ** 2)
  }
  return { parts, com, I, mass: m }
}

/** Off-diagonal elements (Ixy, Ixz, Iyz) of the inertia tensor about the centre of mass. */
export function productsOfInertia(b: Body): Vec3 {
  const out: Vec3 = [0, 0, 0]
  for (const p of b.parts) {
    const v = p.s[0] * p.s[1] * p.s[2]
    const d = [p.c[0] - b.com[0], p.c[1] - b.com[1], p.c[2] - b.com[2]]
    out[0] -= v * d[0]! * d[1]!
    out[1] -= v * d[0]! * d[2]!
    out[2] -= v * d[1]! * d[2]!
  }
  return out
}

/** Right-hand side of Euler's equations, I dω/dt = (Iω) × ω. */
export function eulerRates(I: Vec3, w: Vec3): Vec3 {
  return [((I[1] - I[2]) * w[1] * w[2]) / I[0], ((I[2] - I[0]) * w[2] * w[0]) / I[1], ((I[0] - I[1]) * w[0] * w[1]) / I[2]]
}

export function qmul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ]
}

export function qnormalize(q: Quat): Quat {
  const l = Math.hypot(q[0], q[1], q[2], q[3])
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
}

/** Rotate a body-frame vector into the lab frame. */
export function rotate(q: Quat, v: Vec3): Vec3 {
  const r = qmul(qmul(q, [0, v[0], v[1], v[2]]), [q[0], -q[1], -q[2], -q[3]])
  return [r[1], r[2], r[3]]
}

export interface State {
  w: Vec3
  q: Quat
}

/** One RK4 step of the coupled ω and orientation equations (dq/dt = ½ q ⊗ ω in the body frame). */
export function step(I: Vec3, s: State, dt: number): State {
  const f = (w: Vec3, q: Quat): [Vec3, Quat] => {
    const dw = eulerRates(I, w)
    const dq = qmul(q, [0, w[0], w[1], w[2]])
    return [dw, [dq[0] / 2, dq[1] / 2, dq[2] / 2, dq[3] / 2]]
  }
  const addW = (w: Vec3, d: Vec3, h: number): Vec3 => [w[0] + h * d[0], w[1] + h * d[1], w[2] + h * d[2]]
  const addQ = (q: Quat, d: Quat, h: number): Quat => [q[0] + h * d[0], q[1] + h * d[1], q[2] + h * d[2], q[3] + h * d[3]]
  const [k1w, k1q] = f(s.w, s.q)
  const [k2w, k2q] = f(addW(s.w, k1w, dt / 2), addQ(s.q, k1q, dt / 2))
  const [k3w, k3q] = f(addW(s.w, k2w, dt / 2), addQ(s.q, k2q, dt / 2))
  const [k4w, k4q] = f(addW(s.w, k3w, dt), addQ(s.q, k3q, dt))
  const w: Vec3 = [0, 0, 0]
  const q: Quat = [0, 0, 0, 0]
  for (let k = 0; k < 3; k++) w[k] = s.w[k]! + (dt / 6) * (k1w[k]! + 2 * k2w[k]! + 2 * k3w[k]! + k4w[k]!)
  for (let k = 0; k < 4; k++) q[k] = s.q[k]! + (dt / 6) * (k1q[k]! + 2 * k2q[k]! + 2 * k3q[k]! + k4q[k]!)
  return { w, q: qnormalize(q) }
}

/** Rotational kinetic energy ½ Σ I ω². */
export function energy(I: Vec3, w: Vec3): number {
  return 0.5 * (I[0] * w[0] ** 2 + I[1] * w[1] ** 2 + I[2] * w[2] ** 2)
}

/** Angular momentum in the body frame. */
export function bodyL(I: Vec3, w: Vec3): Vec3 {
  return [I[0] * w[0], I[1] * w[1], I[2] * w[2]]
}

/** Angular momentum in the lab frame: constant for a free body. */
export function labL(I: Vec3, s: State): Vec3 {
  return rotate(s.q, bodyL(I, s.w))
}

/**
 * Linear stability of steady spin ω about principal axis k. About the largest or smallest axis small
 * wobbles oscillate at `freq`; about the intermediate axis they grow as e^{λt}, with λ = `growth`.
 */
export function axisStability(I: Vec3, k: 0 | 1 | 2, w: number): { growth: number; freq: number } {
  const i = (k + 1) % 3
  const j = (k + 2) % 3
  const p = ((I[k] - I[i]!) * (I[k] - I[j]!)) / (I[i]! * I[j]!)
  return p >= 0 ? { growth: 0, freq: Math.abs(w) * Math.sqrt(p) } : { growth: Math.abs(w) * Math.sqrt(-p), freq: 0 }
}
