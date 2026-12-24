import { describe, expect, it } from 'vitest'
import {
  arcPoints,
  bezierPoints,
  cycloidPoints,
  cycloidThrough,
  cycloidTime,
  dropPoints,
  makeTrack,
  positionAt,
  straightPoints,
  straightTime,
  pendulumQuarter,
  tautochroneAt,
  tautochronePoints,
  travelTime,
} from '@/physics/brachistochrone'

const g = 9.81

describe('brachistochrone', () => {
  it('times a straight ramp exactly, and moves the bead with constant acceleration', () => {
    const B = { x: 3, y: 1 }
    const tr = makeTrack(straightPoints(B), g)
    expect(travelTime(tr)).toBeCloseTo(straightTime(B, g), 12)
    // Halfway in time is a quarter of the way along.
    const mid = positionAt(tr, travelTime(tr) / 2)
    expect(mid.x).toBeCloseTo(B.x / 4, 10)
    // Energy: v² = 2 g y everywhere.
    for (const f of [0.1, 0.5, 0.9]) {
      const p = positionAt(tr, f * travelTime(tr))
      expect(p.v * p.v).toBeCloseTo(2 * g * p.y, 9)
    }
  })

  it('puts the cycloid through B and matches its exact time θ√(r/g)', () => {
    for (const B of [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 4, y: 1 },
      { x: 0.5, y: 1 },
    ]) {
      const pts = cycloidPoints(B, 2000)
      expect(pts.at(-1)!.x).toBeCloseTo(B.x, 9)
      expect(pts.at(-1)!.y).toBeCloseTo(B.y, 9)
      expect(travelTime(makeTrack(pts, g)) / cycloidTime(B, g)).toBeCloseTo(1, 4)
    }
    // When B is level with the cycloid's lowest point (x/y = π/2), the end angle is π.
    expect(cycloidThrough({ x: Math.PI / 2, y: 1 }).theta).toBeCloseTo(Math.PI, 9)
  })

  it('beats every other curve to B', () => {
    const B = { x: 2, y: 1 }
    const best = cycloidTime(B, g)
    const others = [
      straightPoints(B),
      arcPoints(B, 2000),
      dropPoints(B),
      bezierPoints(B, { x: 0.2, y: 1.2 }, { x: 1, y: 1.1 }, 2000),
      bezierPoints(B, { x: 0.7, y: 0.2 }, { x: 1.4, y: 0.6 }, 2000),
    ]
    for (const pts of others) expect(travelTime(makeTrack(pts, g))).toBeGreaterThan(best * 1.001)
    // Straight is the shortest path but not the quickest; the arc is close to the cycloid.
    expect(straightTime(B, g)).toBeGreaterThan(travelTime(makeTrack(arcPoints(B, 2000), g)))
  })

  it('reaches the bottom of a cycloid bowl in π√(r/g) from any height: the tautochrone', () => {
    const r = 0.5
    const expected = Math.PI * Math.sqrt(r / g)
    for (const theta0 of [0.05, 0.6, 1.5, 2.5, 3]) {
      const pts = tautochronePoints(r, theta0, 4000)
      const tr = makeTrack(pts, g, pts[0]!.y)
      expect(travelTime(tr) / expected).toBeCloseTo(1, 3)
      // The closed-form motion agrees: at the bottom (θ = π) exactly then.
      expect(tautochroneAt(r, theta0, expected, g)).toBeCloseTo(Math.PI, 6)
      expect(tautochroneAt(r, theta0, 0, g)).toBeCloseTo(theta0, 9)
    }
    // A circular bowl with the same small-swing timing (radius 4r) is not a tautochrone:
    // from 90° the quarter swing takes about 18 % longer than from a small angle.
    const R = 4 * r
    expect(pendulumQuarter(R, 0.01, g) / expected).toBeCloseTo(1, 3)
    expect(pendulumQuarter(R, Math.PI / 2, g) / pendulumQuarter(R, 0.01, g)).toBeCloseTo(1.18, 2)
  })

  it('cannot climb above its starting height', () => {
    // A hump above the start: the bead never gets over it.
    const tr = makeTrack(
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: -0.2 },
        { x: 3, y: 1 },
      ],
      g,
    )
    expect(travelTime(tr)).toBe(Infinity)
  })
})
