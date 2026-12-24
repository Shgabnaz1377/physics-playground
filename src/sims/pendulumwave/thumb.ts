import type { ThumbFactory } from '@/sims/registry'
import { lengths, G } from '@/physics/pendulumwave'

/** A row of pendulums seen from above, rippling through their snake patterns. */
export const createThumb: ThumbFactory = () => {
  const N = 15
  const cycle = 20
  const L = lengths(N, cycle, 18)
  let t = 3
  return {
    step(dt) {
      t = (t + dt) % cycle
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const dy = (h - 16) / (N - 1)
      for (let n = 0; n < N; n++) {
        const a = Math.cos(Math.sqrt(G / L[n]!) * t)
        const y = 8 + n * dy
        ctx.strokeStyle = colors.grid
        ctx.beginPath()
        ctx.moveTo(w / 2, y)
        ctx.lineTo(w / 2 + a * w * 0.38, y)
        ctx.stroke()
        ctx.fillStyle = colors.series[n % 4]!
        ctx.beginPath()
        ctx.arc(w / 2 + a * w * 0.38, y, Math.max(2.5, dy * 0.38), 0, 2 * Math.PI)
        ctx.fill()
      }
    },
  }
}
