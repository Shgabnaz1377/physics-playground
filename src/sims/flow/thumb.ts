import type { ThumbFactory } from '@/sims/registry'
import { addDisc, createLattice, step, vorticity } from '@/physics/lbm'
import { DIVERGING_DARK, DIVERGING_LIGHT, buildLut, lutIndex } from '@/lib/colormap'

/** A small wind tunnel with a cylinder shedding vortices, coloured by vorticity. */
export const createThumb: ThumbFactory = () => {
  const nx = 120
  const ny = 48
  const u0 = 0.1
  const d = 10
  const lat = createLattice(nx, ny, 3 * ((u0 * d) / 110) + 0.5, { periodicX: false, periodicY: false, slipY: true, inlet: u0 })
  addDisc(lat, 24, 24, d / 2)
  const w = new Float32Array(nx * ny)
  const off = document.createElement('canvas')
  off.width = nx
  off.height = ny
  const octx = off.getContext('2d')!
  const img = new ImageData(nx, ny)
  const px = new Uint32Array(img.data.buffer)
  const lutLight = buildLut(DIVERGING_LIGHT)
  const lutDark = buildLut(DIVERGING_DARK)
  let acc = 0

  return {
    step(dt) {
      acc = Math.min(acc + dt * 60, 3)
      while (acc >= 1) {
        // A brief sideways push at the start breaks the symmetry so shedding begins quickly.
        lat.fy = lat.steps < 400 ? 3e-5 : 0
        for (let k = 0; k < 6; k++) step(lat)
        acc -= 1
      }
    },
    draw(ctx, cw, ch, colors) {
      vorticity(lat, w)
      const lut = colors.dark ? lutDark : lutLight
      for (let i = 0; i < px.length; i++) px[i] = lat.solid[i] ? lut[128]! : lut[lutIndex(w[i]!, -0.025, 0.025)]!
      octx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(off, 0, 0, cw, ch)
    },
  }
}
