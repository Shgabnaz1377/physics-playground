import type { ThumbFactory } from '@/sims/registry'
import { apply, fieldAt, linear, wavePlate } from '@/physics/polarisation'

/** Linear light turned circular by a quarter-wave plate, drawn as a travelling field. */
export const createThumb: ThumbFactory = () => {
  let phase = 0
  const before = linear(0)
  const after = apply(wavePlate(Math.PI / 2, Math.PI / 4), before)
  return {
    step(dt) {
      phase += dt * 3
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const yc = h / 2
      const A = h * 0.3
      const plate = w * 0.45
      const proj = (z: number, ex: number, ey: number) => [z + ex * A * 0.5, yc - ey * A + ex * A * 0.3] as const
      ctx.strokeStyle = colors.muted
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(8, yc)
      ctx.lineTo(w - 8, yc)
      ctx.stroke()
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let z = 8; z <= w - 8; z += 2) {
        const v = z < plate ? before : after
        const [ex, ey] = fieldAt(v, phase - z * 0.09)
        const [x, y] = proj(z, ex, ey)
        if (z === 8) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      ctx.strokeStyle = colors.series[1]!
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let u = 0; u <= 40; u++) {
        const a = (u / 40) * 2 * Math.PI
        const [x, y] = proj(plate, 1.25 * Math.cos(a), 1.25 * Math.sin(a))
        if (u) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
      ctx.stroke()
    },
  }
}
