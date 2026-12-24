import type { ThumbFactory } from '@/sims/registry'
import { mulberry32 } from '@/lib/random'
import { createOutbreak, seedOutbreak, stepOutbreak } from '@/physics/epidemic'
import { EPI_DARK, EPI_LIGHT } from './colors'

/** Rings of infection spreading from a few seeds across a grid of people. */
export const createThumb: ThumbFactory = () => {
  const n = 80
  const rnd = mulberry32(4)
  const fresh = () => {
    const o = createOutbreak(n, 0, rnd)
    seedOutbreak(o, 3, rnd)
    return o
  }
  let o = fresh()
  let acc = 0
  let hold = 0
  const rates = { R0: 2.5, gamma: 0.2, mixing: 0.005, contacts: 4 }
  const off = document.createElement('canvas')
  off.width = n
  off.height = n
  const octx = off.getContext('2d')!
  const img = new ImageData(n, n)
  const px = new Uint32Array(img.data.buffer)
  return {
    step(dt) {
      if (!o.active.length) {
        hold += dt
        if (hold > 1.5) {
          o = fresh()
          hold = 0
        }
        return
      }
      acc += dt * 12
      while (acc >= 1) {
        stepOutbreak(o, rates, rnd)
        acc--
      }
    },
    draw(ctx, w, h, colors) {
      const pal = colors.dark ? EPI_DARK : EPI_LIGHT
      for (let i = 0; i < px.length; i++) px[i] = pal[o.state[i]!]!
      octx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = false
      const s = Math.max(w, h)
      ctx.drawImage(off, (w - s) / 2, (h - s) / 2, s, s)
    },
  }
}
