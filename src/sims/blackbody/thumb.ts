import type { ThumbFactory } from '@/sims/registry'
import { blackbodyRGB, peakWavelength, planck } from '@/physics/blackbody'

/** A Planck curve whose temperature rises and falls, filled with the colour of the glow. */
export const createThumb: ThumbFactory = () => {
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const T = 4500 + 2500 * Math.sin(t * 0.6)
      const lMax = 2000e-9
      const bMax = planck(peakWavelength(7000), 7000)
      const [r, g, b] = blackbodyRGB(T)
      const x0 = w * 0.08
      const y0 = h * 0.88
      const pw = w * 0.86
      const ph = h * 0.78
      // Visible band.
      const grad = ctx.createLinearGradient(x0 + (380e-9 / lMax) * pw, 0, x0 + (750e-9 / lMax) * pw, 0)
      ;['#7a00ff', '#0040ff', '#00c8ff', '#00ff40', '#ffff00', '#ff8000', '#ff0000'].forEach((c, i) => grad.addColorStop(i / 6, c))
      ctx.globalAlpha = 0.25
      ctx.fillStyle = grad
      ctx.fillRect(x0 + (380e-9 / lMax) * pw, y0 - ph, (370e-9 / lMax) * pw, ph)
      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      for (let i = 1; i <= 120; i++) {
        const l = (i / 120) * lMax
        ctx.lineTo(x0 + (i / 120) * pw, y0 - Math.min(1.05, planck(l, T) / bMax) * ph)
      }
      ctx.lineTo(x0 + pw, y0)
      ctx.closePath()
      ctx.fillStyle = `rgba(${(r * 255) | 0},${(g * 255) | 0},${(b * 255) | 0},0.55)`
      ctx.fill()
      ctx.strokeStyle = colors.fg
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.strokeStyle = colors.grid
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x0 + pw, y0)
      ctx.stroke()
    },
  }
}
