import type { ThumbFactory } from '@/sims/registry'
import { createEngine, runEngine } from '@/physics/engine'
import { mulberry32 } from '@/lib/random'

/** Particles in a cylinder, the piston riding up and down through a Carnot cycle. */
export const createThumb: ThumbFactory = () => {
  const e = createEngine(160, 0.3, 2, 2, 1, 0.08, mulberry32(3))
  const hMax = e.corners[2]
  return {
    step(dt) {
      const n = Math.ceil((dt * 6) / 0.01)
      for (let i = 0; i < n; i++) runEngine(e, (dt * 6) / n)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const H = h * 0.82
      const s = H / hMax
      const W = s
      const x0 = (w - W) / 2
      const y0 = h * 0.92
      const g = e.gas
      ctx.fillStyle = e.stage === 0 ? '#e0533b' : e.stage === 2 ? '#3b82e0' : colors.muted
      ctx.fillRect(x0 - 4, y0, W + 8, 5)
      ctx.strokeStyle = colors.muted
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x0, y0 - H)
      ctx.moveTo(x0 + W, y0)
      ctx.lineTo(x0 + W, y0 - H)
      ctx.stroke()
      ctx.fillStyle = colors.accent
      for (let i = 0; i < g.n; i++) ctx.fillRect(x0 + g.x[i]! * s - 1, y0 - g.y[i]! * s - 1, 2.5, 2.5)
      ctx.fillStyle = colors.fg
      ctx.fillRect(x0 + 1, y0 - g.h * s - 5, W - 2, 5)
      ctx.fillRect(x0 + W / 2 - 2, y0 - H - 6, 4, H + 6 - g.h * s)
    },
  }
}
