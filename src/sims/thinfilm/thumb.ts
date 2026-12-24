import type { ThumbFactory } from '@/sims/registry'
import { colourTable, drainingThickness } from '@/physics/thinfilm'

/** A draining soap film: bands of interference colour, black at the top. */
export const createThumb: ThumbFactory = () => {
  const D = 1600
  const N = 400
  const lut = colourTable({ nOut: 1, nFilm: 1.33, nSub: 1 }, D, N, 11)
  let t = 0
  let img: ImageData | null = null
  const off = document.createElement('canvas')
  return {
    step(dt) {
      t = (t + dt * 4) % 120
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const W = 64
      const H = 48
      if (!img) {
        off.width = W
        off.height = H
        img = new ImageData(W, H)
      }
      const px = img.data
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const u = x / W
          const v = y / H + 0.04 * Math.sin(6 * u + t * 0.3) * Math.sin(3 * (y / H) + t * 0.2)
          const d = drainingThickness(v, t)
          const k = Math.min(N, Math.round((d / D) * N)) * 3
          const i = (y * W + x) * 4
          px[i] = lut[k]!
          px[i + 1] = lut[k + 1]!
          px[i + 2] = lut[k + 2]!
          px[i + 3] = 255
        }
      }
      off.getContext('2d')!.putImageData(img, 0, 0)
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(w / 2, h / 2, w * 0.42, h * 0.42, 0, 0, 2 * Math.PI)
      ctx.clip()
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(off, w * 0.08, h * 0.08, w * 0.84, h * 0.84)
      ctx.restore()
      ctx.strokeStyle = colors.muted
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(w / 2, h / 2, w * 0.42, h * 0.42, 0, 0, 2 * Math.PI)
      ctx.stroke()
    },
  }
}
