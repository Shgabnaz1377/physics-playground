import type { ThumbFactory } from '@/sims/registry'
import { hexToRgb } from '@/lib/colormap'
import { adamStep, createAdam, createMlp, lossAndGrad, makeDataset, predict, workspace } from '@/physics/mlp'

/** A network learning the two spirals, its boundary sharpening as it trains. */
export const createThumb: ThumbFactory = () => {
  const data = makeDataset('spiral', 120, 0.04, 101)
  const G = 40
  let net = createMlp([10, 10], 'tanh', 'xy', 1)
  let g = new Float64Array(net.params.length)
  let opt = createAdam(net.params.length)
  const ws = workspace(net)
  const idx = Array.from(data.label, (_, i) => i)
  let steps = 0
  const off = document.createElement('canvas')
  off.width = G
  off.height = G
  const octx = off.getContext('2d')!
  const img = new ImageData(G, G)
  let acc = 0
  return {
    step(dt) {
      acc += dt * 60
      while (acc >= 1) {
        acc -= 1
        if (steps > 1500) {
          net = createMlp([10, 10], 'tanh', 'xy', steps)
          g = new Float64Array(net.params.length)
          opt = createAdam(net.params.length)
          steps = 0
        }
        for (let k = 0; k < 3; k++) {
          g.fill(0)
          lossAndGrad(net, data, idx, 0, g, ws)
          adamStep(net.params, g, opt, 0.03)
          steps++
        }
      }
    },
    draw(ctx, w, h, colors) {
      const a = hexToRgb(colors.series[0])
      const b = hexToRgb(colors.series[1])
      const bg = hexToRgb(colors.bg.startsWith('#') ? colors.bg : '#101318')
      const d = img.data
      for (let j = 0; j < G; j++)
        for (let i = 0; i < G; i++) {
          const t = predict(net, -1.2 + ((i + 0.5) / G) * 2.4, 1.2 - ((j + 0.5) / G) * 2.4, ws)
          const k = 0.5 * Math.min(1, Math.abs(t - 0.5) * 2.2 + 0.15)
          const o = 4 * (j * G + i)
          for (let c = 0; c < 3; c++) d[o + c] = bg[c]! + (a[c]! + (b[c]! - a[c]!) * t - bg[c]!) * k
          d[o + 3] = 255
        }
      octx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      const s = Math.max(w, h)
      ctx.drawImage(off, (w - s) / 2, (h - s) / 2, s, s)
      for (let i = 0; i < data.label.length; i++) {
        ctx.fillStyle = data.label[i] ? colors.series[1] : colors.series[0]
        ctx.beginPath()
        ctx.arc(w / 2 + ((data.x[i]! / 2.4) * s), h / 2 - ((data.y[i]! / 2.4) * s), 1.8, 0, 2 * Math.PI)
        ctx.fill()
      }
    },
  }
}
