import type { ThumbFactory } from '@/sims/registry'
import { packRgba } from '@/lib/colormap'
import { Relaxer, createPile } from '@/physics/sandpile'

/** A pile growing from grains dropped on the centre, toppling as it goes. */
export const createThumb: ThumbFactory = () => {
  const n = 75
  let pile = createPile(n)
  let relaxer = new Relaxer(pile)
  let added = 0
  const off = document.createElement('canvas')
  off.width = n
  off.height = n
  const octx = off.getContext('2d')!
  const img = new ImageData(n, n)
  const px = new Uint32Array(img.data.buffer)
  const dark = [packRgba(12, 14, 20), packRgba(36, 74, 120), packRgba(70, 160, 170), packRgba(240, 200, 110), packRgba(255, 120, 60)]
  const light = [packRgba(248, 248, 244), packRgba(150, 190, 225), packRgba(40, 120, 160), packRgba(20, 40, 70), packRgba(220, 70, 20)]
  return {
    step() {
      if (relaxer.done) {
        if (added >= 10000) {
          pile = createPile(n)
          relaxer = new Relaxer(pile)
          added = 0
        }
        const c = (n >> 1) * n + (n >> 1)
        pile.h[c] = pile.h[c]! + 64
        added += 64
        relaxer.seed(c)
      }
      relaxer.run(3000)
    },
    draw(ctx, w, h, colors) {
      const pal = colors.dark ? dark : light
      for (let i = 0; i < px.length; i++) px[i] = pal[Math.min(4, pile.h[i]!)]!
      octx.putImageData(img, 0, 0)
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      ctx.imageSmoothingEnabled = false
      const s = Math.max(w, h)
      ctx.drawImage(off, (w - s) / 2, (h - s) / 2, s, s)
    },
  }
}
