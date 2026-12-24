/**
 * Diffusion-limited aggregation on a square lattice: walkers wander in from
 * far away and stick where they first touch the cluster.
 */

export interface Cluster {
  size: number
  /** Arrival order + 1 at each site, 0 where empty. */
  grid: Int32Array
  count: number
  /** Largest distance of a stuck particle from the seed. */
  rMax: number
  /** Sites in arrival order. */
  xs: Int32Array
  ys: Int32Array
  sumR2: number
}

export function createCluster(size: number, capacity = size * size): Cluster {
  const c: Cluster = {
    size,
    grid: new Int32Array(size * size),
    count: 0,
    rMax: 0,
    xs: new Int32Array(capacity),
    ys: new Int32Array(capacity),
    sumR2: 0,
  }
  const m = size >> 1
  stick(c, m, m)
  return c
}

function stick(c: Cluster, x: number, y: number): void {
  c.grid[y * c.size + x] = c.count + 1
  c.xs[c.count] = x
  c.ys[c.count] = y
  c.count++
  const m = c.size >> 1
  const r2 = (x - m) ** 2 + (y - m) ** 2
  c.sumR2 += r2
  c.rMax = Math.max(c.rMax, Math.sqrt(r2))
}

function touches(c: Cluster, x: number, y: number): boolean {
  const s = c.size
  const g = c.grid
  return g[y * s + x + 1]! > 0 || g[y * s + x - 1]! > 0 || g[(y + 1) * s + x]! > 0 || g[(y - 1) * s + x]! > 0
}

/**
 * Release one walker and run it until it sticks. Returns false when the
 * cluster has reached the edge of the grid. stickiness < 1 lets walkers bounce
 * off sometimes, which fills the branches in.
 */
export function addParticle(c: Cluster, rnd: () => number, stickiness = 1): boolean {
  const m = c.size >> 1
  const launch = c.rMax + 5
  const kill = Math.min(m - 2, launch * 2 + 20)
  if (launch + 3 >= m - 2) return false
  for (;;) {
    const a = 2 * Math.PI * rnd()
    let x = Math.round(m + launch * Math.cos(a))
    let y = Math.round(m + launch * Math.sin(a))
    for (;;) {
      const dx = x - m
      const dy = y - m
      const r = Math.sqrt(dx * dx + dy * dy)
      if (r > kill) break
      if (r > c.rMax + 4) {
        // Far from the cluster: jump in one go to a random point of the circle it must cross.
        const jump = r - c.rMax - 2
        const b = 2 * Math.PI * rnd()
        x = Math.round(x + jump * Math.cos(b))
        y = Math.round(y + jump * Math.sin(b))
        continue
      }
      const k = (rnd() * 4) | 0
      if (k === 0) x++
      else if (k === 1) x--
      else if (k === 2) y++
      else y--
      if (c.grid[y * c.size + x]! > 0) {
        // Stepped onto the cluster: step back.
        if (k === 0) x--
        else if (k === 1) x++
        else if (k === 2) y--
        else y++
        continue
      }
      if (touches(c, x, y) && rnd() < stickiness) {
        stick(c, x, y)
        return true
      }
    }
  }
}

/** Radius of gyration about the seed. */
export function gyration(c: Cluster): number {
  return Math.sqrt(c.sumR2 / c.count)
}

/**
 * Fractal dimension from the mass–radius relation N(r) ∝ r^D: count the
 * particles within circles of growing radius and fit the slope.
 */
export function massRadiusDimension(c: Cluster, rLo = 4, rHi = c.rMax * 0.5): number {
  const m = c.size >> 1
  const rs: number[] = []
  for (let r = rLo; r <= rHi; r *= 1.25) rs.push(r)
  const n = new Array<number>(rs.length).fill(0)
  for (let i = 0; i < c.count; i++) {
    const d = Math.hypot(c.xs[i]! - m, c.ys[i]! - m)
    for (let k = 0; k < rs.length; k++) if (d <= rs[k]!) n[k]!++
  }
  const X = rs.map(Math.log)
  const Y = n.map((v) => Math.log(Math.max(1, v)))
  const mx = X.reduce((a, b) => a + b, 0) / X.length
  const my = Y.reduce((a, b) => a + b, 0) / Y.length
  let sxy = 0
  let sxx = 0
  for (let i = 0; i < X.length; i++) {
    sxy += (X[i]! - mx) * (Y[i]! - my)
    sxx += (X[i]! - mx) ** 2
  }
  return sxy / sxx
}
