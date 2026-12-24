import { describe, expect, it } from 'vitest'
import { at, criticalMu, energy, G, motion, SHAPES, timeToBottom } from '@/physics/rolling'

const shape = (id: string) => SHAPES.find((s) => s.id === id)!
const DEG = Math.PI / 180

describe('rolling down a slope', () => {
  it('a rolling body accelerates at g sin θ / (1 + k), whatever its mass or size', () => {
    for (const s of SHAPES.filter((s) => !s.slides)) {
      const m = motion(s, 20 * DEG, 1)
      expect(m.slipping).toBe(false)
      expect(m.a).toBeCloseTo((G * Math.sin(20 * DEG)) / (1 + s.k), 12)
      expect(m.spin).toBe(m.a)
    }
  })

  it('finishes in the order ball, cylinder, hollow ball, hoop, with the frictionless block ahead of all', () => {
    const times = SHAPES.map((s) => timeToBottom(motion(s, 15 * DEG, 0.8), 3))
    const [ball, cyl, shell, hoop, block] = times
    expect(block).toBeLessThan(ball!)
    expect(ball).toBeLessThan(cyl!)
    expect(cyl).toBeLessThan(shell!)
    expect(shell).toBeLessThan(hoop!)
    // Times scale as √(1 + k): the hoop takes √2 times as long as the block.
    expect(hoop! / block!).toBeCloseTo(Math.SQRT2, 12)
  })

  it('rolling conserves energy: the drop goes into motion and spin, half and half for a hoop', () => {
    for (const s of SHAPES) {
      const m = motion(s, 30 * DEG, 1)
      const e = energy(s, m, at(m, 0.7), 30 * DEG, 1)
      expect(e.heat).toBe(0)
      expect(e.translational + e.rotational).toBeCloseTo(e.released, 10)
    }
    const hoop = shape('hoop')
    const m = motion(hoop, 30 * DEG, 1)
    const e = energy(hoop, m, at(m, 1), 30 * DEG, 1)
    expect(e.rotational / e.translational).toBeCloseTo(1, 12)
  })

  it('skids below the critical friction, and the energy lost in the skid is heat', () => {
    const hoop = shape('hoop')
    const theta = 40 * DEG
    const muC = criticalMu(1, theta)
    expect(muC).toBeCloseTo(Math.tan(theta) / 2, 12)
    expect(motion(hoop, theta, muC * 1.001).slipping).toBe(false)
    const m = motion(hoop, theta, muC * 0.5)
    expect(m.slipping).toBe(true)
    // Skidding: the centre runs ahead of the unrolled rim.
    expect(m.a).toBeGreaterThan(m.spin)
    const s = at(m, 1.3)
    const e = energy(hoop, m, s, theta, muC * 0.5)
    expect(e.heat).toBeGreaterThan(0)
    expect(e.translational + e.rotational + e.heat).toBeCloseTo(e.released, 10)
    // With no friction at all nothing spins and the hoop slides like the block.
    const ice = motion(hoop, theta, 0)
    expect(ice.spin).toBe(0)
    expect(ice.a).toBeCloseTo(G * Math.sin(theta), 12)
  })

  it('a skidding body is faster than a rolling one, but never faster than the frictionless block', () => {
    const theta = 35 * DEG
    const ball = shape('sphere')
    const rolling = motion(ball, theta, 1).a
    const skidding = motion(ball, theta, criticalMu(ball.k, theta) / 2).a
    expect(skidding).toBeGreaterThan(rolling)
    expect(skidding).toBeLessThan(G * Math.sin(theta))
  })
})
