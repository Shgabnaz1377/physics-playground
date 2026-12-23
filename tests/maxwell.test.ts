import { describe, expect, it } from 'vitest'
import { createFdtd, energy, fresnelNormal, inject, paint, plateCutoff, ramp, steeringAngle, stepFdtd, yeeEnergy, yeeOmega } from '@/physics/maxwell'

describe('a closed box with conducting walls', () => {
  it('conserves the Yee energy exactly while the plain field energy only stays near it', () => {
    const g = createFdtd(60, 50, { S: 0.6 })
    // A Gaussian pulse, off-centre so many modes are excited.
    for (let y = 1; y < 49; y++) for (let x = 1; x < 59; x++) g.ez[y * 60 + x] = Math.exp(-((x - 20) ** 2 + (y - 30) ** 2) / 40)
    paint(g, (x, y) => x > 35 && x < 45 && y > 10 && y < 40, { eps: 4 })
    let ref = NaN
    let lo = Infinity
    let hi = -Infinity
    for (let n = 0; n < 3000; n++) {
      const ez = g.ez.slice()
      const hx = g.hx.slice()
      const hy = g.hy.slice()
      stepFdtd(g)
      const w = yeeEnergy(g, ez, hx, hy)
      if (n === 0) ref = w
      expect(Math.abs(w / ref - 1)).toBeLessThan(1e-10)
      const e = energy(g)
      lo = Math.min(lo, e)
      hi = Math.max(hi, e)
    }
    expect(hi / lo - 1).toBeLessThan(0.15)
  })

  it('rings at the cavity frequency the Yee dispersion relation predicts', () => {
    const L = 41
    const g = createFdtd(L + 2, L + 2, { S: 0.5 })
    // E_z = 0 on the cells x = 0 and x = L + 1, so the (1,1) mode is sin(πx/(L+1)).
    const k = Math.PI / (L + 1)
    for (let y = 1; y <= L; y++) for (let x = 1; x <= L; x++) g.ez[y * (L + 2) + x] = Math.sin(k * x) * Math.sin(k * y)
    const c = ((L + 2) * (L + 2)) >> 1
    const crossings: number[] = []
    let prev = g.ez[c]!
    for (let n = 0; n < 4000; n++) {
      stepFdtd(g)
      const v = g.ez[c]!
      if (prev > 0 !== v > 0) crossings.push(g.t - (g.S * v) / (v - prev))
      prev = v
    }
    const period = (2 * (crossings.at(-1)! - crossings[0]!)) / (crossings.length - 1)
    const w = (2 * Math.PI) / period
    expect(w / yeeOmega(k, k, 0.5)).toBeCloseTo(1, 4)
    // And close to the continuum value √2 π/(L+1).
    expect(w / (Math.SQRT2 * k)).toBeCloseTo(1, 2)
  })
})

/** A plane wave along x: a periodic strip, one cell tall, with absorbing ends. */
function strip(nx: number, nRight: number) {
  const g = createFdtd(nx, 4, { S: 0.5, absorb: 30, periodicY: true })
  if (nRight !== 1) paint(g, (x) => x >= nx / 2, { eps: nRight * nRight })
  return g
}

function pulse(g: ReturnType<typeof createFdtd>, x0: number, steps: number, record: (n: number) => void) {
  for (let n = 0; n < steps; n++) {
    const t = n * g.S
    const v = Math.exp(-(((t - 40) / 10) ** 2))
    for (let y = 0; y < g.ny; y++) inject(g, x0, y, v)
    stepFdtd(g)
    record(n)
  }
}

describe('plane waves', () => {
  it('travel at c/n in a dielectric', () => {
    for (const n of [1, 2]) {
      const g = createFdtd(800, 4, { S: 0.5, absorb: 30, periodicY: true })
      if (n !== 1) paint(g, () => true, { eps: n * n })
      const a = 100
      const b = 300
      let ta = 0
      let tb = 0
      let ma = 0
      let mb = 0
      pulse(g, 60, 1800, () => {
        const va = Math.abs(g.ez[g.nx + a]!)
        const vb = Math.abs(g.ez[g.nx + b]!)
        if (va > ma) [ma, ta] = [va, g.t]
        if (vb > mb) [mb, tb] = [vb, g.t]
      })
      expect((b - a) / (tb - ta)).toBeCloseTo(1 / n, 2)
    }
  })

  it('reflect from glass with the Fresnel amplitude, and from a conductor with −1', () => {
    const nx = 1200
    const probe = 300
    const run = (m?: { eps?: number; pec?: boolean }) => {
      const g = strip(nx, 1)
      if (m) paint(g, (x) => x >= nx / 2, m)
      const trace: number[] = []
      pulse(g, 100, 3600, () => trace.push(g.ez[g.nx + probe]!))
      return trace
    }
    const free = run()
    // Compare the reflected pulse with the incident one by their L2 norms (which the grid's
    // slight dispersion leaves alone) and take the sign from the largest sample.
    const norm = (tr: number[]) => Math.sqrt(tr.reduce((a, v) => a + v * v, 0))
    const peak = (tr: number[]) => tr.reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0)
    const ratio = (tr: number[]) => {
      const r = tr.map((v, i) => v - free[i]!)
      return (Math.sign(peak(r)) * norm(r)) / norm(free)
    }
    expect(ratio(run({ eps: 4 }))).toBeCloseTo(fresnelNormal(1, 2), 2)
    expect(ratio(run({ pec: true }))).toBeCloseTo(-1, 2)
  })

  it('are absorbed by the frame: little comes back from the open ends', () => {
    const g = strip(600, 1)
    let peakE = 0
    pulse(g, 300, 2400, () => {
      peakE = Math.max(peakE, energy(g))
    })
    expect(energy(g) / peakE).toBeLessThan(1e-4)
  })
})

