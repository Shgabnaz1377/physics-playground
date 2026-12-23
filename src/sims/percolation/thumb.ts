import type { ThumbFactory } from '@/sims/registry'
import { clusters, randomField } from '@/physics/percolation'
import { mulberry32 } from '@/lib/random'
import { hexToRgb, packRgba } from '@/lib/colormap'

/** A square lattice whose occupation p rises through the threshold and back. */
export const createThumb: ThumbFactory = () => {
  const L = 64
  const u = randomField(L, mulberry32(8))
  const off = document.createElement('canvas')
  off.width = L
  off.height = L
  const octx = off.getContext('2d')!
  const img = new ImageData(L, L)
  const px = new Uint32Array(img.data.buffer)
  let t = 0
  let lastKey = ''
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      const p = Math.round((0.59 + 0.12 * Math.sin(t * 0.4)) * 200) / 200
      const key = `${p} ${colors.bg}`
      if (key !== lastKey) {
        lastKey = key
        const c = clusters(u, L, p, 'square')
        const hex = (s: string) => packRgba(...hexToRgb(s))
        const bg = hex(colors.bg)
        const span = hex(colors.series[1])
        const other = hex(colors.series[0])
        for (let i = 0; i < px.length; i++) {
          const r = c.label[i]!
          px[i] = r < 0 ? bg : r === c.largestRoot ? span : other
        }
        octx.putImageData(img, 0, 0)
      }
      ctx.imageSmoothingEnabled = false
      const s = Math.max(w, h)
      ctx.drawImage(off, (w - s) / 2, (h - s) / 2, s, s)
    },
  }
}
