import type { ThumbFactory } from '@/sims/registry'
import { advance, type Alpha } from '@/physics/rutherford'

/** Alphas swinging round a gold nucleus on hyperbolas, one bouncing back. */
export const createThumb: ThumbFactory = () => {
  const d = 30
  const L = 160
  const bs = [-70, -40, -22, -10, 3, 15, 30, 55, 85]
  let t = 0
  const paths = bs.map((b) => {
    const p: Alpha = { x: -L * 1.4, y: b, vx: 1, vy: 0 }
    const pts: number[] = []
    for (let i = 0; i < 160; i++) {
      advance(p, 'nucleus', d, 0, 3)
      pts.push(p.x, p.y)
    }
    return pts
  })
  return {
    step(dt) {
      t = (t + dt * 40) % 200
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w / (2 * L), h / (1.4 * L))
      const X = (x: number) => w / 2 + x * s
      const Y = (y: number) => h / 2 - y * s
      const k = Math.min(160, Math.floor(t))
      ctx.lineWidth = 1.5
      ctx.strokeStyle = colors.accent
      for (const pts of paths) {
        ctx.beginPath()
        for (let i = 0; i < k; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(pts[2 * i]!), Y(pts[2 * i + 1]!))
        ctx.stroke()
      }
      ctx.fillStyle = colors.series[1]!
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, 4, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
