import type { ThumbFactory } from '@/sims/registry'
import { advance, lagrangePoints, type Body } from '@/physics/lagrange'

/** A tadpole round L4 and a horseshoe through L3, in the rotating frame. */
export const createThumb: ThumbFactory = () => {
  const mu = 0.001
  const L = lagrangePoints(mu)
  // Orbits are traced a little each frame, so the gallery never pays for them all at once.
  const orbit = (b: Body, T: number, n: number) => ({ b, h: T / n, n, pts: [] as number[] })
  const grow = (o: ReturnType<typeof orbit>, k: number) => {
    for (let i = 0; i < k && o.pts.length < 2 * o.n; i++) {
      advance(mu, o.b, o.h, 0.15)
      o.pts.push(o.b.x, o.b.y)
    }
  }
  const [x4, y4] = L[3]!
  const r4 = Math.hypot(x4, y4)
  const tadO = orbit({ x: (x4 * (r4 + 0.004)) / r4, y: (y4 * (r4 + 0.004)) / r4, vx: 0, vy: 0 }, 150, 300)
  const horseO = orbit({ x: L[2]![0] - 0.0007, y: 0, vx: 0, vy: 0 }, 900, 600)
  let t = 0
  return {
    step(dt) {
      t += dt
      grow(tadO, 10)
      grow(horseO, 20)
    },
    draw(ctx, w, h, colors) {
      const tad = tadO.pts
      const horse = horseO.pts
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h) * 0.42
      const X = (x: number) => w / 2 + x * s
      const Y = (y: number) => h / 2 - y * s
      const line = (pts: number[], col: string) => {
        ctx.strokeStyle = col
        ctx.lineWidth = 1.5
        ctx.beginPath()
        for (let i = 0; i < pts.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(pts[i]!), Y(pts[i + 1]!))
        ctx.stroke()
      }
      line(horse, colors.series[1]!)
      line(tad, colors.accent)
      const dot = (pts: number[], k: number, col: string) => {
        if (pts.length < 2) return
        const i = 2 * (Math.floor(k) % (pts.length / 2))
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.arc(X(pts[i]!), Y(pts[i + 1]!), 3, 0, 2 * Math.PI)
        ctx.fill()
      }
      dot(tad, t * 30, colors.fg)
      dot(horse, t * 40, colors.fg)
      ctx.fillStyle = '#f5c542'
      ctx.beginPath()
      ctx.arc(X(-mu), Y(0), 6, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillStyle = colors.series[2]!
      ctx.beginPath()
      ctx.arc(X(1 - mu), Y(0), 3.5, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
