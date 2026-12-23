import type { ThumbFactory } from '@/sims/registry'
import { frequencies, incoherent, order, step, workspace } from '@/physics/kuramoto'
import { mulberry32 } from '@/lib/random'

/** Oscillators on a circle pulling into sync, then scrambled again. */
export const createThumb: ThumbFactory = () => {
  const n = 160
  const omega = frequencies(n, 'lorentzian', 0.3)
  let theta = incoherent(n, mulberry32(5))
  const work = workspace(n)
  let t = 0
  return {
    step(dt) {
      t += dt
      if (t > 14) {
        t = 0
        theta = incoherent(n, mulberry32(Math.floor(Math.random() * 1e9)))
      }
      for (let s = 0; s < 3; s++) step(theta, omega, 1.6, Math.min(dt, 0.05), work)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const R = Math.min(w, h) * 0.38
      const cx = w / 2
      const cy = h / 2
      ctx.strokeStyle = colors.grid
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, 2 * Math.PI)
      ctx.stroke()
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = colors.series[omega[i]! > 0 ? 1 : 0]
        ctx.beginPath()
        ctx.arc(cx + R * Math.cos(theta[i]!), cy - R * Math.sin(theta[i]!), 3, 0, 2 * Math.PI)
        ctx.fill()
      }
      const [r, psi] = order(theta)
      ctx.strokeStyle = colors.fg
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + R * r * Math.cos(psi), cy - R * r * Math.sin(psi))
      ctx.stroke()
    },
  }
}
