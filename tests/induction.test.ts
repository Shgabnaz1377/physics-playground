import { describe, expect, it } from 'vitest'
import { G, MU0, coil, dipoleBz, dragCoefficient, dragTable, lookup, emf, fallStep, flux, fluxSlope, totalSlope, tube, tubeDragLimit, type Fall } from '@/physics/induction'

describe('flux of a dipole', () => {
  it('matches the field integrated over the loop, and its derivative', () => {
    const m = 2
    const a = 0.015
    for (const z of [0.002, 0.01, 0.03, 0.1]) {
      // ∫ B_z 2πρ dρ over the disc, by the midpoint rule.
      const n = 4000
      let s = 0
      for (let i = 0; i < n; i++) {
        const rho = ((i + 0.5) / n) * a
        s += dipoleBz(m, rho, z) * 2 * Math.PI * rho * (a / n)
      }
      expect(s / flux(m, a, z)).toBeCloseTo(1, 5)
      const h = 1e-7
      expect((flux(m, a, z + h) - flux(m, a, z - h)) / (2 * h) / fluxSlope(m, a, z)).toBeCloseTo(1, 5)
    }
    // Largest at the centre: μ0 m / 2a.
    expect(flux(m, a, 0)).toBeCloseTo((MU0 * m) / (2 * a), 15)
  })
})

describe('a magnet through a coil', () => {
  const m = 3
  const M = 0.02
  const c = coil(200, 0.04, 0, 0.015, 5)

  function drop(h: number, cond = c) {
    let s: Fall = { z: h, v: 0, t: 0, heat: 0 }
    const trace: { t: number; z: number; v: number; e: number }[] = []
    while (s.z > -h) {
      s = fallStep(s, M, (z) => dragCoefficient(cond, m, z), 1e-4)
      trace.push({ t: s.t, z: s.z, v: s.v, e: emf(cond, m, s.z, s.v) })
    }
    return { s, trace }
  }

  it('balances lost mechanical energy against Joule heat', () => {
    const h = 0.3
    const { s } = drop(h)
    const lost = M * G * (h - s.z) - 0.5 * M * s.v * s.v
    expect(lost).toBeGreaterThan(0)
    expect(s.heat / lost).toBeCloseTo(1, 6)
  })

  it('gives two opposite pulses whose areas are the flux change, the second shorter and taller', () => {
    const { trace } = drop(0.3)
    let pos = 0
    let neg = 0
    let peakPos = 0
    let peakNeg = 0
    for (let i = 1; i < trace.length; i++) {
      const e = trace[i]!.e
      const dt = trace[i]!.t - trace[i - 1]!.t
      if (e > 0) pos += e * dt
      else neg += e * dt
      peakPos = Math.max(peakPos, e)
      peakNeg = Math.min(peakNeg, e)
    }
    // ∫ EMF dt = −ΔΦ: up to the full linkage, then back down.
    let linkage = 0
    for (const zk of c.z) linkage += flux(m, c.a, zk)
    const start = c.z.reduce((acc, zk) => acc + flux(m, c.a, 0.3 - zk), 0)
    expect(Math.abs(pos + neg)).toBeLessThan(0.01 * pos)
    expect(Math.abs(Math.max(pos, -neg) - (linkage - start)) / linkage).toBeLessThan(0.01)
    // Falling faster on the way out, the second pulse is larger in magnitude.
    expect(Math.abs(peakNeg) + Math.abs(peakPos)).toBeGreaterThan(0)
    const first = trace.find((p) => Math.abs(p.e) > 0.5 * Math.max(peakPos, -peakNeg))!.e
    const second = Math.sign(first) > 0 ? peakNeg : peakPos
    expect(Math.abs(second)).toBeGreaterThan(Math.abs(Math.sign(first) > 0 ? peakPos : peakNeg))
  })

  it('lets the magnet fall freely with the circuit open', () => {
    const open = coil(200, 0.04, 0, 0.015, Infinity)
    const { s } = drop(0.3, open)
    expect(s.v).toBeCloseTo(-Math.sqrt(2 * G * (0.3 - s.z)), 6)
    expect(totalSlope(open, m, 0)).toBeCloseTo(0, 12)
  })
})

describe('a magnet in a copper tube', () => {
  it('reaches the terminal speed M g / K∞ of a long thin tube', () => {
    const m = 3
    const M = 0.021
    const a = 0.012
    const sigma = 5.96e7
    const w = 1.5e-3
    const t = tube(-0.6, 0.6, a, sigma, w)
    const Kinf = tubeDragLimit(m, a, sigma, w)
    expect(dragCoefficient(t, m, 0) / Kinf).toBeCloseTo(1, 3)
    // The tabulated K(z) used by the page, interpolated linearly.
    const table = dragTable(t, m, -0.3, 0.4, 2000)
    expect(lookup(table, table.K, 0.0001) / dragCoefficient(t, m, 0.0001)).toBeCloseTo(1, 5)
    let s: Fall = { z: 0.3, v: 0, t: 0, heat: 0 }
    while (s.z > -0.2) s = fallStep(s, M, (z) => lookup(table, table.K, z), 1e-3)
    const vt = (M * G) / Kinf
    expect(Math.abs(-s.v / vt - 1)).toBeLessThan(0.002)
    // A few centimetres per second, as in the classroom demonstration.
    expect(vt).toBeGreaterThan(0.03)
    expect(vt).toBeLessThan(0.2)
  })
})
