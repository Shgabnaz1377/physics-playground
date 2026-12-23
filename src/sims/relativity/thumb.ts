import type { ThumbFactory } from '@/sims/registry'
import { boost, signals, twinPaths, type Event } from '@/physics/relativity'

/** The twin paradox in a frame that slowly sways back and forth. */
export const createThumb: ThumbFactory = () => {
  const { home, traveller } = twinPaths(0.6, 10)
  const flashes = signals(traveller, home)
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const beta = 0.5 * Math.sin(t * 0.5)
      const s = h / 13
      const X = (e: Event) => {
        const [tp, xp] = boost(e, beta)
        return [w / 2 + xp * s, h - (tp + 1.2) * s] as const
      }
      const line = (a: Event, b: Event) => {
        const [x0, y0] = X(a)
        const [x1, y1] = X(b)
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()
      }
      ctx.lineWidth = 1
      ctx.strokeStyle = colors.grid
      for (let k = -12; k <= 12; k += 2) {
        line([-2, k], [13, k])
        line([k, -8], [k, 8])
      }
      ctx.strokeStyle = colors.series[3]
      ctx.globalAlpha = 0.6
      for (const [e, r] of flashes) line(e, r)
      ctx.globalAlpha = 1
      ctx.lineWidth = 2.5
      ctx.strokeStyle = colors.series[0]
      line(home[0]!, home[1]!)
      ctx.strokeStyle = colors.series[1]
      line(traveller[0]!, traveller[1]!)
      line(traveller[1]!, traveller[2]!)
    },
  }
}
