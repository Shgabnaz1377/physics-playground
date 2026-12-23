import { describe, expect, it } from 'vitest'
import { ampere, enclosed, ellipticKE, field, fieldLine, loopAxisField, loopField, loopFieldNumeric, solenoid, type Conductor, type Loop } from '@/physics/biot'

describe('Biot–Savart', () => {
  it('elliptic integrals match known values', () => {
    const [K0, E0] = ellipticKE(0)
    expect(K0).toBeCloseTo(Math.PI / 2, 14)
    expect(E0).toBeCloseTo(Math.PI / 2, 14)
    const [K, E] = ellipticKE(0.5)
    expect(K).toBeCloseTo(1.8540746773013719, 12)
    expect(E).toBeCloseTo(1.3506438810476755, 12)
  })

  it('a straight wire: B = I/(2πr), circling anticlockwise for current out of the plane', () => {
    const w: Conductor[] = [{ kind: 'wire', x: 1, y: -2, I: 3 }]
    const [bx, by] = field(w, 1 + 0.5, -2)
    expect(bx).toBeCloseTo(0, 12)
    expect(by).toBeCloseTo(3 / (2 * Math.PI * 0.5), 12)
  })

  it('a loop: μ0I/2R at the centre, the textbook formula on the axis, and the Biot–Savart sum off it', () => {
    expect(loopField(2, 3, 0, 0)[0]).toBeCloseTo(3 / 4, 12)
    for (const z of [0.3, 1, 4]) expect(loopField(2, 3, z, 0)[0]).toBeCloseTo(loopAxisField(2, 3, z), 12)
    const l: Loop = { kind: 'loop', cx: 0.5, cy: 0.2, R: 1.5, I: 2 }
    for (const [x, y] of [
      [1.3, 0.9],
      [-0.4, -2.1],
      [0.7, 1.6],
    ] as const) {
      const [bx, by] = field([l], x, y)
      const [nx, ny, nz] = loopFieldNumeric(l, x, y, 0)
      expect(bx).toBeCloseTo(nx, 5)
      expect(by).toBeCloseTo(ny, 5)
      expect(nz).toBeCloseTo(0, 10)
    }
  })

  it('the loop field has no divergence', () => {
    const R = 1
    const h = 1e-4
    for (const [z, rho] of [
      [0.4, 0.5],
      [1.2, 1.7],
    ] as const) {
      const dBz = (loopField(R, 1, z + h, rho)[0] - loopField(R, 1, z - h, rho)[0]) / (2 * h)
      const drB = ((rho + h) * loopField(R, 1, z, rho + h)[1] - (rho - h) * loopField(R, 1, z, rho - h)[1]) / (2 * h)
      expect(dBz + drB / rho).toBeCloseTo(0, 6)
    }
  })

  it('Helmholtz spacing d = R makes the centre field flat to fourth order', () => {
    const pair = (d: number): Conductor[] => [
      { kind: 'loop', cx: -d / 2, cy: 0, R: 1, I: 1 },
      { kind: 'loop', cx: d / 2, cy: 0, R: 1, I: 1 },
    ]
    const flat = (d: number) => {
      const c = field(pair(d), 0, 0)[0]
      return Math.abs(field(pair(d), 0.2, 0)[0] - c) / c
    }
    expect(flat(1)).toBeLessThan(2e-3)
    expect(flat(0.6)).toBeGreaterThan(10 * flat(1))
    expect(flat(1.4)).toBeGreaterThan(10 * flat(1))
    // Off axis too, at the same distance.
    const c = field(pair(1), 0, 0)[0]
    expect(Math.abs(field(pair(1), 0, 0.2)[0] - c) / c).toBeLessThan(3e-3)
  })

  it('a long solenoid: B = μ0 n I inside, almost nothing outside', () => {
    const turns = 200
    const L = 20
    const s = solenoid(turns, 1, L, 1.5)
    const n = (turns - 1) / L
    expect(field(s, 0, 0)[0] / (n * 1.5)).toBeCloseTo(1, 2)
    expect(field(s, 0, 0.6)[0] / (n * 1.5)).toBeCloseTo(1, 2)
    expect(Math.abs(field(s, 0, 2.5)[0])).toBeLessThan(0.01 * n * 1.5)
    // Half the inside value at each open end.
    expect(field(s, L / 2, 0)[0] / (n * 1.5)).toBeCloseTo(0.5, 1)
  })

  it("Ampère's law: the line integral counts only the current inside", () => {
    const cs: Conductor[] = [
      { kind: 'wire', x: 0, y: 0, I: 2 },
      { kind: 'wire', x: 3, y: 0, I: -0.5 },
      { kind: 'loop', cx: -3, cy: 0, R: 1, I: 1.2 },
    ]
    for (const [cx, cy, r] of [
      [0, 0, 1],
      [1.5, 0, 2.2],
      [-3, 1, 0.5],
      [-3, -1, 0.5],
      [-3, 0, 2],
      [0, 5, 1],
    ] as const) {
      const I = enclosed(cs, cx, cy, r)
      expect(ampere(cs, cx, cy, r, 2000)).toBeCloseTo(I, 3)
    }
    expect(enclosed(cs, -3, 1, 0.5)).toBeCloseTo(1.2, 12)
  })

  it('field lines around a wire close on themselves as circles', () => {
    const pts = fieldLine([{ kind: 'wire', x: 0, y: 0, I: 1 }], 1, 0, [-3, 3, -3, 3], 0.02)
    for (let i = 0; i < pts.length; i += 2) expect(Math.hypot(pts[i]!, pts[i + 1]!)).toBeCloseTo(1, 3)
    expect(pts.length / 2).toBeGreaterThan(300)
  })
})
