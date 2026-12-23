import type { ThumbFactory } from '@/sims/registry'
import { echoSequence, ensembleDetunings, runSequence, sequenceLength, NO_RELAX, type Vec3 } from '@/physics/bloch'

/** A spin echo on the Bloch sphere: the cloud fans out round the equator and comes back together. */
export const createThumb: ThumbFactory = () => {
  const n = 24
  const omega = 2 * Math.PI * 3
  const seq = echoSequence(omega, 1.2, 1.2)
  const L = sequenceLength(seq)
  const det = ensembleDetunings(n, 0, 2 * Math.PI * 0.9)
  let t = 0
  let spins: Vec3[] = Array.from({ length: n }, () => [0, 0, 1] as Vec3)
  const el = 0.38
  const az = -0.9
  const proj = (v: Vec3) => {
    const x1 = v[0] * Math.cos(az) - v[1] * Math.sin(az)
    const y1 = v[0] * Math.sin(az) + v[1] * Math.cos(az)
    return [x1, v[2] * Math.cos(el) - y1 * Math.sin(el)] as const
  }
  return {
    step(dt) {
      const h = Math.min(dt * 1.2, 0.05)
      if (t + h > L + 0.6) {
        t = 0
        spins = spins.map(() => [0, 0, 1] as Vec3)
        return
      }
      if (t < L) spins = spins.map((v, i) => runSequence(v, seq, det[i]!, NO_RELAX, t, Math.min(L, t + h)))
      t += h
    },
    draw(ctx, w, h, colors) {
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      const R = Math.min(w, h) * 0.4
      const cx = w / 2
      const cy = h / 2
      ctx.strokeStyle = colors.grid
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, 2 * Math.PI)
      ctx.stroke()
      ctx.beginPath()
      for (let i = 0; i <= 64; i++) {
        const [x, y] = proj([Math.cos((i / 64) * 2 * Math.PI), Math.sin((i / 64) * 2 * Math.PI), 0])
        if (i === 0) ctx.moveTo(cx + R * x, cy - R * y)
        else ctx.lineTo(cx + R * x, cy - R * y)
      }
      ctx.stroke()
      const m: Vec3 = [0, 0, 0]
      ctx.fillStyle = colors.series[0]
      for (const v of spins) {
        const [x, y] = proj(v)
        ctx.beginPath()
        ctx.arc(cx + R * x, cy - R * y, 2.2, 0, 2 * Math.PI)
        ctx.fill()
        for (let k = 0; k < 3; k++) m[k] += v[k]! / n
      }
      const [mx, my] = proj(m)
      ctx.strokeStyle = colors.fg
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + R * mx, cy - R * my)
      ctx.stroke()
    },
  }
}
