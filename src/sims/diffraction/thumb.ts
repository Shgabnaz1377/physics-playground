import type { ThumbFactory } from '@/sims/registry'
import { wavelengthRGB } from '@/physics/diffraction'

/** Double-slit fringes whose colour sweeps through the spectrum, widening with wavelength. */
export const createThumb: ThumbFactory = () => {
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      // The screen itself is dark in either theme, as it would be in a darkened lab.
      ctx.fillStyle = '#05060a'
      ctx.fillRect(0, h * 0.15, w, h * 0.7)
      const nm = 550 + 130 * Math.sin(t * 0.4)
      const [r, g, b] = wavelengthRGB(nm)
      const lam = nm / 1000
      const a = 60
      const d = 300
      for (let x = 0; x < w; x += 2) {
        const s = (((x - w / 2) / w) * 0.04) / lam
        const env = s === 0 ? 1 : (Math.sin(Math.PI * a * s) / (Math.PI * a * s)) ** 2
        const v = Math.sqrt(env * Math.cos(Math.PI * d * s) ** 2)
        ctx.fillStyle = `rgb(${Math.round(255 * r * v)},${Math.round(255 * g * v)},${Math.round(255 * b * v)})`
        ctx.fillRect(x, h * 0.15, 2, h * 0.7)
      }
    },
  }
}
