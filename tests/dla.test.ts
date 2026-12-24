import { describe, expect, it } from 'vitest'
import { addParticle, createCluster, massRadiusDimension } from '@/physics/dla'
import { mulberry32 } from '@/lib/random'

describe('diffusion-limited aggregation', () => {
  const rnd = mulberry32(4)
  const c = createCluster(401)
  for (let i = 0; i < 4000; i++) addParticle(c, rnd)

  it('grows a connected cluster', () => {
    expect(c.count).toBe(4001)
    for (let i = 1; i < c.count; i++) {
      const x = c.xs[i]!
      const y = c.ys[i]!
      // Every particle touched one that arrived before it.
      const earlier = [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ].some(([a, b]) => {
        const v = c.grid[b! * c.size + a!]!
        return v > 0 && v <= i
      })
      expect(earlier).toBe(true)
    }
  })

  it('is a fractal with dimension near 1.71', () => {
    const D = massRadiusDimension(c)
    expect(D).toBeGreaterThan(1.55)
    expect(D).toBeLessThan(1.85)
  })

  it('fills in when walkers can bounce off', () => {
    const r = mulberry32(5)
    const loose = createCluster(401)
    const sticky = createCluster(401)
    for (let i = 0; i < 2000; i++) {
      addParticle(loose, r, 0.05)
      addParticle(sticky, r, 1)
    }
    // The same number of particles packs into a smaller radius.
    expect(loose.rMax).toBeLessThan(sticky.rMax * 0.85)
  })
})
