import type { ThumbFactory } from '@/sims/registry'
import { shake } from '@/physics/chladni'
import { mulberry32 } from '@/lib/random'

/** Sand gathering on the nodal lines of a square plate. */
export const createThumb: ThumbFactory = () => {
  const rnd = mulberry32(5)
  const N = 1500
  let xs = new Float32Array(N).map(() => rnd())
  let ys = new Float32Array(N).map(() => rnd())
  let t = 0
  return {
    step(dt) {
      t += dt
      if (t > 9) {
        t = 0
        xs = new Float32Array(N).map(() => rnd())
        ys = new Float32Array(N).map(() => rnd())
      }
      shake(xs, ys, 4, 1, 1, 0.04, rnd)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h) * 0.86
      const x0 = (w - s) / 2
      const y0 = (h - s) / 2
      ctx.fillStyle = colors.dark ? '#2a2f3a' : '#3b3f4a'
      ctx.fillRect(x0, y0, s, s)
      ctx.fillStyle = '#f1e3c0'
      for (let i = 0; i < N; i++) ctx.fillRect(x0 + xs[i]! * s, y0 + ys[i]! * s, 1.5, 1.5)
    },
  }
}
