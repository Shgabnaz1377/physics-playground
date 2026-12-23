import type { ThumbFactory } from '@/sims/registry'
import { mulberry32 } from '@/lib/random'
import { measurePair } from '@/physics/bell'

/** Entangled pairs flying from a source to two detectors that flash their results. */
export const createThumb: ThumbFactory = () => {
  const rnd = mulberry32(3)
  const pairs: { t: number; A: number; B: number }[] = []
  let acc = 0
  let lastA = 0
  let lastB = 0
  let flash = 0
  return {
    step(dt) {
      acc += dt * 2.5
      if (acc >= 1) {
        acc -= 1
        const o = measurePair('quantum', 0, Math.PI / 4, rnd)
        pairs.push({ t: 0, A: o.A, B: o.B })
      }
      for (const p of pairs) p.t += dt * 1.2
      while (pairs.length && pairs[0]!.t >= 1) {
        const p = pairs.shift()!
        lastA = p.A
        lastB = p.B
        flash = 1
      }
      flash = Math.max(0, flash - dt * 2)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const cy = h / 2
      const xl = w * 0.14
      const xr = w * 0.86
      ctx.strokeStyle = colors.grid
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(xl, cy)
      ctx.lineTo(xr, cy)
      ctx.stroke()
      ctx.fillStyle = colors.accent
      for (const p of pairs) {
        const d = p.t * (w / 2 - xl)
        for (const s of [-1, 1]) {
          ctx.beginPath()
          ctx.arc(w / 2 + s * d, cy, 4, 0, 2 * Math.PI)
          ctx.fill()
        }
      }
      ctx.fillStyle = colors.fg
      ctx.beginPath()
      ctx.arc(w / 2, cy, 7, 0, 2 * Math.PI)
      ctx.fill()
      for (const [x, v] of [
        [xl, lastA],
        [xr, lastB],
      ] as const) {
        ctx.fillStyle = v > 0 ? colors.series[0] : colors.series[1]
        ctx.globalAlpha = 0.25 + 0.75 * flash
        ctx.beginPath()
        ctx.arc(x, cy, Math.min(w, h) * 0.13, 0, 2 * Math.PI)
        ctx.fill()
        ctx.globalAlpha = 1
      }
    },
  }
}
