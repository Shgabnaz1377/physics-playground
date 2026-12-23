import type { ThumbFactory } from '@/sims/registry'
import { borisStep, type Fields, type Particle } from '@/physics/lorentz'

export const createThumb: ThumbFactory = () => {
  const f: Fields = { Ex: 0.35, Ey: 0, Bz: 1 }
  const ps: Particle[] = [
    { x: -3, y: 2, vx: 1.2, vy: 0, qm: 1 },
    { x: 3, y: 2, vx: 1.2, vy: 0, qm: -4 },
  ]
  const trails: number[][] = ps.map(() => [])
  return {
    step(dt) {
      const n = Math.round((dt * 3) / 0.01)
      for (let i = 0; i < n; i++) for (const p of ps) borisStep(p, f, 0.01)
      ps.forEach((p, k) => {
        if (p.y < -4) p.y += 8
        const t = trails[k]!
        t.push(p.x, p.y)
        if (t.length > 600) t.splice(0, t.length - 600)
      })
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w / 10, h / 8)
      ctx.fillStyle = colors.grid
      for (let gx = -5; gx <= 5; gx++) for (let gy = -4; gy <= 4; gy++) ctx.fillRect(w / 2 + gx * s - 1, h / 2 + gy * s - 1, 2, 2)
      trails.forEach((t, k) => {
        ctx.strokeStyle = colors.series[k === 0 ? 1 : 0]
        ctx.lineWidth = 1.5
        ctx.beginPath()
        for (let i = 0; i < t.length; i += 2) {
          const x = w / 2 + t[i]! * s
          const y = h / 2 + t[i + 1]! * s
          if (i && Math.abs(t[i + 1]! - t[i - 1]!) > 2) ctx.moveTo(x, y)
          else ctx[i ? 'lineTo' : 'moveTo'](x, y)
        }
        ctx.stroke()
      })
    },
  }
}
