import type { ThumbFactory } from '@/sims/registry'
import { buildLut } from '@/lib/colormap'
import { mandelbrot } from '@/physics/mandelbrot'
import { MANDEL_DARK, MANDEL_LIGHT } from './colors'

/** The whole set, coloured by escape time, with the colours slowly cycling. */
export const createThumb: ThumbFactory = (width, height) => {
  const W = Math.max(40, Math.round(width / 2))
  const H = Math.max(30, Math.round(height / 2))
  const vals = new Float32Array(W * H)
  const s = Math.max(3.2 / W, 2.4 / H)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) vals[j * W + i] = mandelbrot(-0.65 + (i - W / 2) * s, (j - H / 2) * s, 120)
  const off = document.createElement('canvas')
  off.width = W
  off.height = H
  const octx = off.getContext('2d')!
  const img = new ImageData(W, H)
  const px = new Uint32Array(img.data.buffer)
  const dark = buildLut(MANDEL_DARK, 512)
  const light = buildLut(MANDEL_LIGHT, 512)
  let shift = 0
  return {
    step(dt) {
      shift += dt * 30
    },
    draw(ctx, w, h, colors) {
      const lut = colors.dark ? dark : light
      const inside = colors.dark ? 0xff0a0a0a : 0xff1a1a1a
      for (let k = 0; k < vals.length; k++) {
        const v = vals[k]!
        px[k] = v < 0 ? inside : lut[Math.floor(v * 12 + shift) & 511]!
      }
      octx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(off, 0, 0, w, h)
    },
  }
}
