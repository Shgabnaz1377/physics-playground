import { describe, expect, it } from 'vitest'
import { mulberry32 } from '@/lib/random'
import { advance, area, carnotCorners, carnotIdeal, createEngine, createGas, kinetic, runEngine, temperature } from '@/physics/engine'

describe('ideal gas', () => {
  it('conserves energy in a closed, insulated box, and stays isotropic', () => {
    const g = createGas(500, 1, 1, 1.5, mulberry32(1))
    // Start anisotropic: all the energy in vx.
    for (let i = 0; i < g.n; i++) {
      g.vx[i] = Math.sqrt(3) * Math.sign(g.vx[i]! || 1)
      g.vy[i] = 0
    }
    const e0 = kinetic(g)
    for (let k = 0; k < 4000; k++) advance(g, 0.005)
    expect(Math.abs(kinetic(g) - e0) / e0).toBeLessThan(1e-12)
    let sx = 0
    let sy = 0
    for (let i = 0; i < g.n; i++) {
      sx += g.vx[i]! ** 2
      sy += g.vy[i]! ** 2
    }
    expect(Math.abs(sx - sy) / (sx + sy)).toBeLessThan(0.08)
  })

  it('reaches the bath temperature and obeys P A = N T', () => {
    const g = createGas(2000, 1, 0.8, 0.5, mulberry32(2))
    g.bath = 2
    for (let k = 0; k < 6000; k++) advance(g, 0.004)
    expect(temperature(g)).toBeCloseTo(2, 0)
    expect(Math.abs(temperature(g) - 2) / 2).toBeLessThan(0.05)
    // Measure the pressure on the (still) piston: momentum per unit time per unit width.
    g.impulse = 0
    let T = 0
    const steps = 5000
    for (let k = 0; k < steps; k++) {
      advance(g, 0.004)
      T += temperature(g)
    }
    T /= steps
    const P = g.impulse / (steps * 0.004 * g.width)
    expect(Math.abs((P * area(g)) / (g.n * T) - 1)).toBeLessThan(0.04)
  })

  it('heats up as T·A = const under slow adiabatic compression (γ = 2)', () => {
    const g = createGas(2000, 1, 1, 1, mulberry32(3))
    for (let k = 0; k < 500; k++) advance(g, 0.004)
    const T0 = temperature(g)
    const A0 = area(g)
    g.u = -0.01
    while (g.h > 0.5) advance(g, 0.004)
    g.u = 0
    const ratio = (temperature(g) * area(g)) / (T0 * A0)
    expect(Math.abs(ratio - 1)).toBeLessThan(0.03)
    // And the work done on the gas is exactly its energy gain.
    expect(-g.work).toBeCloseTo(kinetic(g) - T0 * g.n, 6)
  })
})

describe('Carnot cycle', () => {
  it('has the corners and ideal efficiency of the textbook cycle', () => {
    const [h1, h2, h3, h4] = carnotCorners(0.2, 2, 2, 1)
    expect([h1, h2, h3, h4]).toEqual([0.2, 0.4, 0.8, 0.4])
    const ideal = carnotIdeal(100, 2, 2, 1)
    expect(ideal.efficiency).toBe(0.5)
    expect(ideal.work / ideal.heat).toBeCloseTo(0.5, 12)
  })

  it('run slowly, converts heat to work at close to 1 − Tc/Th, and never above it', () => {
    const e = createEngine(1500, 0.25, 2, 2, 1, 0.004, mulberry32(5))
    // Let the gas settle with the hot bath before the first full cycle.
    while (e.cycles < 2) runEngine(e, 0.004)
    const eta = e.last!.work / e.last!.heatIn
    const ideal = carnotIdeal(1500, 2, 2, 1)
    expect(eta).toBeLessThan(ideal.efficiency + 0.03)
    expect(eta).toBeGreaterThan(ideal.efficiency - 0.06)
    expect(Math.abs(e.last!.work / ideal.work - 1)).toBeLessThan(0.2)
  })
})
