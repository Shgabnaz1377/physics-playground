import type { ThumbFactory } from '@/sims/registry'
import { NBody, figureEight } from '@/physics/orbits'
import { Trail } from '@/lib/trail'

export const createThumb: ThumbFactory = () => {
  const sc = figureEight()
  const b = new NBody(sc.m, sc.state)
  const trails = [0, 1, 2].map(() => new Trail(140))
  return {
    step(dt) {
      const n = Math.max(1, Math.round((dt * 1.2) / 0.002))
      for (let i = 0; i < n; i++) b.step(0.002, 'yoshida')
      for (let j = 0; j < 3; j++) trails[j]!.push(b.s[4 * j]!, b.s[4 * j + 1]!)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const sc2 = Math.min(w / 2.6, h / 1.4)
      const X = (x: number) => w / 2 + x * sc2
      const Y = (y: number) => h / 2 - y * sc2
      for (let j = 0; j < 3; j++) trails[j]!.draw(ctx, colors.series[j]!, X, Y)
      ctx.globalAlpha = 1
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = colors.series[j]!
        ctx.beginPath()
        ctx.arc(X(b.s[4 * j]!), Y(b.s[4 * j + 1]!), 5, 0, 2 * Math.PI)
        ctx.fill()
      }
    },
  }
}
