import type { ThumbFactory } from '@/sims/registry'
import { buildLut, lutIndex } from '@/lib/colormap'
import { mulberry32 } from '@/lib/random'
import { DIFFUSION, PRESETS, createField, seedRandom, step } from '@/physics/grayscott'
import { TURING_DARK, TURING_LIGHT } from './colors'

/** Spots growing and dividing from a few seeds, restarting once the dish is full. */
export const createThumb: ThumbFactory = () => {
  const n = 72
  const rnd = mulberry32(2)
  let f = createField(n)
  const scratch = createField(n)
  seedRandom(f, 3, 4, rnd)
  let t = 0
  const off = document.createElement('canvas')
  off.width = n
  off.height = n
  const octx = off.getContext('2d')!
  const img = new ImageData(n, n)
  const px = new Uint32Array(img.data.buffer)
  const dark = buildLut(TURING_DARK)
  const light = buildLut(TURING_LIGHT)
  const rates = { F: PRESETS.spots.F, k: PRESETS.spots.k, ...DIFFUSION }
  return {
    step() {
      step(f, scratch, rates, 24)
      t += 24
      if (t > 14000) {
        f = createField(n)
        seedRandom(f, 3, 4, rnd)
        t = 0
      }
    },
    draw(ctx, w, h, colors) {
      const lut = colors.dark ? dark : light
      for (let i = 0; i < px.length; i++) px[i] = lut[lutIndex(f.v[i]!, 0, 0.42)]!
      octx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      const s = Math.max(w, h)
      ctx.drawImage(off, (w - s) / 2, (h - s) / 2, s, s)
    },
  }
}
