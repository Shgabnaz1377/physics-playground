import { describe, expect, it } from 'vitest'
import {
  CRITICAL_B,
  advance,
  circular,
  deflection,
  geoStep,
  launch,
  launchNewton,
  photon,
  precessionPerOrbit,
  veff,
  type Geo,
} from '@/physics/schwarzschild'

describe('circular orbits', () => {
  it('stay circular, with E and L from the closed forms', () => {
    for (const r of [4, 7, 20]) {
      const { E, L } = circular(r)
      let g: Geo = { r, vr: 0, phi: 0, t: 0, tau: 0, E, L, light: false }
      expect(veff(r, L)).toBeCloseTo(E * E, 12)
      g = advance(g, 50)
      // Stable or not, a perfect circular orbit stays put for a while.
      expect(Math.abs(g.r - r)).toBeLessThan(1e-6 * r)
    }
  })

  it('are stable outside r = 6 and unstable inside it', () => {
    const kick = (r: number) => {
      const { E, L } = circular(r)
      let g: Geo = { r: r * 1.001, vr: 0, phi: 0, t: 0, tau: 0, E, L, light: false }
      let lo = Infinity
      let hi = 0
      for (let k = 0; k < 400 && g.r > 2.01 && g.r < 100; k++) {
        g = advance(g, 2)
        lo = Math.min(lo, g.r)
        hi = Math.max(hi, g.r)
      }
      return { lo, hi, r: g.r }
    }
    const outside = kick(7)
    expect(outside.hi - outside.lo).toBeLessThan(0.05)
    const inside = kick(5)
    expect(inside.r < 2.01 || inside.r > 100 || inside.hi - inside.lo > 1).toBe(true)
  })
})

describe('conserved quantities', () => {
  it('(dr/dτ)² + V(r) = E² along an eccentric orbit', () => {
    let g = launch(30, 0.13, 1.3)
    const E2 = g.E * g.E
    for (let k = 0; k < 200; k++) {
      g = advance(g, 5)
      expect(Math.abs(g.vr * g.vr + veff(g.r, g.L) - E2)).toBeLessThan(1e-8)
    }
  })
})

describe('perihelion precession', () => {
  it('matches 6π/(a(1 − e²)) per orbit in a weak field', () => {
    for (const [r0, v] of [
      [200, 0.06],
      [500, 0.04],
    ] as const) {
      // Start at aphelion moving tangentially; find successive perihelia.
      let g = launch(r0, v, Math.PI / 2)
      let prev = g
      const peri: number[] = []
      let rmin = Infinity
      let rmax = 0
      while (peri.length < 3) {
        const next = advance(g, 0.5 * Math.sqrt(r0))
        if (g.vr < 0 && next.vr >= 0) {
          // Interpolate the turning point in φ.
          const f = -g.vr / (next.vr - g.vr)
          peri.push(g.phi + f * (next.phi - g.phi))
        }
        rmin = Math.min(rmin, next.r)
        rmax = Math.max(rmax, next.r)
        prev = g
        g = next
      }
      void prev
      const a = (rmin + rmax) / 2
      const e = (rmax - rmin) / (rmax + rmin)
      const shift = peri[2]! - peri[1]! - 2 * Math.PI
      expect(shift / precessionPerOrbit(a, e)).toBeCloseTo(1, 1)
    }
  })

  it('is absent for Newton: the ellipse closes', () => {
    let g = launchNewton(200, 0.06, Math.PI / 2)
    const peri: number[] = []
    while (peri.length < 2) {
      const next = advance(g, 0.5 * Math.sqrt(200), true)
      if (g.vr < 0 && next.vr >= 0) peri.push(g.phi + (-g.vr / (next.vr - g.vr)) * (next.phi - g.phi))
      g = next
    }
    expect(Math.abs(peri[1]! - peri[0]! - 2 * Math.PI)).toBeLessThan(1e-3)
  })
})

describe('light', () => {
  const R0 = 10000
  function shoot(b: number) {
    let g = photon(R0, b)
    while (g.r > 2.001 && g.r <= R0 + 0.5 && g.tau < 10 * R0) g = advance(g, 20)
    return g
  }

  it('bends by 4/b (plus 15π/4b²) far from the hole', () => {
    for (const b of [50, 100]) {
      const g = shoot(b)
      // A straight line sweeps π − asin(b/r0) − asin(b/r1) between radii r0 and r1; the excess is the bending.
      const swept = Math.PI - Math.asin(b / R0) - g.phi
      const straight = Math.PI - Math.asin(b / R0) - Math.asin(b / g.r)
      expect((swept - straight) / deflection(b)).toBeCloseTo(1, 1)
    }
  })

  it('is captured inside b = 3√3 and escapes outside it', () => {
    expect(shoot(CRITICAL_B * 0.995).r).toBeLessThan(2.01)
    expect(shoot(CRITICAL_B * 1.005).r).toBeGreaterThan(1000)
  })
})

describe('falling in', () => {
  it('reaches the horizon in finite proper time while the distant clock runs on and on', () => {
    let g = launch(10, 0, 0)
    // Released from rest at r = 10: proper time to r = 2 is π·(10/2)^{3/2}·... compare with the cycloid.
    while (g.r > 2.05) g = geoStep(g, Math.min(0.01, (g.r - 2) * 0.05))
    const near = g
    while (g.r > 2.0005) g = geoStep(g, Math.min(0.01, (g.r - 2) * 0.05))
    const R = 10
    const eta = Math.acos(2 * 2 / R - 1)
    const tauExact = Math.sqrt((R * R * R) / 8) * (eta + Math.sin(eta))
    expect(g.tau / tauExact).toBeCloseTo(1, 3)
    // The last 0.05 of the way takes almost no proper time but ever more coordinate time.
    expect((g.t - near.t) / (g.tau - near.tau)).toBeGreaterThan(50)
  })
})
