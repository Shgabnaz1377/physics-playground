import type { ThumbFactory } from '@/sims/registry'
import { rk4, type KState } from '@/physics/kapitza'

/** An inverted pendulum held up by a vibrating pivot. */
export const createThumb: ThumbFactory = () => {
  const P = { g: 9.81, l: 0.2, a: 0.02, w: 2 * Math.PI * 40, gamma: 0.3 }
  const s: KState = { theta: Math.PI - 0.35, omega: 0, t: 0 }
  return {
    step(dt) {
      const n = Math.ceil(dt / 0.0008)
      for (let i = 0; i < n; i++) rk4(s, dt / n, P)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const sc = (h * 0.62) / P.l
      const px = w / 2
      const py = h * 0.78 + P.a * Math.cos(P.w * s.t) * sc
      ctx.fillStyle = colors.muted
      ctx.fillRect(px - 22, h * 0.78 - P.a * sc, 44, 2 * P.a * sc + 4)
      const bx = px + Math.sin(s.theta) * P.l * sc
      const by = py + Math.cos(s.theta) * P.l * sc
      ctx.strokeStyle = colors.fg
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(bx, by)
      ctx.stroke()
      ctx.fillStyle = colors.accent
      ctx.beginPath()
      ctx.arc(bx, by, 8, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
