import { describe, expect, it } from 'vitest'
import { CX, CY, OPP, W, addDisc, createLattice, feq, initialise, step, strouhalWilliamson, tauFor, totalMass, viscosity, wallForce } from '@/physics/lbm'

describe('lattice Boltzmann D2Q9', () => {
  it('has an equilibrium with the right density, momentum and momentum flux', () => {
    expect(W.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 15)
    for (let k = 0; k < 9; k++) {
      expect(CX[OPP[k]!]! + CX[k]!).toBe(0)
      expect(CY[OPP[k]!]! + CY[k]!).toBe(0)
    }
    const [rho, ux, uy] = [1.1, 0.05, -0.03]
    let m0 = 0
    let mx = 0
    let my = 0
    let pxx = 0
    let pxy = 0
    for (let k = 0; k < 9; k++) {
      const v = feq(k, rho, ux, uy)
      m0 += v
      mx += CX[k]! * v
      my += CY[k]! * v
      pxx += CX[k]! * CX[k]! * v
      pxy += CX[k]! * CY[k]! * v
    }
    expect(m0).toBeCloseTo(rho, 14)
    expect(mx).toBeCloseTo(rho * ux, 14)
    expect(my).toBeCloseTo(rho * uy, 14)
    // Π = ρ c_s² I + ρ u u with c_s² = 1/3.
    expect(pxx).toBeCloseTo(rho / 3 + rho * ux * ux, 14)
    expect(pxy).toBeCloseTo(rho * ux * uy, 14)
  })

  it('conserves mass with walls, obstacles and a body force', () => {
    const lat = createLattice(40, 24, 0.7, { periodicY: false, fx: 1e-5 })
    addDisc(lat, 12, 11, 4)
    initialise(lat, (x, y) => [1 + 0.01 * Math.sin(x / 3) * Math.cos(y / 4), 0.02, 0])
    const m0 = totalMass(lat)
    for (let t = 0; t < 400; t++) step(lat)
    expect(Math.abs(totalMass(lat) - m0) / m0).toBeLessThan(1e-12)
  })

  it('damps a shear wave at the rate ν k² with ν = (τ − ½)/3', () => {
    const ny = 64
    for (const tau of [0.6, 0.8, 1.2]) {
      const lat = createLattice(4, ny, tau)
      const k = (2 * Math.PI) / ny
      initialise(lat, (_x, y) => [1, 0.01 * Math.sin(k * y), 0])
      const amp = () => {
        let s = 0
        for (let y = 0; y < ny; y++) s += lat.ux[y * 4]! * Math.sin(k * y)
        return (2 * s) / ny
      }
      for (let t = 0; t < 50; t++) step(lat)
      const a0 = amp()
      for (let t = 0; t < 500; t++) step(lat)
      const nu = -Math.log(amp() / a0) / (500 * k * k)
      expect(Math.abs(nu - viscosity(tau)) / viscosity(tau)).toBeLessThan(0.005)
    }
  })

  it('gives the parabolic Poiseuille profile between bounce-back walls', () => {
    const H = 24
    // At this τ, halfway bounce-back puts the BGK wall exactly half a cell out.
    const tau = 0.5 + Math.sqrt(3 / 16)
    const nu = viscosity(tau)
    const F = 1e-6
    const lat = createLattice(2, H, tau, { periodicY: false, fx: F })
    for (let t = 0; t < 8000; t++) step(lat)
    for (let y = 0; y < H; y++) {
      const exact = (F / (2 * nu)) * (y + 0.5) * (H - y - 0.5)
      expect(lat.ux[y * 2]!).toBeCloseTo(exact, 8)
    }
    expect(lat.ux[(H / 2) * 2]! / ((F * H * H) / (8 * nu))).toBeCloseTo(1, 2)
  })

  it('lets fluid slide freely along mirror walls', () => {
    const F = 1e-6
    const lat = createLattice(3, 16, 0.8, { periodicY: false, slipY: true, fx: F })
    for (let t = 0; t < 1000; t++) step(lat)
    // No shear at the walls, so the body force accelerates a uniform plug. The reported velocity
    // includes half a step of forcing, so after t steps u = F (t − ½) / ρ.
    for (let y = 0; y < 16; y++) expect(lat.ux[y * 3]! / (F * 999.5)).toBeCloseTo(1, 9)
  })

  it('feels the wall force of a channel flow, F_wall = body force × fluid volume', () => {
    const lat = createLattice(8, 20, 0.9, { periodicY: false, fx: 2e-6 })
    // Solid rows at the edges so the walls are cells that momentum exchange can see.
    for (let x = 0; x < 8; x++) {
      lat.solid[x] = 1
      lat.solid[19 * 8 + x] = 1
    }
    for (let t = 0; t < 6000; t++) step(lat)
    const [Fx] = wallForce(lat)
    expect(Fx / (2e-6 * 8 * 18)).toBeCloseTo(1, 3)
  })

  it('sheds a vortex street above Re ≈ 47 at the experimental Strouhal number, and not below', () => {
    const run = (re: number) => {
      const [nx, ny, d, u0] = [150, 50, 10, 0.1]
      const lat = createLattice(nx, ny, tauFor((u0 * d) / re), { periodicX: false, periodicY: false, slipY: true, inlet: u0 })
      addDisc(lat, 35, 25, d / 2)
      const probe = 25 * nx + 35 + 3 * d
      const ups: number[] = []
      let prev = 0
      let amp = 0
      for (let t = 0; t < 10_000; t++) {
        lat.fy = t < 400 ? 2e-5 : 0
        step(lat)
        const v = lat.uy[probe]! / u0
        if (t > 6000) {
          amp = Math.max(amp, Math.abs(v))
          if (prev <= 0 && v > 0) ups.push(t)
        }
        prev = v
      }
      const st = ups.length > 2 ? (d * (ups.length - 1)) / ((ups[ups.length - 1]! - ups[0]!) * u0) : 0
      return { amp, st }
    }
    const shed = run(100)
    expect(shed.amp).toBeGreaterThan(0.2)
    // Experiment (unconfined) gives 0.164; blocking a fifth of the channel raises it by 10–25 %.
    expect(shed.st).toBeGreaterThan(strouhalWilliamson(100) * 1.05)
    expect(shed.st).toBeLessThan(strouhalWilliamson(100) * 1.3)
    expect(run(30).amp).toBeLessThan(0.01)
  }, 30_000)

  it('relates τ, ν and the Strouhal fit', () => {
    expect(tauFor(viscosity(0.73))).toBeCloseTo(0.73, 14)
    expect(strouhalWilliamson(100)).toBeCloseTo(0.164, 3)
  })
})
