import { describe, expect, it } from 'vitest'
import {
  addVelocities,
  boost,
  dopplerRatio,
  gamma,
  interval,
  properTime,
  properTimeAt,
  rapidity,
  separation,
  signals,
  specialFrame,
  twinPaths,
  type Event,
} from '@/physics/relativity'

describe('special relativity', () => {
  it('keeps the interval invariant and composes boosts by adding rapidities', () => {
    const a: Event = [1.3, -0.4]
    const b: Event = [-0.2, 2.1]
    for (const beta of [-0.9, -0.3, 0.5, 0.99]) {
      expect(interval(boost(a, beta), boost(b, beta))).toBeCloseTo(interval(a, b), 10)
    }
    // Boosting by u then v equals one boost by (u + v)/(1 + uv), and rapidities add.
    const [u, v] = [0.6, 0.7]
    const w = addVelocities(u, v)
    const twice = boost(boost(a, u), v)
    const once = boost(a, w)
    expect(twice[0]).toBeCloseTo(once[0], 12)
    expect(twice[1]).toBeCloseTo(once[1], 12)
    expect(rapidity(w)).toBeCloseTo(rapidity(u) + rapidity(v), 12)
    expect(w).toBeLessThan(1)
    expect(addVelocities(0.999, 0.999)).toBeLessThan(1)
    expect(addVelocities(1, 0.5)).toBe(1)
  })

  it('dilates time and contracts lengths by γ', () => {
    const beta = 0.8
    expect(gamma(beta)).toBeCloseTo(5 / 3, 12)
    // A clock moving at β ticks once (proper time 1) over coordinate time γ.
    const tick = boost([1, 0], -beta)
    expect(tick[0]).toBeCloseTo(gamma(beta), 12)
    // A rod at rest in the moving frame, from x' = 0 to x' = 1: its ends at t = 0 are 1/γ apart.
    const end = (xp: number): number => {
      // Event with t = 0 and x' = xp: x' = γ x, so x = xp/γ.
      const x = xp / gamma(beta)
      expect(boost([0, x], beta)[1]).toBeCloseTo(xp, 12)
      return x
    }
    expect(end(1) - end(0)).toBeCloseTo(1 / gamma(beta), 12)
  })

  it('classifies pairs of events and finds the frame that makes them simultaneous or co-located', () => {
    const o: Event = [0, 0]
    expect(separation(o, [2, 1])).toBe('timelike')
    expect(separation(o, [1, 2])).toBe('spacelike')
    expect(separation(o, [1.5, -1.5])).toBe('lightlike')
    const s: Event = [0.6, 2]
    const bs = specialFrame(o, s)
    expect(boost(s, bs)[0]).toBeCloseTo(0, 12)
    const tl: Event = [3, 1.2]
    const bt = specialFrame(o, tl)
    expect(boost(tl, bt)[1]).toBeCloseTo(0, 12)
    // The time order of spacelike events depends on the frame; of timelike events it never does.
    expect(Math.sign(boost(s, 0.5)[0])).not.toBe(Math.sign(boost(s, -0.5)[0]))
    for (const beta of [-0.99, 0, 0.99]) expect(boost(tl, beta)[0]).toBeGreaterThan(0)
  })

  it('resolves the twin paradox: the traveller ages T/γ, and the signals show why', () => {
    const beta = 0.6
    const T = 10
    const { home, traveller } = twinPaths(beta, T)
    expect(properTime(home)).toBeCloseTo(10, 12)
    expect(properTime(traveller)).toBeCloseTo(8, 12)
    expect(properTimeAt(traveller, 5)).toBeCloseTo(4, 12)
    // The traveller sends a flash every year of their own time; home receives them at the
    // Doppler-shifted rate: every 2 years while the traveller recedes, every half year after.
    const flashes = signals(traveller, home)
    expect(flashes).toHaveLength(8)
    const arrivals = flashes.map(([, r]) => r[0])
    expect(arrivals[1]! - arrivals[0]!).toBeCloseTo(1 / dopplerRatio(beta), 9)
    expect(arrivals[7]! - arrivals[6]!).toBeCloseTo(dopplerRatio(beta), 9)
    expect(arrivals[7]!).toBeCloseTo(10, 9)
    // Home sends 10 yearly flashes; the traveller gets 2 on the way out and 8 on the way back.
    const back = signals(home, traveller).map(([, r]) => properTimeAt(traveller, r[0]))
    expect(back.filter((tau) => tau <= 4 + 1e-9)).toHaveLength(2)
    expect(back).toHaveLength(10)
    for (const [e, r] of flashes) expect(Math.abs(interval(e, r))).toBeLessThan(1e-9)
  })

  it('refuses faster-than-light worldlines', () => {
    expect(() => properTime([[0, 0], [1, 2]])).toThrow(RangeError)
  })
})
