import type { ThumbFactory } from '@/sims/registry'
import { fieldLine, type Conductor } from '@/physics/biot'

/** Field lines through a pair of Helmholtz coils, with dashes drifting along B. */
export const createThumb: ThumbFactory = () => {
  const R = 1.3
  const cs: Conductor[] = [
    { kind: 'loop', cx: -R / 2, cy: 0, R, I: 1 },
    { kind: 'loop', cx: R / 2, cy: 0, R, I: 1 },
  ]
  const box: [number, number, number, number] = [-4, 4, -2.5, 2.5]
  const lines: number[][] = []
  for (let k = 1; k <= 9; k++) lines.push(fieldLine(cs, 0, -R + (2 * R * k) / 10, box, 0.04, 900))
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w / 8, h / 5)
      const X = (x: number) => w / 2 + x * s
      const Y = (y: number) => h / 2 - y * s
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 1.3
      ctx.setLineDash([6, 6])
      ctx.lineDashOffset = -t * 14
      for (const l of lines) {
        ctx.beginPath()
        for (let i = 0; i < l.length; i += 2) {
          if (i === 0) ctx.moveTo(X(l[0]!), Y(l[1]!))
          else ctx.lineTo(X(l[i]!), Y(l[i + 1]!))
        }
        ctx.stroke()
      }
      ctx.setLineDash([])
      for (const c of cs) {
        if (c.kind !== 'loop') continue
        for (const sg of [1, -1]) {
          ctx.fillStyle = colors.fg
          ctx.beginPath()
          ctx.arc(X(c.cx), Y(sg * R), 5, 0, 2 * Math.PI)
          ctx.fill()
        }
      }
    },
  }
}
