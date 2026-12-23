import type { ThumbFactory } from '@/sims/registry'
import { bandEnergy, bands } from '@/physics/bands'

/** Bands E(k) with the gaps shaded and a state sliding along the first band. */
export const createThumb: ThumbFactory = () => {
  const l = { V0: 30, b: 0.25 }
  const EMAX = 50
  const bs = bands(l, EMAX)
  const K = 40
  const curves = bs.map((b) => Array.from({ length: K + 1 }, (_, i) => bandEnergy(l, b, (i / K) * Math.PI)))
  let t = 0
  return {
    step(dt) {
      t += dt
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const X = (k: number) => w / 2 + (k / Math.PI) * w * 0.42
      const Y = (E: number) => h - 6 - (E / EMAX) * (h - 12)
      ctx.fillStyle = colors.grid
      for (let i = 0; i + 1 < bs.length; i++) ctx.fillRect(0, Y(bs[i + 1]!.lo), w, Y(bs[i]!.hi) - Y(bs[i + 1]!.lo))
      ctx.lineWidth = 2
      curves.forEach((c, n) => {
        ctx.strokeStyle = colors.series[n % 4]!
        ctx.beginPath()
        for (let i = -K; i <= K; i++) {
          const E = c[Math.abs(i)]!
          const x = X((i / K) * Math.PI)
          if (i === -K) ctx.moveTo(x, Y(E))
          else ctx.lineTo(x, Y(E))
        }
        ctx.stroke()
      })
      const s = Math.sin(t * 0.8)
      const i = Math.round(s * K)
      ctx.fillStyle = colors.fg
      ctx.beginPath()
      ctx.arc(X((i / K) * Math.PI), Y(curves[0]![Math.abs(i)]!), 4, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
