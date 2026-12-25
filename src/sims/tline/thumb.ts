import type { ThumbFactory } from '@/sims/registry'
import { createLine, stepLine, voltage } from '@/physics/tline'

/** A pulse running down a line and back from an open end. */
export const createThumb: ThumbFactory = () => {
  const N = 40
  const line = createLine(N, 50, 50, 50, Infinity)
  let k = 0
  let due = 0
  return {
    step(dt) {
      due += dt * 60
      while (due >= 1) {
        due -= 1
        const t = k % (4 * N)
        stepLine(line, t < 10 ? 2 * Math.sin((Math.PI * t) / 10) ** 2 : 0)
        k++
      }
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = colors.grid
      ctx.beginPath()
      ctx.moveTo(0, h * 0.7)
      ctx.lineTo(w, h * 0.7)
      ctx.stroke()
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let i = 0; i < 2 * N; i++) {
        const x = (i / (2 * N - 1)) * w
        const y = h * 0.7 - voltage(line, i) * h * 0.3
        if (i) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
      ctx.stroke()
    },
  }
}
