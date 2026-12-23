import type { ThumbFactory } from '@/sims/registry'
import { LINE_D, lens, trace, type Scene } from '@/physics/optics'

/** Parallel rays through a convex lens, with light pulses running along them. */
export const createThumb: ThumbFactory = () => {
  const scene: Scene = { elements: [lens({ x0: 0, R1: 50, R2: -50, t: 14, H: 22, index: () => 1.6 })], ambient: 1 }
  const paths = Array.from({ length: 9 }, (_, i) => trace(scene, { x: -120, y: -18 + 4.5 * i, dx: 1, dy: 0 }, LINE_D, 8, 200).points)
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = w / 260
      const X = (x: number) => (x + 110) * s
      const Y = (y: number) => h / 2 - y * s
      ctx.fillStyle = colors.series[0]
      ctx.globalAlpha = 0.25
      ctx.beginPath()
      for (let y = -22; y <= 22; y += 1) ctx.lineTo(X(-7 + 50 - Math.sqrt(2500 - y * y)), Y(y))
      for (let y = 22; y >= -22; y -= 1) ctx.lineTo(X(7 - 50 + Math.sqrt(2500 - y * y)), Y(y))
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 1.5
      ctx.setLineDash([10, 14])
      ctx.lineDashOffset = -t * 40
      for (const p of paths) {
        ctx.beginPath()
        for (let k = 0; k < p.length; k += 2) ctx.lineTo(X(p[k]!), Y(p[k + 1]!))
        ctx.stroke()
      }
      ctx.setLineDash([])
    },
  }
}
