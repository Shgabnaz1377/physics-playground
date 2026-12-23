import { describe, expect, it } from 'vitest'
import { contour, field, field3, fieldLines, fluxThroughSphere, potential, type Charge } from '@/physics/electro'

const dipole: Charge[] = [
  { x: -1, y: 0, q: 1 },
  { x: 1, y: 0, q: -1 },
]
const box = { x0: -10, y0: -10, x1: 10, y1: 10 }

describe('electrostatics of point charges', () => {
  it('has the Coulomb field and potential, and E = −∇V', () => {
    const one = [{ x: 0, y: 0, q: 2 }]
    const [ex, ey] = field(one, 3, 4)
    expect(Math.hypot(ex, ey)).toBeCloseTo(2 / 25, 12)
    expect(ex / ey).toBeCloseTo(3 / 4, 12)
    expect(potential(one, 3, 4)).toBeCloseTo(2 / 5, 12)
    const charges: Charge[] = [...dipole, { x: 0.3, y: 1.2, q: 0.7 }]
    const h = 1e-5
    for (const [x, y] of [[0.2, 0.5], [-2, 1], [3, -2]] as const) {
      const [fx, fy] = field(charges, x, y)
      expect(fx).toBeCloseTo(-(potential(charges, x + h, y) - potential(charges, x - h, y)) / (2 * h), 6)
      expect(fy).toBeCloseTo(-(potential(charges, x, y + h) - potential(charges, x, y - h)) / (2 * h), 6)
    }
  })

  it('obeys Gauss: flux out of a sphere is 4π times the charge inside', () => {
    const charges: Charge[] = [
      { x: 0, y: 0, q: 1.5 },
      { x: 0.5, y: 0.2, q: -0.4 },
      { x: 4, y: 0, q: 3 },
    ]
    expect(fluxThroughSphere(charges, 0, 0, 1.5) / (4 * Math.PI)).toBeCloseTo(1.1, 3)
    expect(fluxThroughSphere(charges, 0, 0, 2.5) / (4 * Math.PI)).toBeCloseTo(1.1, 3)
    expect(fluxThroughSphere(charges, 4, 0, 1) / (4 * Math.PI)).toBeCloseTo(3, 3)
    expect(Math.abs(fluxThroughSphere(charges, -3, 3, 1))).toBeLessThan(1e-3)
  })

  it('makes the dipole field point from + to − on the axis between them and V antisymmetric', () => {
    const [ex] = field(dipole, 0, 0)
    expect(ex).toBeCloseTo(2, 12)
    expect(potential(dipole, 0, 3)).toBeCloseTo(0, 12)
    expect(potential(dipole, -0.5, 0.7)).toBeCloseTo(-potential(dipole, 0.5, 0.7), 12)
    // Far away the field falls like 1/r³: doubling the distance divides it by 8.
    const far = (r: number) => Math.hypot(...field3(dipole, 0, r))
    expect(far(40) / far(80)).toBeCloseTo(8, 1)
  })

  it('traces field lines from + that end on − for a dipole, following E', () => {
    const lines = fieldLines(dipole, { perCharge: 12, step: 0.02, maxLength: 60, radius: 0.08, bounds: box })
    const fromPlus = lines.filter((l) => l.from === 0)
    expect(fromPlus).toHaveLength(12)
    // Lines leaving straight away from the other charge go far; the rest land on the − charge.
    const landed = fromPlus.filter((l) => l.to === 1).length
    expect(landed).toBeGreaterThanOrEqual(10)
    // Each step of a line is along E.
    const l = fromPlus[3]!.points
    for (let k = 4; k + 3 < Math.min(l.length, 200); k += 2) {
      const [ex, ey] = field(dipole, l[k]!, l[k + 1]!)
      const dx = l[k + 2]! - l[k]!
      const dy = l[k + 3]! - l[k + 1]!
      expect((dx * ex + dy * ey) / (Math.hypot(dx, dy) * Math.hypot(ex, ey))).toBeGreaterThan(0.99)
    }
  })

  it('gives every charge its share of lines, even an unbalanced pair', () => {
    const pair: Charge[] = [
      { x: -1, y: 0, q: 1 },
      { x: 1, y: 0, q: -3 },
    ]
    const lines = fieldLines(pair, { perCharge: 8, step: 0.02, maxLength: 60, radius: 0.08, bounds: box })
    const atMinus = lines.filter((l) => l.from === 1 || l.to === 1).length
    expect(atMinus).toBeGreaterThanOrEqual(22)
    // The +1 charge gets about its share (8) of the lines traced from the −3 charge.
    const atPlus = lines.filter((l) => l.from === 0 || l.to === 0).length
    expect(atPlus).toBeGreaterThanOrEqual(6)
    expect(atPlus).toBeLessThanOrEqual(11)
  })

  it('draws contours where a grid crosses the level', () => {
    // r² on an 11 × 11 grid centred at (5, 5): the contour at level 9 is the circle of radius 3.
    const n = 11
    const v = new Float64Array(n * n)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = (i - 5) ** 2 + (j - 5) ** 2
    const seg = contour(v, n, n, 9.5)
    expect(seg.length).toBeGreaterThan(40)
    for (let k = 0; k < seg.length; k += 2) {
      const r = Math.hypot(seg[k]! - 5, seg[k + 1]! - 5)
      expect(Math.abs(r - Math.sqrt(9.5))).toBeLessThan(0.15)
    }
    expect(contour(v, n, n, 1000)).toHaveLength(0)
  })
})
