import type { ThumbFactory } from '@/sims/registry'
import { DrumBasis } from '@/physics/drum'
import { buildLut, DIVERGING_DARK, DIVERGING_LIGHT, lutIndex } from '@/lib/colormap'

/** A struck circular drum ringing in a few of its modes. */
export const createThumb: ThumbFactory = () => {
  const S = 72
  const basis = new DrumBasis(3, 2, 40, 48, 96)
  const r = new Float64Array(S * S)
  const th = new Float64Array(S * S)
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const x = (2 * (i + 0.5)) / S - 1
      const y = 1 - (2 * (j + 0.5)) / S
      r[j * S + i] = Math.hypot(x, y)
      th[j * S + i] = Math.atan2(y, x)
    }
  const tab = basis.tabulate(r, th)
  const amp = basis.strike(0.55, 0.6, 0.1)
  const big = Math.max(...amp.map(Math.abs))
  for (let k = 0; k < amp.length; k++) amp[k] = amp[k]! / big
  const K = basis.modes.length
  const off = document.createElement('canvas')
  off.width = S
  off.height = S
  const octx = off.getContext('2d')!
  const img = octx.createImageData(S, S)
  const px = new Uint32Array(img.data.buffer)
  const luts = { dark: buildLut(DIVERGING_DARK), light: buildLut(DIVERGING_LIGHT) }
  let t = 0
  return {
    step(dt) {
      t += dt * 0.8
    },
    draw(ctx, w, h, colors) {
      const lut = colors.dark ? luts.dark : luts.light
      const c = new Float64Array(K)
      for (let k = 0; k < K; k++) c[k] = amp[k]! * Math.sin(basis.modes[k]!.j * t) * Math.exp(-0.05 * basis.modes[k]!.j * t)
      for (let p = 0; p < S * S; p++) {
        if (r[p]! > 1) {
          px[p] = 0
          continue
        }
        let u = 0
        for (let k = 0; k < K; k++) u += c[k]! * tab[k * S * S + p]!
        px[p] = lut[lutIndex(u, -1, 1)]!
      }
      octx.putImageData(img, 0, 0)
      if (t > 40) t = 0
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const d = Math.min(w, h) * 0.9
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(off, (w - d) / 2, (h - d) / 2, d, d)
    },
  }
}
