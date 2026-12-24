import type { ThumbFactory } from '@/sims/registry'
import { equilibriumPressure, phaseCurves, pressure } from '@/physics/vdw'

/** A few van der Waals isotherms over the coexistence dome, with a point sliding along one. */
export const createThumb: ThumbFactory = () => {
  const { binodal } = phaseCurves(0.7, 24)
  const ts = [0.8, 0.9, 1, 1.1]
  let phase = 0
  return {
    step(dt) {
      phase += dt * 0.5
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const L0 = Math.log(0.45)
      const L1 = Math.log(6)
      const X = (v: number) => 8 + ((Math.log(v) - L0) / (L1 - L0)) * (w - 16)
      const Y = (p: number) => h - 8 - (p / 1.8) * (h - 16)
      ctx.fillStyle = colors.dark ? 'rgba(120,170,255,0.12)' : 'rgba(40,90,200,0.1)'
      ctx.beginPath()
      binodal.forEach((b, i) => (i ? ctx.lineTo(X(b.vl), Y(b.p)) : ctx.moveTo(X(b.vl), Y(b.p))))
      for (let i = binodal.length - 1; i >= 0; i--) ctx.lineTo(X(binodal[i]!.vg), Y(binodal[i]!.p))
      ctx.fill()
      ts.forEach((t) => {
        ctx.strokeStyle = t === 0.9 ? colors.accent : colors.muted
        ctx.lineWidth = t === 0.9 ? 2 : 1
        ctx.beginPath()
        for (let i = 0; i <= 80; i++) {
          const v = Math.exp(L0 + ((L1 - L0) * i) / 80)
          const y = Y(Math.min(2, t === 0.9 ? equilibriumPressure(v, t) : pressure(v, t)))
          if (i) ctx.lineTo(X(v), y)
          else ctx.moveTo(X(v), y)
        }
        ctx.stroke()
      })
      const v = Math.exp(Math.log(0.55) + (Math.log(4) - Math.log(0.55)) * (0.5 + 0.5 * Math.sin(phase)))
      ctx.fillStyle = colors.series[1]!
      ctx.beginPath()
      ctx.arc(X(v), Y(equilibriumPressure(v, 0.9)), 4.5, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
