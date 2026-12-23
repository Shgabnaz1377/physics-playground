import type { ThumbFactory } from '@/sims/registry'
import { CLASSIC, LorenzCloud } from '@/physics/lorenz'
import { Trail } from '@/lib/trail'
import { fitCamera, project } from './draw'

export const createThumb: ThumbFactory = () => {
  const lead = new LorenzCloud(1, CLASSIC)
  lead.pts.set([1, 1, 20])
  const pts: [number, number, number][] = []
  for (let i = 0; i < 3000; i++) lead.step(0.01)
  // Start with a full trail so the card shows both wings at once.
  for (let i = 0; i < 2400; i++) {
    lead.step(0.004)
    if (i % 2 === 0) pts.push([lead.pts[0]!, lead.pts[1]!, lead.pts[2]!])
  }
  const trail = new Trail(1200)
  let yaw = 0.6
  return {
    step(dt) {
      const n = Math.round(dt / 0.004)
      for (let i = 0; i < n; i++) {
        lead.step(0.004)
        if (i % 2 === 0) pts.push([lead.pts[0]!, lead.pts[1]!, lead.pts[2]!])
      }
      while (pts.length > 1200) pts.shift()
      yaw += dt * 0.15
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const cam = fitCamera(w, h, 28, yaw)
      trail.clear()
      for (const [x, y, z] of pts) {
        const [sx, sy] = project(cam, x, y, z)
        trail.push(sx, sy)
      }
      trail.draw(ctx, colors.accent, (x) => x, (y) => y)
      const [hx, hy] = project(cam, lead.pts[0]!, lead.pts[1]!, lead.pts[2]!)
      ctx.fillStyle = colors.series[1]
      ctx.beginPath()
      ctx.arc(hx, hy, 3.5, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
