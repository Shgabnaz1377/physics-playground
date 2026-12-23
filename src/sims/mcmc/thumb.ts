import type { ThumbFactory } from '@/sims/registry'
import { mulberry32 } from '@/lib/random'
import { banana, createChain, hmc } from '@/physics/mcmc'

/** HMC samples filling in a banana-shaped distribution. */
export const createThumb: ThumbFactory = () => {
  const t = banana()
  const c = createChain(t, 0, -1)
  const rnd = mulberry32(4)
  const N = 500
  const xs = new Float32Array(N)
  const ys = new Float32Array(N)
  let n = 0
  let path: number[] = []
  let acc = 0
  return {
    step(dt) {
      acc += dt * 12
      while (acc >= 1) {
        acc -= 1
        path = []
        hmc(c, t, 0.15, 18, rnd, path)
        xs[n % N] = c.x
        ys[n % N] = c.y
        n++
      }
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const [x0, x1, y0, y1] = t.view
      const X = (x: number) => ((x - x0) / (x1 - x0)) * w
      const Y = (y: number) => h - ((y - y0) / (y1 - y0)) * h
      ctx.fillStyle = colors.series[1]
      for (let i = 0; i < Math.min(n, N); i++) ctx.fillRect(X(xs[i]!) - 1, Y(ys[i]!) - 1, 2, 2)
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 1.5
      ctx.beginPath()
      for (let i = 0; i < path.length; i += 2) {
        if (i === 0) ctx.moveTo(X(path[0]!), Y(path[1]!))
        else ctx.lineTo(X(path[i]!), Y(path[i + 1]!))
      }
      ctx.stroke()
      ctx.fillStyle = colors.fg
      ctx.beginPath()
      ctx.arc(X(c.x), Y(c.y), 3.5, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
