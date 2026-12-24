import type { ThumbFactory } from '@/sims/registry'
import { addParticle, createCluster, type Cluster } from '@/physics/dla'
import { mulberry32 } from '@/lib/random'

/** A small DLA cluster growing from its seed, restarting when full. */
export const createThumb: ThumbFactory = () => {
  const rnd = mulberry32(8)
  let c: Cluster = createCluster(121)
  return {
    step() {
      for (let i = 0; i < 6; i++) {
        if (!addParticle(c, rnd)) {
          c = createCluster(121)
          break
        }
      }
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h) / c.size
      const ox = (w - c.size * s) / 2
      const oy = (h - c.size * s) / 2
      ctx.fillStyle = colors.accent
      for (let i = 0; i < c.count; i++) ctx.fillRect(ox + c.xs[i]! * s, oy + c.ys[i]! * s, Math.max(1, s), Math.max(1, s))
    },
  }
}
