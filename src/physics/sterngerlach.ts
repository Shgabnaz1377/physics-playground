/**
 * Spin-½ atoms through a chain of Stern–Gerlach magnets. Each magnet is turned by an angle θ from
 * the z axis towards x and splits the beam in two: spin up or spin down along its own axis. Only
 * the "up" beam goes on to the next magnet; the "down" beam is stopped and counted.
 *
 * With the axes all in the x–z plane the spin state can be written with real amplitudes, and the
 * state "up along θ" is (cos θ/2, sin θ/2). An atom that left a magnet up along α comes out of the
 * next one up along β with probability cos²((β − α)/2), and then has forgotten α entirely.
 */

export type Spinor = readonly [number, number]

/** The state spin-up along the axis at angle θ (radians) from z. */
export const upAlong = (theta: number): Spinor => [Math.cos(theta / 2), Math.sin(theta / 2)]
/** The state spin-down along the same axis. */
export const downAlong = (theta: number): Spinor => [-Math.sin(theta / 2), Math.cos(theta / 2)]

/** Probability that a spin in `state` is found up along θ. */
export function probUp(state: Spinor, theta: number): number {
  const u = upAlong(theta)
  const a = u[0] * state[0] + u[1] * state[1]
  return a * a
}

/** One measurement: the result, and the state it leaves behind. */
export function measure(state: Spinor, theta: number, rnd: () => number): { up: boolean; state: Spinor } {
  const up = rnd() < probUp(state, theta)
  return { up, state: up ? upAlong(theta) : downAlong(theta) }
}

/**
 * Follow one atom from an unpolarised oven through the magnets. Returns the index of the magnet whose
 * down beam stopped it, or the number of magnets if it came out of the last one up.
 */
export function runAtom(angles: readonly number[], rnd: () => number): number {
  // An unpolarised beam is an even mixture; any pair of opposite states will do.
  let state: Spinor = rnd() < 0.5 ? upAlong(0) : downAlong(0)
  for (let k = 0; k < angles.length; k++) {
    const m = measure(state, angles[k]!, rnd)
    if (!m.up) return k
    state = m.state
  }
  return angles.length
}

/**
 * The fraction of atoms ending at each place: stopped by magnet 0, 1, …, or through them all (the last
 * entry). The first magnet passes half of an unpolarised beam; each later one passes cos² of half the
 * turn from the one before.
 */
export function exitFractions(angles: readonly number[]): number[] {
  const out: number[] = []
  let reach = 1
  for (let k = 0; k < angles.length; k++) {
    const pass = k === 0 ? 0.5 : Math.cos((angles[k]! - angles[k - 1]!) / 2) ** 2
    out.push(reach * (1 - pass))
    reach *= pass
  }
  out.push(reach)
  return out
}
