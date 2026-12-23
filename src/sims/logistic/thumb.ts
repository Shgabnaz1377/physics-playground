import type { ThumbFactory } from '@/sims/registry'
import { logistic } from '@/physics/logistic'

/** A bifurcation diagram drawn a few columns at a time, swept left to right and repeated. */
export const createThumb: ThumbFactory = () => {
  const lo = 2.8
  const hi = 4
  const COLS = 160
  const pts: number[][] = []
  for (let c = 0; c < COLS; c++) {
    const r = lo + ((hi - lo) * (c + 0.5)) / COLS
    let x = 0.3
    for (let i = 0; i < 300; i++) x = logistic(r, x)
    const col: number[] = []
    for (let i = 0; i < 80; i++) {
      x = logistic(r, x)
      col.push(x)
    }
    pts.push(col)
  }
  let t = 0
  return {
    step(dt) {
      t = (t + dt * 0.25) % 1.4
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const shown = Math.min(COLS, Math.floor((t / 1.1) * COLS))
      ctx.fillStyle = colors.accent
      for (let c = 0; c < shown; c++) {
        const x = (c / COLS) * w
        for (const v of pts[c]!) ctx.fillRect(x, h * 0.06 + (1 - v) * h * 0.88, 1.2, 1.2)
      }
    },
  }
}
