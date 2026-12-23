import { describe, expect, it } from 'vitest'
import { Expansion, REVIVAL_TIME, eigenfunctions, gaussianPacket, grid, moments, project, type Well } from '@/physics/eigen'

const dot = (xs: Float64Array, a: Float64Array, b: Float64Array) => {
  const dx = xs[1]! - xs[0]!
  let s = 0
  for (let j = 0; j < xs.length; j++) s += a[j]! * b[j]!
  return s * dx
}

function evolve(e: Expansion, xs: Float64Array, phi: Float64Array[], t: number) {
  const re = new Float64Array(xs.length)
  const im = new Float64Array(xs.length)
  e.at(t).synthesize(phi, re, im)
  return { re, im, ...moments(xs, re, im) }
}

describe('energy eigenstates', () => {
  for (const well of ['harmonic', 'box'] as Well[]) {
    it(`${well}: eigenfunctions are orthonormal`, () => {
      const xs = grid(well, 4001)
      const phi = eigenfunctions(well, xs, 20)
      for (let a = 0; a < 20; a++)
        for (let b = 0; b < 20; b++) expect(dot(xs, phi[a]!, phi[b]!)).toBeCloseTo(a === b ? 1 : 0, 6)
    })
  }

  it('harmonic: a displaced ground state (coherent state) swings like a classical mass, without spreading', () => {
    const xs = grid('harmonic', 2001)
    const phi = eigenfunctions('harmonic', xs, 40)
    const [re, im] = gaussianPacket(xs, 2.5, 0, Math.SQRT1_2)
    const e = project('harmonic', xs, phi, re, im)
    expect(e.norm()).toBeCloseTo(1, 8)
    expect(e.meanEnergy()).toBeCloseTo(2.5 ** 2 / 2 + 0.5, 6)
    for (const t of [0, 0.7, 1.9, Math.PI, 5]) {
      const s = evolve(e, xs, phi, t)
      expect(s.mean).toBeCloseTo(2.5 * Math.cos(t), 6)
      expect(s.spread).toBeCloseTo(Math.SQRT1_2, 6)
    }
  })

  it('harmonic: a squeezed packet breathes at twice the oscillator frequency', () => {
    const xs = grid('harmonic', 2001)
    const phi = eigenfunctions('harmonic', xs, 40)
    const [re, im] = gaussianPacket(xs, 0, 0, 0.4)
    const e = project('harmonic', xs, phi, re, im)
    // Δx² = σ² cos²t + sin²t/(4σ²) for ħ = m = ω = 1.
    for (const t of [0.3, 0.8, Math.PI / 2, 2.2]) {
      const s = evolve(e, xs, phi, t)
      const pred = Math.sqrt(0.16 * Math.cos(t) ** 2 + Math.sin(t) ** 2 / (4 * 0.16))
      expect(s.spread).toBeCloseTo(pred, 5)
    }
  })

  it('an equal superposition of levels m and n sloshes at frequency E_n − E_m', () => {
    const xs = grid('harmonic', 2001)
    const phi = eigenfunctions('harmonic', xs, 4)
    const e = new Expansion('harmonic', 4)
    e.re[0] = e.re[1] = Math.SQRT1_2
    // ⟨x⟩ = ⟨0|x|1⟩ cos(t) = cos(t)/√2.
    for (const t of [0, 1, 2.5]) expect(evolve(e, xs, phi, t).mean).toBeCloseTo(Math.cos(t) / Math.SQRT2, 8)
  })

  it('box: a wave packet revives exactly at T = 4π and is mirrored at T/2', () => {
    const xs = grid('box', 2001)
    const phi = eigenfunctions('box', xs, 120)
    const [re, im] = gaussianPacket(xs, 1.0, 6, 0.15)
    const e = project('box', xs, phi, re, im)
    expect(e.norm()).toBeCloseTo(1, 6)
    const [r, i] = e.overlap(e.at(REVIVAL_TIME))
    expect(r * r + i * i).toBeCloseTo(e.norm() ** 2, 9)
    const [r2, i2] = e.overlap(e.at(REVIVAL_TIME / 3))
    expect(r2 * r2 + i2 * i2).toBeLessThan(0.5)
    const half = evolve(e, xs, phi, REVIVAL_TIME / 2)
    const start = evolve(e, xs, phi, 0)
    for (let j = 0; j < xs.length; j += 50) {
      const a = half.re[j]! ** 2 + half.im[j]! ** 2
      const b = start.re[xs.length - 1 - j]! ** 2 + start.im[xs.length - 1 - j]! ** 2
      expect(a).toBeCloseTo(b, 5)
    }
  })

  it('energy expectation is constant in time and the expansion rebuilds the packet', () => {
    const xs = grid('box', 2001)
    const phi = eigenfunctions('box', xs, 120)
    const [re, im] = gaussianPacket(xs, 1.5, 4, 0.2)
    const e = project('box', xs, phi, re, im)
    const s = evolve(e, xs, phi, 0)
    let err = 0
    for (let j = 0; j < xs.length; j++) err = Math.max(err, Math.abs(s.re[j]! - re[j]!), Math.abs(s.im[j]! - im[j]!))
    expect(err).toBeLessThan(1e-4)
    expect(e.at(3.3).meanEnergy()).toBeCloseTo(e.meanEnergy(), 10)
  })
})
