import type { ThumbFactory } from '@/sims/registry'
import { rainbowImpact, rayPath, waterIndex } from '@/physics/rainbow'
import { spectrumColour } from './sky'

/** White light splitting into colours inside a drop, sweeping the impact parameter. */
export const createThumb: ThumbFactory = () => {
  let t = 0
  const lambdas = [410, 450, 490, 530, 570, 610, 660]
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const R = Math.min(w, h) * 0.34
      const cx = w * 0.6
      const cy = h * 0.5
      ctx.strokeStyle = colors.muted
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, 2 * Math.PI)
      ctx.stroke()
      const b = rainbowImpact(waterIndex(550), 1) + 0.06 * Math.sin(t * 0.8)
      for (const l of lambdas) {
        const pts = rayPath(b, waterIndex(l) + (waterIndex(l) - waterIndex(550)) * 4, 1, 2.2)
        ctx.strokeStyle = spectrumColour(l)
        ctx.lineWidth = 1.6
        ctx.beginPath()
        pts.forEach((q, i) => (i ? ctx.lineTo(cx + q.x * R, cy - q.y * R) : ctx.moveTo(cx + q.x * R, cy - q.y * R)))
        ctx.stroke()
      }
    },
  }
}
