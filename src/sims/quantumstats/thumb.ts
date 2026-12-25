import type { ThumbFactory } from '@/sims/registry'
import { createGas, sweep } from '@/physics/quantumstats'
import { mulberry32 } from '@/lib/random'

/** Fermions hopping between levels, one to a level. */
export const createThumb: ThumbFactory = () => {
  const rnd = mulberry32(5)
  const L = 14
  const g = createGas(L, 7, 'fermions')
  let due = 0
  return {
    step(dt) {
      due += dt * 6
      while (due >= 1) {
        due -= 1
        sweep(g, 1.5, 3, rnd)
      }
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const dy = h / (L + 1)
      for (let i = 0; i < L; i++) {
        const y = h - dy * (i + 0.8)
        ctx.strokeStyle = colors.grid
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(w * 0.2, y)
        ctx.lineTo(w * 0.8, y)
        ctx.stroke()
        if (g.n[i]) {
          ctx.fillStyle = colors.accent
          ctx.beginPath()
          ctx.arc(w / 2, y, Math.min(dy * 0.38, 6), 0, 2 * Math.PI)
          ctx.fill()
        }
      }
    },
  }
}
