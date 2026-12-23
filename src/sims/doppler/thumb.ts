import type { ThumbFactory } from '@/sims/registry'

/** Wavefronts from a source moving at M = 0.6, wrapping around. */
export const createThumb: ThumbFactory = () => {
  const M = 0.6
  const f = 1.2
  const L = 7
  let t = 0
  return {
    step(dt) {
      t = (t + dt * 3) % ((2 * L) / M)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w / 10, h / 6)
      const X = (x: number) => w / 2 + x * s
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 1.5
      const n = Math.floor(t * f)
      for (let k = Math.max(0, n - 14); k <= n; k++) {
        const te = k / f
        const r = t - te
        ctx.globalAlpha = Math.max(0.1, 1 - r / 9)
        ctx.beginPath()
        ctx.arc(X(-L + M * te), h / 2, r * s, 0, 2 * Math.PI)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = colors.series[1]
      ctx.beginPath()
      ctx.arc(X(-L + M * t), h / 2, 5, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
