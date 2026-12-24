import type { ThumbFactory } from '@/sims/registry'
import { arcPoints, cycloidPoints, makeTrack, positionAt, straightPoints, travelTime, type Track } from '@/physics/brachistochrone'

/** Three beads racing from A to B: straight, arc and cycloid. */
export const createThumb: ThumbFactory = () => {
  const B = { x: 2, y: 1 }
  const tracks: Track[] = [makeTrack(straightPoints(B)), makeTrack(arcPoints(B, 200)), makeTrack(cycloidPoints(B, 200))]
  const end = Math.max(...tracks.map(travelTime)) + 0.8
  let t = 0
  return {
    step(dt) {
      t += dt * 0.5
      if (t > end) t = 0
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min((w - 24) / B.x, (h - 24) / 1.05)
      const ox = (w - s * B.x) / 2
      const oy = (h - s * 1.0) / 2
      const cols = [colors.series[1]!, colors.series[2]!, colors.accent]
      tracks.forEach((tr, j) => {
        ctx.strokeStyle = cols[j]!
        ctx.lineWidth = j === 2 ? 2.5 : 1.5
        ctx.beginPath()
        tr.pts.forEach((p, i) => (i ? ctx.lineTo(ox + p.x * s, oy + p.y * s) : ctx.moveTo(ox + p.x * s, oy + p.y * s)))
        ctx.stroke()
        const b = positionAt(tr, Math.min(t, travelTime(tr)))
        ctx.fillStyle = cols[j]!
        ctx.beginPath()
        ctx.arc(ox + b.x * s, oy + b.y * s, 5, 0, 2 * Math.PI)
        ctx.fill()
      })
    },
  }
}
