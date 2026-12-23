import { bodyL, makeBody, qnormalize, type Body, type Cuboid, type Quat, type State, type Vec3 } from '@/physics/rigid'

const RAW: Record<'tbar' | 'book' | 'racket', Cuboid[]> = {
  // A T-handle (Dzhanibekov's wing nut): a crossbar and a stem.
  tbar: [
    { c: [0, 0, 0], s: [3.2, 0.42, 0.42] },
    { c: [0, 0, -1.05], s: [0.42, 0.42, 1.7] },
  ],
  book: [{ c: [0, 0, 0], s: [2.3, 1.6, 0.4] }],
  // A racket: handle, throat and a flat head.
  racket: [
    { c: [-1.1, 0, 0], s: [2.15, 0.26, 0.26] },
    { c: [0.95, 0, 0], s: [2.0, 1.55, 0.12] },
  ],
}

/**
 * The shape as a body whose x, y, z axes carry the smallest, intermediate and largest moments,
 * centred on its centre of mass.
 */
export function shapeBody(name: keyof typeof RAW): Body {
  const raw = makeBody(RAW[name])
  const order = [0, 1, 2].sort((a, b) => raw.I[a]! - raw.I[b]!)
  const perm = (v: Vec3): Vec3 => [v[order[0]!]!, v[order[1]!]!, v[order[2]!]!]
  const parts = RAW[name].map((p) => {
    const c = perm(p.c)
    return { c: [c[0] - raw.com[order[0]!]!, c[1] - raw.com[order[1]!]!, c[2] - raw.com[order[2]!]!] as Vec3, s: perm(p.s) }
  })
  return makeBody(parts)
}

/** Quaternion that turns unit vector a onto unit vector b. */
function fromTo(a: Vec3, b: Vec3): Quat {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  if (d < -0.999999) return [0, 1, 0, 0]
  const c: Vec3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  return qnormalize([1 + d, c[0], c[1], c[2]])
}

/**
 * Spin about principal axis k, tilted by `tilt` radians towards a neighbouring axis, oriented so the
 * (conserved) angular momentum points straight up the lab z axis.
 */
export function initialState(body: Body, k: 0 | 1 | 2, spin: number, tilt: number): State {
  const j = k === 1 ? 0 : 1
  const w: Vec3 = [0, 0, 0]
  w[k] = spin * Math.cos(tilt)
  w[j] = spin * Math.sin(tilt)
  const L = bodyL(body.I, w)
  const n = Math.hypot(L[0], L[1], L[2])
  const q = fromTo([L[0] / n, L[1] / n, L[2] / n], [0, 0, 1])
  return { w, q }
}
