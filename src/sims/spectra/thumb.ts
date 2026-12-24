import type { ThumbFactory } from '@/sims/registry'
import { NUCLEI, wavelength } from '@/physics/spectra'
import { wavelengthRGB } from '@/physics/diffraction'

/** Hydrogen's visible lines lighting up one after another on a dark strip. */
export const createThumb: ThumbFactory = () => {
  const H = NUCLEI[0]!
  const lines = [3, 4, 5, 6].map((n) => wavelength(n, 2, H))
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.dark ? '#05070b' : '#11141b'
      ctx.fillRect(0, 0, w, h)
      lines.forEach((nm, i) => {
        const [r, g, b] = wavelengthRGB(nm)
        const glow = 0.45 + 0.55 * Math.max(0, Math.sin(t * 1.3 - i * 0.9))
        const x = ((nm - 380) / 370) * w
        ctx.fillStyle = `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${glow})`
        ctx.fillRect(x - 3, h * 0.12, 6, h * 0.76)
      })
    },
  }
}
