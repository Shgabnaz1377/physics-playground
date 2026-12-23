import type { ThumbFactory } from '@/sims/registry'
import { advance, launch, type Geo } from '@/physics/schwarzschild'

/** A precessing rosette orbit round a black hole. */
export const createThumb: ThumbFactory = () => {
  let g: Geo = launch(18, 0.205, Math.PI / 2)
  const xs: number[] = []
  const ys: number[] = []
  return {
    step(dt) {
      for (let k = 0; k < 4; k++) {
        g = advance(g, dt * 25)
        xs.push(g.r * Math.cos(g.phi))
        ys.push(g.r * Math.sin(g.phi))
      }
      if (xs.length > 1600) {
        xs.splice(0, 4)
        ys.splice(0, 4)
      }
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h) / 44
      const cx = w / 2
      const cy = h / 2
      ctx.strokeStyle = colors.series[0]
      ctx.lineWidth = 1.2
      ctx.globalAlpha = 0.8
      ctx.beginPath()
      for (let i = 0; i < xs.length; i++) {
        const x = cx + xs[i]! * s
        const y = cy - ys[i]! * s
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.fillStyle = '#000'
      ctx.beginPath()
      ctx.arc(cx, cy, 2 * s, 0, 2 * Math.PI)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,170,80,0.8)'
      ctx.stroke()
      ctx.fillStyle = colors.fg
      ctx.beginPath()
      ctx.arc(cx + g.r * Math.cos(g.phi) * s, cy - g.r * Math.sin(g.phi) * s, 2.5, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
