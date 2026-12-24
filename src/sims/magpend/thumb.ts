import type { ThumbFactory } from '@/sims/registry'
import { magnets, step, type State } from '@/physics/magpend'

const BASIN = ['#e4572e', '#2a9d8f', '#e9c46a']

/** A bob swinging among three magnets, leaving a looping trail. */
export const createThumb: ThumbFactory = () => {
  const P = { n: 3, k: 0.5, gamma: 0.12, h: 0.25 }
  const M = magnets(3)
  let s: State = { x: 1.7, y: -1.3, vx: 0, vy: 0 }
  let trail: [number, number][] = []
  let t = 0
  return {
    step(dt) {
      for (let i = 0; i < 12; i++) {
        step(s, dt / 4, P, M)
        if (i % 3 === 0) trail.push([s.x, s.y])
      }
      t += dt
      if (trail.length > 600) trail.shift()
      if (t > 22) {
        t = 0
        const a = Math.random() * 2 * Math.PI
        s = { x: 2 * Math.cos(a), y: 2 * Math.sin(a), vx: 0, vy: 0 }
        trail = []
      }
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const sc = Math.min(w, h) / 5
      const X = (x: number) => w / 2 + x * sc
      const Y = (y: number) => h / 2 - y * sc
      ctx.strokeStyle = colors.accent
      ctx.lineWidth = 1.3
      ctx.beginPath()
      trail.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))))
      ctx.stroke()
      M.forEach(([x, y], i) => {
        ctx.fillStyle = BASIN[i]!
        ctx.beginPath()
        ctx.arc(X(x), Y(y), 6, 0, 2 * Math.PI)
        ctx.fill()
      })
      ctx.fillStyle = colors.fg
      ctx.beginPath()
      ctx.arc(X(s.x), Y(s.y), 4, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
