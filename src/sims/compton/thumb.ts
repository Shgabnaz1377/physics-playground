import type { ThumbFactory } from '@/sims/registry'
import { sampleAngle, scatteredEnergy } from '@/physics/compton'
import { mulberry32 } from '@/lib/random'

/** Photons scattering off a dot, coloured by the energy they keep. */
export const createThumb: ThumbFactory = () => {
  const rnd = mulberry32(3)
  const E = 662
  let flying: { th: number; s: number; r: number; k: number }[] = []
  let due = 0
  return {
    step(dt) {
      due += dt * 14
      while (due >= 1) {
        due -= 1
        const th = sampleAngle(E, rnd)
        flying.push({ th, s: rnd() < 0.5 ? 1 : -1, r: 0, k: scatteredEnergy(E, th) / E })
      }
      for (const f of flying) f.r += dt * 0.6
      flying = flying.filter((f) => f.r < 1.2)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const cx = w * 0.45
      const cy = h / 2
      const R = Math.max(w, h)
      ctx.strokeStyle = colors.muted
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, cy)
      ctx.lineTo(cx, cy)
      ctx.stroke()
      for (const f of flying) {
        ctx.fillStyle = `hsl(${30 + 170 * f.k}, 80%, 55%)`
        ctx.beginPath()
        ctx.arc(cx + f.r * R * Math.cos(f.th), cy - f.s * f.r * R * Math.sin(f.th), 3, 0, 2 * Math.PI)
        ctx.fill()
      }
      ctx.fillStyle = colors.accent
      ctx.beginPath()
      ctx.arc(cx, cy, 5, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
