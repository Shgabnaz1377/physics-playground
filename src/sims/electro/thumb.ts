import type { ThumbFactory } from '@/sims/registry'
import { fieldLines, type Charge } from '@/physics/electro'

export const createThumb: ThumbFactory = () => {
  const charges: Charge[] = [
    { x: -1.4, y: 0, q: 1 },
    { x: 1.4, y: 0, q: -1 },
  ]
  const lines = fieldLines(charges, { perCharge: 14, step: 0.04, maxLength: 25, radius: 0.1, bounds: { x0: -5, y0: -4, x1: 5, y1: 4 } })
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, cw, ch, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, cw, ch)
      const s = Math.min(cw / 7, ch / 4.6)
      const X = (x: number) => cw / 2 + x * s
      const Y = (y: number) => ch / 2 + y * s
      ctx.strokeStyle = colors.muted
      ctx.lineWidth = 1
      for (const l of lines) {
        ctx.beginPath()
        for (let k = 0; k < l.points.length; k += 2) ctx[k ? 'lineTo' : 'moveTo'](X(l.points[k]!), Y(l.points[k + 1]!))
        ctx.stroke()
      }
      // Dots flowing along the lines from + to −.
      ctx.fillStyle = colors.accent
      for (const l of lines) {
        const n = l.points.length / 2
        const k = Math.floor(((t * 40) % n)) * 2
        ctx.fillRect(X(l.points[k]!) - 1.5, Y(l.points[k + 1]!) - 1.5, 3, 3)
      }
      for (const c of charges) {
        ctx.fillStyle = c.q > 0 ? colors.series[1] : colors.series[0]
        ctx.beginPath()
        ctx.arc(X(c.x), Y(c.y), 7, 0, 2 * Math.PI)
        ctx.fill()
      }
    },
  }
}
