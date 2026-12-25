import type { ThumbFactory } from '@/sims/registry'
import { drop, type Needle } from '@/physics/buffon'
import { mulberry32 } from '@/lib/random'

/** Needles landing on a floor of lines, the crossing ones highlighted. */
export const createThumb: ThumbFactory = () => {
  const rnd = mulberry32(8)
  const needles: Needle[] = []
  let due = 0
  return {
    step(dt) {
      due += dt * 8
      while (due >= 1) {
        due -= 1
        needles.push(drop(0.8, 4, 6, rnd))
        if (needles.length > 60) needles.shift()
      }
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const d = h / 4
      ctx.strokeStyle = colors.grid
      ctx.lineWidth = 1
      for (let k = 0; k <= 4; k++) {
        ctx.beginPath()
        ctx.moveTo(0, k * d)
        ctx.lineTo(w, k * d)
        ctx.stroke()
      }
      ctx.lineWidth = 2
      for (const n of needles) {
        const cx = (n.x / 6) * w
        const cy = n.y * d
        const dx = 0.4 * d * Math.cos(n.theta)
        const dy = 0.4 * d * Math.sin(n.theta)
        ctx.strokeStyle = n.crossings ? colors.accent : colors.muted
        ctx.beginPath()
        ctx.moveTo(cx - dx, cy - dy)
        ctx.lineTo(cx + dx, cy + dy)
        ctx.stroke()
      }
    },
  }
}
