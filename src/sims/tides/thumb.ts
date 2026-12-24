import type { ThumbFactory } from '@/sims/registry'

/** The Earth turning inside its stretched ocean as the Moon goes round. */
export const createThumb: ThumbFactory = () => {
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const cx = w * 0.42
      const cy = h / 2
      const R = Math.min(w, h) * 0.26
      const m = t * 0.25
      ctx.fillStyle = 'rgba(70, 140, 230, 0.55)'
      ctx.beginPath()
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * 2 * Math.PI
        const c = Math.cos(a - m)
        const r = R * (1.08 + 0.22 * ((3 * c * c - 1) / 2))
        const x = cx + r * Math.cos(a)
        const y = cy - r * Math.sin(a)
        if (i) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
      ctx.fill()
      ctx.fillStyle = colors.dark ? '#3d6b45' : '#5b8f60'
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, 2 * Math.PI)
      ctx.fill()
      const town = t * 2
      ctx.fillStyle = colors.fg
      ctx.beginPath()
      ctx.arc(cx + R * Math.cos(town), cy - R * Math.sin(town), 3, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillStyle = '#c9c9c9'
      ctx.beginPath()
      ctx.arc(cx + R * 2.4 * Math.cos(m), cy - R * 1.6 * Math.sin(m), R * 0.27, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
