import type { ThumbFactory } from '@/sims/registry'
import { mulberry32 } from '@/lib/random'
import { Walkers } from '@/physics/walk'

export const createThumb: ThumbFactory = () => {
  const w = new Walkers(600)
  const rnd = mulberry32(11)
  let acc = 0
  return {
    step(dt) {
      acc += dt * 25
      while (acc >= 1) {
        acc--
        if (w.t >= 250) w.reset()
        w.step(rnd, { kind: 'gaussian', drift: 0, alpha: 1.5, wall: Infinity })
      }
    },
    draw(ctx, width, height, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, width, height)
      const s = Math.min(width, height) / 2 / 50
      ctx.strokeStyle = colors.muted
      ctx.beginPath()
      ctx.arc(width / 2, height / 2, Math.sqrt(2 * w.t) * s, 0, 2 * Math.PI)
      ctx.stroke()
      ctx.fillStyle = colors.accent
      for (let i = 0; i < w.n; i++) ctx.fillRect(width / 2 + w.x[i]! * s - 1, height / 2 + w.y[i]! * s - 1, 2, 2)
    },
  }
}