describe('a parallel-plate guide', () => {
  it('passes a wave above the cut-off and blocks one below it', () => {
    const w = 20
    const through = (lambda: number) => {
      const g = createFdtd(300, w + 2 * 32, { S: 0.5, absorb: 30 })
      const y0 = 32
      // Plates at y0 − 1 and y0 + w from x = 40 into the absorbing frame, closed at x = 40,
      // so nothing reaches the probe except along the guide.
      paint(g, (x, y) => x >= 40 && y >= y0 - 1 && y <= y0 + w && (y === y0 - 1 || y === y0 + w || x === 40), { pec: true })
      const k = (2 * Math.PI) / lambda
      // Lock-in: the amplitude at the source frequency 100 cells down the guide, late in the run.
      let c = 0
      let s = 0
      for (let n = 0; n < 2400; n++) {
        const t = n * g.S
        for (let y = y0; y < y0 + w; y++) inject(g, 50, y, ramp(t, 100) * Math.sin(k * t) * Math.sin((Math.PI * (y - y0 + 1)) / (w + 1)))
        stepFdtd(g)
        if (n >= 1600) {
          const v = g.ez[(y0 + w / 2) * g.nx + 150]!
          c += v * Math.cos(k * g.t)
          s += v * Math.sin(k * g.t)
        }
      }
      return Math.hypot(c, s)
    }
    // Cut-off wavelength 2(w + 1) = 42 cells.
    expect(2 * Math.PI / plateCutoff(w + 1)).toBeCloseTo(42, 10)
    const above = through(30)
    const below = through(60)
    expect(below / above).toBeLessThan(1e-3)
  })
})

describe('a phased array', () => {
  it('steers its beam to sin θ = Δφ / (k d)', () => {
    const N = 16
    const d = 6
    const lambda = 16
    const dphi = 1.2
    const g = createFdtd(320, 320, { S: 0.5, absorb: 30 })
    const cx = 160
    const k = (2 * Math.PI) / lambda
    const avg = new Float64Array(g.nx * g.ny)
    for (let n = 0; n < 1400; n++) {
      const t = n * g.S
      for (let j = 0; j < N; j++) inject(g, 60, Math.round(cx + (j - (N - 1) / 2) * d), ramp(t, 40) * Math.sin(k * t - j * dphi))
      stepFdtd(g)
      if (n > 1000) for (let i = 0; i < avg.length; i++) avg[i] = avg[i]! + g.ez[i]! ** 2
    }
    // Brightest direction on an arc of radius 110 around the array's centre.
    let best = 0
    let bestTh = 0
    for (let a = -60; a <= 60; a += 0.5) {
      const th = (a * Math.PI) / 180
      const x = Math.round(60 + 110 * Math.cos(th))
      const y = Math.round(cx + 110 * Math.sin(th))
      const v = avg[y * g.nx + x]!
      if (v > best) [best, bestTh] = [v, th]
    }
    // A phase lag that grows with j (downwards in y) steers the beam toward +y.
    expect(Math.abs(bestTh - steeringAngle(dphi, lambda, d))).toBeLessThan((3 * Math.PI) / 180)
  })
})

describe('helpers', () => {
  it('give the guide cut-off, Fresnel coefficient, steering angle and a smooth ramp', () => {
    expect(plateCutoff(10)).toBeCloseTo(Math.PI / 10, 12)
    expect(fresnelNormal(1, 2)).toBeCloseTo(-1 / 3, 12)
    expect(steeringAngle(Math.PI / 2, 20, 10)).toBeCloseTo(Math.asin(0.5), 12)
    expect(steeringAngle(7, 20, 20)).toBeNaN()
    expect(ramp(0, 10)).toBe(0)
    expect(ramp(5, 10)).toBeCloseTo(0.5, 12)
    expect(ramp(20, 10)).toBe(1)
  })
})
