import type { ThumbFactory } from '@/sims/registry'
import { step, type State } from '@/physics/rigid'
import { drawBody } from './render'
import { initialState, shapeBody } from './shapes'

/** The T-handle flipping over as it spins about its intermediate axis. */
export const createThumb: ThumbFactory = () => {
  const body = shapeBody('tbar')
  let s: State = initialState(body, 1, 5, 0.01)
  let t = 0
  return {
    step(dt) {
      t += dt
      if (t > 20) {
        t = 0
        s = initialState(body, 1, 5, 0.01)
      }
      const n = Math.ceil(dt / 0.004)
      for (let i = 0; i < n; i++) s = step(body.I, s, dt / n)
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      drawBody(ctx, body, s.q, { az: 0.6, el: 0.35 }, Math.min(w, h) * 0.24, w / 2, h / 2 + h * 0.05, 1, {
        plus: colors.accent,
        minus: colors.series[1],
        side: colors.dark ? '#8a93a6' : '#b8c0cc',
        edge: colors.bg,
      })
    },
  }
}
