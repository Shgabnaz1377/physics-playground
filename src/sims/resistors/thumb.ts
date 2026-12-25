import type { ThumbFactory } from '@/sims/registry'
import { createGrid, solve } from '@/physics/resistors'

/** Current spreading through a grid of resistors from one node to another. */
export const createThumb: ThumbFactory = () => {
  const n = 9
  const g = createGrid(n, 0, 1)
  const A = 4 * n + 2
  const B = 4 * n + 6
  const { V, R } = solve(g, A, B)
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h) / (n + 1)
      const ox = (w - s * (n - 1)) / 2
      const oy = (h - s * (n - 1)) / 2
      ctx.lineDashOffset = -t * 20
      ctx.setLineDash([3, 5])
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const i = y * n + x
          for (const [j, dx, dy] of [
            [i + 1, 1, 0],
            [i + n, 0, 1],
          ] as const) {
            if ((dx && x === n - 1) || (dy && y === n - 1)) continue
            const I = V[i]! - V[j]!
            ctx.strokeStyle = colors.accent
            ctx.globalAlpha = Math.min(1, 0.15 + (2 * Math.abs(I)) / R)
            ctx.lineWidth = 2
            ctx.beginPath()
            const [ax, ay, bx, by] = I >= 0 ? [x, y, x + dx, y + dy] : [x + dx, y + dy, x, y]
            ctx.moveTo(ox + ax * s, oy + ay * s)
            ctx.lineTo(ox + bx * s, oy + by * s)
            ctx.stroke()
          }
        }
      ctx.globalAlpha = 1
      ctx.setLineDash([])
    },
  }
}
