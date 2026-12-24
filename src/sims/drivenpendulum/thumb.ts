import type { ThumbFactory } from '@/sims/registry'
import { rk4, wrap } from '@/physics/drivenpendulum'

/** The chaotic pendulum's strange attractor, painted a few strobe points at a time. */
export const createThumb: ThumbFactory = () => {
  let phi = -Math.PI / 2
  let w = 0
  let t = 0
  const pts: number[] = []
  const p = { gamma: 1.5 }
  return {
    step() {
      // Two drive periods per frame at 60 steps each.
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < 60; i++) {
          ;[phi, w] = rk4(phi, w, t, 1 / 60, p)
          t += 1 / 60
        }
        if (t > 20 && pts.length < 3000) pts.push(wrap(phi), w)
      }
    },
    draw(ctx, wd, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, wd, h)
      ctx.fillStyle = colors.accent
      for (let i = 0; i < pts.length; i += 2) {
        const x = wd / 2 + (pts[i]! / Math.PI) * wd * 0.46
        const y = h / 2 - (pts[i + 1]! / 25) * h * 0.46
        ctx.fillRect(x, y, 1.5, 1.5)
      }
    },
  }
}
