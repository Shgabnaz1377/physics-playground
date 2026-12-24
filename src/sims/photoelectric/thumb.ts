import type { ThumbFactory } from '@/sims/registry'

/** Photons striking a plate and knocking out electrons that fly to the collector. */
export const createThumb: ThumbFactory = () => {
  let t = 0
  const e = Array.from({ length: 14 }, (_, i) => ({ y: 0.15 + (0.7 * ((i * 37) % 14)) / 14, s: 0.6 + ((i * 53) % 10) / 10, p: i / 14 }))
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const x0 = w * 0.18
      const x1 = w * 0.86
      ctx.fillStyle = colors.muted
      ctx.fillRect(x0 - 6, h * 0.1, 6, h * 0.8)
      ctx.fillRect(x1, h * 0.1, 6, h * 0.8)
      // Photons: violet wiggles falling onto the emitter.
      ctx.strokeStyle = '#8f6bff'
      ctx.lineWidth = 1.5
      for (let k = 0; k < 4; k++) {
        const f = (t * 0.8 + k / 4) % 1
        const sx = 4 + f * (x0 - 10)
        const sy = 6 + f * h * 0.45 + k * 6
        ctx.beginPath()
        for (let i = 0; i <= 12; i++) {
          const u = i / 12
          const px = sx - 14 * u
          const py = sy - 10 * u + 3 * Math.sin(u * 12)
          if (i) ctx.lineTo(px, py)
          else ctx.moveTo(px, py)
        }
        ctx.stroke()
      }
      ctx.fillStyle = colors.accent
      for (const q of e) {
        const f = (t * 0.5 * q.s + q.p) % 1
        ctx.beginPath()
        ctx.arc(x0 + f * (x1 - x0), h * q.y, 2.5, 0, 2 * Math.PI)
        ctx.fill()
      }
    },
  }
}
