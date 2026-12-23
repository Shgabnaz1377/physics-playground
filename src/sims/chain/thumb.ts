import type { ThumbFactory } from '@/sims/registry'
import { Chain, modeEnergies, modeMatrix, setMode } from '@/physics/chain'
import { drawChain, drawModeBars } from './draw'

export const createThumb: ThumbFactory = () => {
  const n = 16
  const chain = new Chain(n, { alpha: 0.6, beta: 0, damping: 0 })
  setMode(chain, 1, 2.2)
  const shapes = modeMatrix(n)
  const e = new Float64Array(n)
  return {
    step(dt) {
      const steps = Math.round((dt * 150) / 0.1)
      for (let i = 0; i < steps; i++) chain.step(0.1)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      drawChain(ctx, { x: w * 0.08, y: h * 0.05, w: w * 0.84, h: h * 0.55 }, chain, h * 0.1, colors)
      modeEnergies(chain, shapes, e)
      const tot = e.reduce((a, b) => a + b, 0) || 1
      for (let k = 0; k < n; k++) e[k] = e[k]! / tot
      drawModeBars(ctx, { x: w * 0.08, y: h * 0.62, w: w * 0.84, h: h * 0.32 }, e, colors)
    },
  }
}
