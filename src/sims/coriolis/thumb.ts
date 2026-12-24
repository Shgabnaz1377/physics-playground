import type { ThumbFactory } from '@/sims/registry'
import { rotate } from '@/physics/rotating'

/** A ball thrown across a turning carousel, seen from the carousel: the path curves. */
export const createThumb: ThumbFactory = () => {
  const R = 1
  const omega = 1.1
  const v = 1.6
  let t = 0
  const trail: [number, number][] = []
  return {
    step(dt) {
      t += dt
      const flight = (2 * R) / v
      if (t > flight + 0.8) {
        t = 0
        trail.length = 0
      }
      if (t <= flight) {
        // Thrown from (−R, 0) across, in the inertial frame; then seen from the carousel.
        const [vx, vy] = [v, -omega * R]
        trail.push(rotate(-R + vx * t, vy * t, -omega * t))
      }
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h) * 0.42
      const cx = w / 2
      const cy = h / 2
      ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'
      ctx.strokeStyle = colors.muted
      ctx.beginPath()
      ctx.arc(cx, cy, s, 0, 2 * Math.PI)
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      trail.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * s, cy - y * s) : ctx.moveTo(cx + x * s, cy - y * s)))
      ctx.stroke()
      const last = trail.at(-1)
      if (last) {
        ctx.fillStyle = colors.series[1]!
        ctx.beginPath()
        ctx.arc(cx + last[0] * s, cy - last[1] * s, 5, 0, 2 * Math.PI)
        ctx.fill()
      }
      ctx.fillStyle = colors.fg
      for (const [x, y] of [
        [-R, 0],
        [R, 0],
      ] as const) {
        ctx.beginPath()
        ctx.arc(cx + x * s, cy - y * s, 4, 0, 2 * Math.PI)
        ctx.fill()
      }
    },
  }
}
