import type { ThumbFactory } from '@/sims/registry'
import { lambda, stepNuclei } from '@/physics/decay'
import { mulberry32 } from '@/lib/random'

/** A grid of nuclei winking out at random, restarting when most are gone. */
export const createThumb: ThumbFactory = () => {
  const cols = 30
  const rows = 18
  let s = new Uint8Array(cols * rows)
  const rnd = mulberry32(2)
  let t = 0
  return {
    step(dt) {
      t += dt
      if (t > 10) {
        t = 0
        s = new Uint8Array(cols * rows)
      }
      stepNuclei(s, lambda(2.5), 1, dt, rnd, false)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const cw = w / cols
      const ch = h / rows
      for (let i = 0; i < s.length; i++) {
        ctx.fillStyle = s[i] === 0 ? colors.accent : colors.grid
        ctx.fillRect((i % cols) * cw + 1, Math.floor(i / cols) * ch + 1, cw - 2, ch - 2)
      }
    },
  }
}
