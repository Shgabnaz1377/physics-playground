import type { ThumbFactory } from '@/sims/registry'
import { createSolids, exchange } from '@/physics/einstein'
import { mulberry32 } from '@/lib/random'

/** A hot block and a cold one evening out, quantum by quantum. */
export const createThumb: ThumbFactory = () => {
  const cols = 24
  const rows = 12
  const NA = (cols / 2) * rows
  let rnd = mulberry32(3)
  let s = createSolids(NA, NA, 2 * NA, 0, rnd)
  let t = 0
  return {
    step(dt) {
      t += dt
      if (t > 9) {
        t = 0
        rnd = mulberry32(3)
        s = createSolids(NA, NA, 2 * NA, 0, rnd)
      }
      exchange(s, Math.round(60 * dt * 30), rnd)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const cw = w / cols
      const ch = h / rows
      for (let i = 0; i < s.quanta.length; i++) {
        const side = i < NA ? 0 : 1
        const k = side ? i - NA : i
        const x = (side * cols) / 2 + (k % (cols / 2))
        const y = Math.floor(k / (cols / 2))
        const v = Math.min(1, s.quanta[i]! / 5)
        ctx.fillStyle = `rgb(${Math.round(40 + 215 * v)}, ${Math.round(40 + 120 * v * v)}, ${Math.round(60 - 30 * v)})`
        ctx.fillRect(x * cw + 1, y * ch + 1, cw - 2, ch - 2)
      }
      ctx.fillStyle = colors.fg
      ctx.fillRect(w / 2 - 1, 0, 2, h)
    },
  }
}
