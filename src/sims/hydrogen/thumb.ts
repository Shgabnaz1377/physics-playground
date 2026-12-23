import type { ThumbFactory } from '@/sims/registry'
import { samplePoints } from '@/physics/hydrogen'
import { mulberry32 } from '@/lib/random'

/** A slowly turning 3d xz orbital as a point cloud. */
export const createThumb: ThumbFactory = () => {
  const pts = samplePoints(3, 2, 1, 1800, mulberry32(3))
  let a = 0
  return {
    step(dt) {
      a += dt * 0.5
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h) / 26
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      for (let k = 0; k < pts.length; k += 4) {
        const x = pts[k]! * ca - pts[k + 1]! * sa
        const z = pts[k + 2]!
        ctx.fillStyle = pts[k + 3]! > 0 ? colors.series[1] : colors.series[0]
        ctx.fillRect(w / 2 + x * s, h / 2 - z * s, 1.6, 1.6)
      }
    },
  }
}
