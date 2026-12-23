import type { ThumbFactory } from '@/sims/registry'
import { Driven, linearAmplitude } from '@/physics/driven'

export const createThumb: ThumbFactory = () => {
  const p = { omega0: 1, gamma: 0.12, beta: 0, F: 0.3, omega: 0.95 }
  const o = new Driven(p)
  o.settle(30, 60)
  return {
    step(dt) {
      const n = Math.round((dt * 3) / 0.02)
      for (let i = 0; i < n; i++) o.step(0.02)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      // Resonance curve on the right.
      const x0 = w * 0.42
      const cw = w * 0.52
      const peak = linearAmplitude({ ...p, omega: 1 })
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let i = 0; i <= 60; i++) {
        const om = 0.3 + (1.7 * i) / 60
        const y = h * 0.88 - (linearAmplitude({ ...p, omega: om }) / peak) * h * 0.7
        if (i) ctx.lineTo(x0 + (cw * i) / 60, y)
        else ctx.moveTo(x0, y)
      }
      ctx.stroke()
      ctx.fillStyle = colors.series[1]
      ctx.beginPath()
      ctx.arc(x0 + (cw * (p.omega - 0.3)) / 1.7, h * 0.88 - (linearAmplitude(p) / peak) * h * 0.7, 4, 0, 2 * Math.PI)
      ctx.fill()
      // Spring and mass on the left.
      const cx = w * 0.2
      const top = h * 0.1
      const my = h * 0.5 + o.x * h * 0.12
      ctx.strokeStyle = colors.muted
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(cx, top)
      for (let i = 1; i <= 10; i++) ctx.lineTo(cx + (i % 2 ? 8 : -8), top + ((my - 14 - top) * i) / 10)
      ctx.lineTo(cx, my - 14)
      ctx.stroke()
      ctx.fillStyle = colors.accent
      ctx.fillRect(cx - 14, my - 14, 28, 28)
    },
  }
}
