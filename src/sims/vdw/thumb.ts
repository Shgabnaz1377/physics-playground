import type { ThumbFactory } from '@/sims/registry'
import { maxwell, phaseCurves, pressure } from '@/physics/vdw'

/** A few van der Waals isotherms over the coexistence dome, with a point sliding along one. */
export const createThumb: ThumbFactory = () => {
  const { binodal } = phaseCurves(0.7, 16)
  const c09 = maxwell(0.9)!
  const eq09 = (v: number) => (v > c09.vl && v < c09.vg ? c09.p : pressure(v, 0.9))
  const L0 = Math.log(0.45)
  const L1 = Math.log(6)
  // The curves never change: sample them once, in (log v, p).
  const curves = [0.8, 0.9, 1, 1.1].map((t) => ({
    t,
    pts: Array.from({ length: 81 }, (_, i) => {
      const v = Math.exp(L0 + ((L1 - L0) * i) / 80)
      return [v, Math.min(2, t === 0.9 ? eq09(v) : pressure(v, t))] as const
    }),
  }))
  let phase = 0
  return {
    step(dt) {
      phase += dt * 0.5
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const X = (v: number) => 8 + ((Math.log(v) - L0) / (L1 - L0)) * (w - 16)
      const Y = (p: number) => h - 8 - (p / 1.8) * (h - 16)
      ctx.fillStyle = colors.dark ? 'rgba(120,170,255,0.12)' : 'rgba(40,90,200,0.1)'
      ctx.beginPath()
      binodal.forEach((b, i) => (i ? ctx.lineTo(X(b.vl), Y(b.p)) : ctx.moveTo(X(b.vl), Y(b.p))))
      for (let i = binodal.length - 1; i >= 0; i--) ctx.lineTo(X(binodal[i]!.vg), Y(binodal[i]!.p))
      ctx.fill()
      for (const { t, pts } of curves) {
        ctx.strokeStyle = t === 0.9 ? colors.accent : colors.muted
        ctx.lineWidth = t === 0.9 ? 2 : 1
        ctx.beginPath()
        pts.forEach(([v, p], i) => (i ? ctx.lineTo(X(v), Y(p)) : ctx.moveTo(X(v), Y(p))))
        ctx.stroke()
      }
      const v = Math.exp(Math.log(0.55) + (Math.log(4) - Math.log(0.55)) * (0.5 + 0.5 * Math.sin(phase)))
      ctx.fillStyle = colors.series[1]!
      ctx.beginPath()
      ctx.arc(X(v), Y(eq09(v)), 4.5, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
