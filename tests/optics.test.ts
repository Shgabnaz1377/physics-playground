import { describe, expect, it } from 'vitest'
import {
  LINE_C,
  LINE_D,
  LINE_F,
  abbe,
  axisCrossing,
  backFocalDistance,
  cauchy,
  criticalAngle,
  lens,
  lensmaker,
  minimumDeviation,
  pool,
  prism,
  refract,
  trace,
  type Scene,
} from '@/physics/optics'

const flat = (n: number) => () => n

describe('Snell’s law', () => {
  it('keeps n sin θ and reflects totally beyond the critical angle', () => {
    for (const deg of [0, 10, 30, 60, 85]) {
      const th = (deg * Math.PI) / 180
      const d = refract(Math.sin(th), -Math.cos(th), 0, 1, 1, 1.5)!
      expect(Math.hypot(d[0], d[1])).toBeCloseTo(1, 12)
      expect(1.5 * d[0]).toBeCloseTo(Math.sin(th), 12)
      expect(d[1]).toBeLessThan(0)
    }
    const c = criticalAngle(1.5, 1)
    expect(refract(Math.sin(c - 1e-6), -Math.cos(c - 1e-6), 0, 1, 1.5, 1)).not.toBeNull()
    expect(refract(Math.sin(c + 1e-6), -Math.cos(c + 1e-6), 0, 1, 1.5, 1)).toBeNull()
  })
})

describe('lenses', () => {
  it('brings paraxial rays to the thick-lens back focus', () => {
    for (const [R1, R2, t, n] of [
      [60, -60, 8, 1.5],
      [100, -40, 12, 1.7],
      [80, Infinity, 6, 1.52],
    ] as const) {
      const scene: Scene = { elements: [lens({ x0: 0, R1, R2, t, H: 20, index: flat(n) })], ambient: 1 }
      const res = trace(scene, { x: -100, y: 0.05, dx: 1, dy: 0 }, LINE_D)
      const focus = axisCrossing(res.out)
      const expected = t / 2 + backFocalDistance(n, R1, R2, t)
      expect(Math.abs(focus - expected) / expected).toBeLessThan(2e-5)
    }
    // A thin symmetric lens: f = R / (2(n − 1)).
    expect(lensmaker(1.5, 100, -100, 0)).toBeCloseTo(100, 10)
  })

  it('focuses marginal rays short of the paraxial focus (spherical aberration)', () => {
    const scene: Scene = { elements: [lens({ x0: 0, R1: 60, R2: -60, t: 10, H: 25, index: flat(1.5) })], ambient: 1 }
    const at = (y: number) => axisCrossing(trace(scene, { x: -100, y, dx: 1, dy: 0 }, LINE_D).out)
    const f0 = at(0.05)
    const lsa = [5, 10, 15, 20].map((y) => f0 - at(y))
    // Longitudinal aberration grows with height, close to ∝ y² at small heights.
    for (let i = 1; i < lsa.length; i++) expect(lsa[i]!).toBeGreaterThan(lsa[i - 1]!)
    expect(lsa[1]! / lsa[0]!).toBeGreaterThan(3.6)
    expect(lsa[1]! / lsa[0]!).toBeLessThan(4.4)
  })

  it('diverges light through a concave lens from a virtual focus', () => {
    const R = 50
    const t = 4
    const scene: Scene = { elements: [lens({ x0: 0, R1: -R, R2: R, t, H: 20, index: flat(1.5) })], ambient: 1 }
    const out = trace(scene, { x: -100, y: 0.05, dx: 1, dy: 0 }, LINE_D).out
    expect(out.dy).toBeGreaterThan(0)
    const virt = axisCrossing(out)
    expect(virt).toBeLessThan(0)
    expect(virt - t / 2).toBeCloseTo(backFocalDistance(1.5, -R, R, t), 2)
  })

  it('focuses blue light closer than red (chromatic aberration)', () => {
    const n = cauchy(1.5168)
    expect(n(LINE_D)).toBeCloseTo(1.5168, 10)
    // BK7 has an Abbe number of about 64.
    expect(abbe(n)).toBeGreaterThan(55)
    expect(abbe(n)).toBeLessThan(75)
    const scene: Scene = { elements: [lens({ x0: 0, R1: 80, R2: -80, t: 8, H: 20, index: n })], ambient: 1 }
    const focus = (nm: number) => axisCrossing(trace(scene, { x: -100, y: 0.1, dx: 1, dy: 0 }, nm).out)
    expect(focus(LINE_F)).toBeLessThan(focus(LINE_D))
    expect(focus(LINE_D)).toBeLessThan(focus(LINE_C))
    // Longitudinal colour ≈ f/V for a thin lens.
    const f = lensmaker(n(LINE_D), 80, -80, 8)
    expect((focus(LINE_C) - focus(LINE_F)) / (f / abbe(n))).toBeCloseTo(1, 1)
  })
})

describe('prism and water', () => {
  it('deviates least at symmetric passage, by 2 asin(n sin A/2) − A', () => {
    const A = (60 * Math.PI) / 180
    const n = 1.6
    const scene: Scene = { elements: [prism(0, 0, 60, A, flat(n))], ambient: 1 }
    let dmin = Infinity
    for (let deg = 35; deg <= 80; deg += 0.05) {
      // Aim at the middle of the left face, incidence measured from its normal (−cos A/2, sin A/2).
      const th = (deg * Math.PI) / 180
      const nx = -Math.cos(A / 2)
      const ny = Math.sin(A / 2)
      // Rotate the inward normal (−nx, −ny) by θ (anticlockwise, towards the base).
      const dx = -nx * Math.cos(th) + ny * Math.sin(th)
      const dy = -ny * Math.cos(th) - nx * Math.sin(th)
      // The middle of the left face, which runs from (−30, 0) to the apex.
      const px = -30 + 30 * Math.sin(A / 2)
      const py = 30 * Math.cos(A / 2)
      const res = trace(scene, { x: px - 50 * dx, y: py - 50 * dy, dx, dy }, LINE_D)
      if (res.tir) continue
      const dev = Math.atan2(dx * res.out.dy - dy * res.out.dx, dx * res.out.dx + dy * res.out.dy)
      dmin = Math.min(dmin, Math.abs(dev))
    }
    expect(dmin).toBeCloseTo(minimumDeviation(n, A), 4)
  })

  it('traps light under water beyond the critical angle', () => {
    const nw = 1.333
    const scene: Scene = { elements: [pool(0, -500, 500, 500, flat(nw))], ambient: 1 }
    const c = criticalAngle(nw, 1)
    expect((c * 180) / Math.PI).toBeCloseTo(48.6, 1)
    for (const [deg, escapes] of [
      [30, true],
      [48, true],
      [49.5, false],
      [70, false],
    ] as const) {
      const th = (deg * Math.PI) / 180
      const res = trace(scene, { x: 0, y: -50, dx: Math.sin(th), dy: Math.cos(th) }, LINE_D, 1)
      expect(res.out.dy > 0).toBe(escapes)
      if (escapes) expect(Math.sin(Math.atan2(res.out.dx, res.out.dy))).toBeCloseTo(nw * Math.sin(th), 9)
    }
  })
})
