import type { ThumbFactory } from '@/sims/registry'

/** A magnet falling through a coil, with the voltage trace it makes. */
export const createThumb: ThumbFactory = () => {
  let t = 0
  return {
    step(dt) {
      t = (t + dt * 0.5) % 1.6
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const cx = w * 0.28
      const zc = h * 0.55
      // Magnet position: free fall from the top, through the coil.
      const y = h * 0.05 + Math.min(1.2, t) ** 2 * h * 0.7
      const coilH = h * 0.22
      ctx.strokeStyle = colors.series[1]
      ctx.lineWidth = 2
      for (let k = 0; k < 9; k++) {
        const yy = zc - coilH / 2 + (k * coilH) / 8
        ctx.beginPath()
        ctx.ellipse(cx, yy, w * 0.09, h * 0.025, 0, 0, 2 * Math.PI)
        ctx.stroke()
      }
      ctx.fillStyle = '#d9483b'
      ctx.fillRect(cx - w * 0.035, y - h * 0.08, w * 0.07, h * 0.08)
      ctx.fillStyle = '#3b6fd9'
      ctx.fillRect(cx - w * 0.035, y, w * 0.07, h * 0.08)
      // The voltage trace: dΦ/dt for a dipole, drawn up to the current time.
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      const x0 = w * 0.48
      const pw = w * 0.48
      for (let i = 0; i <= 120; i++) {
        const tt = (i / 120) * 1.6
        if (tt > t) break
        const yy = h * 0.05 + Math.min(1.2, tt) ** 2 * h * 0.7
        const v = 2 * Math.min(1.2, tt)
        const z = (yy - zc) / (h * 0.12)
        const e = (-v * z) / (1 + z * z) ** 2.5
        const px = x0 + (i / 120) * pw
        const py = h / 2 - e * h * 0.12
        if (i) ctx.lineTo(px, py)
        else ctx.moveTo(px, py)
      }
      ctx.stroke()
      ctx.strokeStyle = colors.grid
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x0, h / 2)
      ctx.lineTo(x0 + pw, h / 2)
      ctx.stroke()
    },
  }
}
