import type { ThumbFactory } from '@/sims/registry'
import { BALLS, dragK, fly } from '@/physics/projectile'

/** A baseball's lopsided arc beside the vacuum parabola, with the ball in flight. */
export const createThumb: ThumbFactory = () => {
  const drag = fly(40, 40, dragK(BALLS.baseball), { dt: 0.02 })
  const vac = fly(40, 40, 0, { dt: 0.02 })
  let t = 0
  return {
    step(dt) {
      t = (t + dt * 1.5) % (vac.time + 1)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min((w * 0.9) / vac.range, (h * 0.8) / vac.maxHeight)
      const X = (x: number) => w * 0.05 + x * s
      const Y = (y: number) => h * 0.9 - y * s
      ctx.strokeStyle = colors.grid
      ctx.beginPath()
      ctx.moveTo(0, Y(0))
      ctx.lineTo(w, Y(0))
      ctx.stroke()
      for (const [f, c, dash] of [
        [vac, colors.muted, [4, 4]],
        [drag, colors.accent, []],
      ] as const) {
        ctx.strokeStyle = c
        ctx.lineWidth = 2
        ctx.setLineDash([...dash])
        ctx.beginPath()
        for (let i = 0; i < f.path.length; i += 2) {
          if (i === 0) ctx.moveTo(X(f.path[0]!), Y(f.path[1]!))
          else ctx.lineTo(X(f.path[i]!), Y(f.path[i + 1]!))
        }
        ctx.stroke()
        ctx.setLineDash([])
        const i = Math.min(f.path.length / 2 - 1, Math.floor(t / f.dt)) * 2
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.arc(X(f.path[i]!), Y(f.path[i + 1]!), 4, 0, 2 * Math.PI)
        ctx.fill()
      }
    },
  }
}
