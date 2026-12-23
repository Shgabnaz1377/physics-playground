import type { ThumbFactory } from '@/sims/registry'
import { mulberry32 } from '@/lib/random'
import { assign, initRandom, makeData, update } from '@/physics/kmeans'

const HUES = [170, 25, 210, 300, 55]

/** Points recoloured as k-means centres move in, restarting from random seeds. */
export const createThumb: ThumbFactory = () => {
  const p = makeData('blobs', 300, 2)
  const labels = new Int32Array(300)
  const rnd = mulberry32(5)
  let c = initRandom(p, 5, rnd)
  assign(p, c, labels)
  let acc = 0
  let steps = 0
  return {
    step(dt) {
      acc += dt * 2.5
      if (acc < 1) return
      acc = 0
      if (++steps > 10) {
        steps = 0
        c = initRandom(p, 5, rnd)
      } else update(p, labels, c)
      assign(p, c, labels)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h) * 0.46
      const X = (x: number) => w / 2 + x * s
      const Y = (y: number) => h / 2 - y * s
      const l = colors.dark ? 62 : 45
      for (let i = 0; i < 300; i++) {
        ctx.fillStyle = `hsl(${HUES[labels[i]!]} 70% ${l}%)`
        ctx.fillRect(X(p[2 * i]!) - 1.5, Y(p[2 * i + 1]!) - 1.5, 3, 3)
      }
      ctx.strokeStyle = colors.fg
      ctx.lineWidth = 2.5
      for (let j = 0; j < 5; j++) {
        const x = X(c[2 * j]!)
        const y = Y(c[2 * j + 1]!)
        ctx.beginPath()
        ctx.moveTo(x - 6, y - 6)
        ctx.lineTo(x + 6, y + 6)
        ctx.moveTo(x + 6, y - 6)
        ctx.lineTo(x - 6, y + 6)
        ctx.stroke()
      }
    },
  }
}
