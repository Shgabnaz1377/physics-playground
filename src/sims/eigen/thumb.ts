import type { ThumbFactory } from '@/sims/registry'
import { BOX_L, eigenfunctions, gaussianPacket, grid, project } from '@/physics/eigen'
import { lut } from '@/sims/quantum/draw'

export const createThumb: ThumbFactory = () => {
  const xs = grid('box', 241)
  const phi = eigenfunctions('box', xs, 60)
  const [r, i] = gaussianPacket(xs, 0.9, 5, 0.18)
  const c0 = project('box', xs, phi, r, i)
  c0.normalize()
  const re = new Float64Array(xs.length)
  const im = new Float64Array(xs.length)
  let t = 0
  return {
    step(dt) {
      t = (t + dt * 0.8) % (4 * Math.PI)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      c0.at(t).synthesize(phi, re, im)
      const pad = w * 0.08
      const X = (x: number) => pad + (x / BOX_L) * (w - 2 * pad)
      ctx.fillStyle = colors.grid
      ctx.fillRect(0, 0, pad, h)
      ctx.fillRect(w - pad, 0, pad, h)
      const L = lut(colors.dark)
      const base = h * 0.9
      const cw = (w - 2 * pad) / (xs.length - 1) + 0.6
      for (let j = 0; j < xs.length; j++) {
        const d = re[j]! ** 2 + im[j]! ** 2
        const ph = Math.atan2(im[j]!, re[j]!)
        ctx.fillStyle = L[Math.floor(((ph + Math.PI) / (2 * Math.PI)) * 255)]!
        const hh = Math.min(base - 4, d * h * 0.35)
        ctx.fillRect(X(xs[j]!), base - hh, cw, hh)
      }
    },
  }
}
