import type { ThumbFactory } from '@/sims/registry'
import { currentAmplitude, resonance } from '@/physics/rlc'

/** A resonance curve with a marker sweeping through the peak, and the current wave above it. */
export const createThumb: ThumbFactory = () => {
  const c = { R: 4, L: 0.01, C: 1e-5 }
  const w0 = resonance(c)
  let t = 0
  const curve = Array.from({ length: 121 }, (_, i) => currentAmplitude(c, w0 * 2 ** ((i - 60) / 30), 1) * c.R)
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const X = (i: number) => 8 + (i / 120) * (w - 16)
      const Y = (v: number) => h - 10 - v * (h - 24)
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      curve.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))))
      ctx.stroke()
      const k = 60 + 45 * Math.sin(t * 0.4)
      const v = currentAmplitude(c, w0 * 2 ** ((k - 60) / 30), 1) * c.R
      ctx.fillStyle = colors.series[1]!
      ctx.beginPath()
      ctx.arc(X(k), Y(v), 5, 0, 2 * Math.PI)
      ctx.fill()
      ctx.strokeStyle = colors.series[1]!
      ctx.lineWidth = 1.2
      ctx.beginPath()
      for (let x = 0; x <= w; x += 2) {
        const y = h * 0.22 + v * h * 0.12 * Math.sin(x * 0.12 - t * 4)
        if (x) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
      ctx.stroke()
    },
  }
}
