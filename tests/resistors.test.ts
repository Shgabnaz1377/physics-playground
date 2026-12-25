import { describe, expect, it } from 'vitest'
import { bondCurrent, createGrid, INFINITE_GRID, solve } from '@/physics/resistors'

const node = (n: number, x: number, y: number) => y * n + x

describe('a grid of 1 Ω resistors', () => {
  it('two resistors in series and two in parallel', () => {
    // A 2 × 2 grid is a square of four resistors: across one side it is 1 Ω in parallel with 3 Ω.
    const g = createGrid(2, 0, 1)
    expect(solve(g, 0, 1).R).toBeCloseTo(0.75, 9)
    // Corner to opposite corner: two paths of 2 Ω in parallel.
    expect(solve(g, 0, 3).R).toBeCloseTo(1, 9)
  })

  it('a large grid approaches the infinite-grid answers ½, 2/π and 2 − 4/π', () => {
    const n = 81
    const g = createGrid(n, 0, 1)
    const c = 40
    const near = solve(g, node(n, c, c), node(n, c + 1, c)).R
    const diag = solve(g, node(n, c, c), node(n, c + 1, c + 1)).R
    const two = solve(g, node(n, c, c), node(n, c + 2, c)).R
    expect(near / INFINITE_GRID.neighbour).toBeCloseTo(1, 2)
    expect(diag / INFINITE_GRID.diagonal).toBeCloseTo(1, 2)
    expect(two / INFINITE_GRID.twoAlong).toBeCloseTo(1, 2)
    // A finite grid has fewer paths, so a little more resistance.
    expect(near).toBeGreaterThan(0.5)
  })

  it('obeys Kirchhoff: one amp in at A, one out at B, nothing piling up anywhere else', () => {
    const n = 15
    const g = createGrid(n, 0.2, 7)
    const A = node(n, 3, 4)
    const B = node(n, 11, 9)
    const { V, R } = solve(g, A, B)
    if (R === Infinity) return
    for (let i = 0; i < n * n; i++) {
      if (Number.isNaN(V[i]!) || i === B) continue
      const x = i % n
      const y = (i - x) / n
      let out = 0
      if (x > 0 && g.h[y * (n - 1) + x - 1]) out += bondCurrent(V, i, i - 1)
      if (x < n - 1 && g.h[y * (n - 1) + x]) out += bondCurrent(V, i, i + 1)
      if (y > 0 && g.v[(y - 1) * n + x]) out += bondCurrent(V, i, i - n)
      if (y < n - 1 && g.v[y * n + x]) out += bondCurrent(V, i, i + n)
      expect(out).toBeCloseTo(i === A ? 1 : 0, 7)
    }
    // The power dissipated equals I² R.
    let P = 0
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n - 1; x++) if (g.h[y * (n - 1) + x]) P += bondCurrent(V, node(n, x, y), node(n, x + 1, y)) ** 2
    for (let y = 0; y < n - 1; y++)
      for (let x = 0; x < n; x++) if (g.v[y * n + x]) P += bondCurrent(V, node(n, x, y), node(n, x, y + 1)) ** 2
    expect(P).toBeCloseTo(R, 7)
  })

  it('cutting resistors only raises the resistance, and a cut-off point has none to offer', () => {
    const n = 21
    const A = node(n, 5, 10)
    const B = node(n, 15, 10)
    let last = 0
    for (const cut of [0, 0.1, 0.2, 0.3]) {
      // The same random numbers each time, so each grid only loses bonds compared with the last.
      const R = solve(createGrid(n, cut, 3), A, B).R
      expect(R).toBeGreaterThanOrEqual(last)
      last = R
    }
    const g = createGrid(n, 0, 1)
    // Isolate A by cutting its four bonds.
    const x = 5
    const y = 10
    g.h[y * (n - 1) + x - 1] = 0
    g.h[y * (n - 1) + x] = 0
    g.v[(y - 1) * n + x] = 0
    g.v[y * n + x] = 0
    expect(solve(g, A, B).R).toBe(Infinity)
  })
})
