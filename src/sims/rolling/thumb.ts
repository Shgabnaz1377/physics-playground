import type { ThumbFactory } from '@/sims/registry'
import { at, motion, SHAPES } from '@/physics/rolling'

/** A ball and a hoop racing down a slope, the ball pulling ahead. */
export const createThumb: ThumbFactory = () => {
  const theta = 0.42
  const racers = [SHAPES[0]!, SHAPES[3]!].map((s) => ({ s, m: motion(s, theta, 1) }))
  let t = 0
  return {
    step(dt) {
      t += dt
      if (t > 2.6) t = 0
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const pad = 0.1 * w
      const L = Math.min((w - 2 * pad) / Math.cos(theta), (h - 2 * pad) / Math.sin(theta))
      const x0 = pad
      const y0 = h - pad - L * Math.sin(theta)
      const scale = L / 2
      ctx.strokeStyle = colors.muted
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x0 + L * Math.cos(theta), y0 + L * Math.sin(theta))
      ctx.lineTo(x0, y0 + L * Math.sin(theta))
      ctx.closePath()
      ctx.stroke()
      const r = Math.max(5, h * 0.07)
      racers.forEach(({ s, m }, i) => {
        const st = at(m, Math.min(t, 2.2))
        // Two lanes, one above the other, parallel to the slope.
        const d = Math.min(L - r, st.x * scale + r)
        const lift = r + i * 2.4 * r
        const cx = x0 + d * Math.cos(theta) + lift * Math.sin(theta)
        const cy = y0 + d * Math.sin(theta) - lift * Math.cos(theta)
        const phi = (st.arc * scale) / r
        ctx.strokeStyle = i ? colors.series[1] : colors.accent
        ctx.fillStyle = ctx.strokeStyle
        ctx.lineWidth = i ? 3 : 1.5
        ctx.beginPath()
        ctx.arc(cx, cy, r - (i ? 1.5 : 0), 0, 2 * Math.PI)
        if (s.id === 'hoop') ctx.stroke()
        else ctx.fill()
        ctx.strokeStyle = i ? colors.series[1] : colors.bg
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(cx + r * Math.cos(phi), cy + r * Math.sin(phi))
        ctx.stroke()
      })
    },
  }
}
