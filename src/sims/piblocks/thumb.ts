import type { ThumbFactory } from '@/sims/registry'
import { advanceTo, setup } from '@/physics/piblocks'

/** The 31-collision run, on a loop, with its counter. */
export const createThumb: ThumbFactory = () => {
  let b = setup(2)
  let t = 0
  return {
    step(dt) {
      t += dt
      if (t > 9) {
        t = 0
        b = setup(2)
      }
      advanceTo(b, t)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = (w - 16) / 8
      const floor = h * 0.78
      ctx.fillStyle = colors.muted
      ctx.fillRect(4, 8, 4, floor - 8)
      ctx.fillRect(4, floor, w - 8, 2)
      ctx.fillStyle = colors.accent
      ctx.fillRect(8 + b.x1 * s, floor - b.w1 * s, b.w1 * s, b.w1 * s)
      ctx.fillStyle = colors.series[1]!
      ctx.fillRect(8 + b.x2 * s, floor - 1.1 * s, 1.1 * s, 1.1 * s)
      ctx.fillStyle = colors.fg
      ctx.font = `bold ${Math.round(h * 0.22)}px ui-monospace, monospace`
      ctx.textAlign = 'right'
      ctx.fillText(String(b.collisions), w - 10, h * 0.3)
    },
  }
}
