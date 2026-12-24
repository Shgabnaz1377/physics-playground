import { describe, expect, it } from 'vitest'
import { acceleration, magnets, potential, settle, step, type State } from '@/physics/magpend'

const P = { n: 3, k: 0.5, gamma: 0.2, h: 0.25 }
const rot = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]

describe('magnetic pendulum', () => {
  it('has the centre as an equilibrium by symmetry, and the force is minus the gradient of the potential', () => {
    const [ax, ay] = acceleration(0, 0, 0, 0, P)
    expect(Math.hypot(ax, ay)).toBeLessThan(1e-12)
    const e = 1e-6
    for (const [x, y] of [
      [0.3, -0.2],
      [-0.7, 0.5],
      [1.2, 1.1],
    ] as const) {
      const [fx, fy] = acceleration(x, y, 0, 0, P)
      expect(fx).toBeCloseTo(-(potential(x + e, y, P) - potential(x - e, y, P)) / (2 * e), 6)
      expect(fy).toBeCloseTo(-(potential(x, y + e, P) - potential(x, y - e, P)) / (2 * e), 6)
    }
  })

  it('keeps energy without friction, and only loses it with friction', () => {
    const energy = (s: State) => 0.5 * (s.vx ** 2 + s.vy ** 2) + potential(s.x, s.y, P)
    const free = { ...P, gamma: 0 }
    const s: State = { x: 1.4, y: -0.6, vx: 0, vy: 0 }
    const E0 = energy(s)
    let drift = 0
    for (let i = 0; i < 20000; i++) {
      step(s, 0.002, free)
      drift = Math.max(drift, Math.abs(energy(s) - E0))
    }
    expect(drift / Math.abs(E0)).toBeLessThan(0.02)
    const d: State = { x: 1.4, y: -0.6, vx: 0, vy: 0 }
    let last = energy(d)
    let rises = 0
    for (let i = 0; i < 20000; i++) {
      step(d, 0.002, P)
      const E = energy(d)
      if (E > last + 1e-7) rises++
      last = E
    }
    expect(rises).toBe(0)
    expect(last).toBeLessThan(E0)
  })

  it('settles over the magnet it starts next to', () => {
    const M = magnets(3)
    for (let i = 0; i < 3; i++) {
      const r = settle(M[i]![0] * 0.95, M[i]![1] * 0.95, P)
      expect(r.magnet).toBe(i)
    }
  })

  it('has basins with the three-fold symmetry of the magnets', () => {
    let agree = 0
    let tried = 0
    for (let k = 0; k < 40; k++) {
      const x = -1.8 + (3.6 * ((k * 0.618) % 1))
      const y = -1.8 + (3.6 * ((k * 0.382) % 1))
      const a = settle(x, y, P, 0.01)
      const [rx, ry] = rot(x, y, (2 * Math.PI) / 3)
      const b = settle(rx, ry, P, 0.01)
      if (a.magnet < 0 || b.magnet < 0) continue
      tried++
      if (b.magnet === (a.magnet + 1) % 3) agree++
    }
    expect(tried).toBeGreaterThan(30)
    // Far-flung starts are chaotic, so a few may disagree through rounding; nearly all must match.
    expect(agree / tried).toBeGreaterThan(0.85)
  })

  it('switches basins many times along a short line: the boundary is fractal', () => {
    let switches = 0
    let last = -2
    const slippery = { ...P, gamma: 0.15 }
    for (let i = 0; i <= 400; i++) {
      const r = settle(i * 0.001, -2.2, slippery, 0.01, 120)
      if (last !== -2 && r.magnet !== last) switches++
      last = r.magnet
    }
    expect(switches).toBeGreaterThan(20)
  })
})
