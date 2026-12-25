import type { ThumbFactory } from '@/sims/registry'
import { advance, createTop, makeIntegrator } from '@/physics/top'

/** The tip of a top tracing cusps as it precesses, seen from above. */
export const createThumb: ThumbFactory = () => {
  const par = { I1: 0.01, I3: 0.005, mgl: 0.2 }
  const s = createTop(par, 0.6, 30, 0)
  const rk = makeIntegrator(par, s)
  const trail: [number, number][] = []
  return {
    step(dt) {
      advance(s, rk, dt * 0.6, 2e-3)
      const th = s.y[0]!
      const ph = s.y[2]!
      trail.push([Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)])
      if (trail.length > 400) trail.shift()
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const R = Math.min(w, h) * 0.62
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      trail.forEach(([x, y], i) => (i ? ctx.lineTo(w / 2 + R * x, h / 2 - R * y) : ctx.moveTo(w / 2 + R * x, h / 2 - R * y)))
      ctx.stroke()
      ctx.fillStyle = colors.fg
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, 3, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
