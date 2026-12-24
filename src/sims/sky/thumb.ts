import type { ThumbFactory } from '@/sims/registry'
import { cosAngle, skyRadiance, transmitted } from '@/physics/sky'
import { spectrumXYZ, xyzToSrgb } from '@/physics/thinfilm'

/** A sky gradient that cycles from noon to sunset, computed in a few columns per frame. */
export const createThumb: ThumbFactory = () => {
  const W = 24
  const H = 14
  const frames = [40, 15, 5, 1.5]
  const pics: Uint8ClampedArray[] = []
  const suns: string[] = []
  let k = 0
  let t = 0
  function build(el: number) {
    const px = new Uint8ClampedArray(W * H * 3)
    const vals: [number, number, number][] = []
    let max = 0
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const e = 90 * (1 - (j + 0.5) / H)
        const a = -90 + (180 * (i + 0.5)) / W
        const c = cosAngle(e, a, el, 0)
        const xyz = spectrumXYZ((l) => skyRadiance(l, e, el, c))
        vals.push(xyz)
        max = Math.max(max, xyz[1])
      }
    }
    vals.forEach((v, n) => {
      const rgb = xyzToSrgb([(v[0] / max) * 0.9, (v[1] / max) * 0.9, (v[2] / max) * 0.9])
      px[3 * n] = rgb[0] * 255
      px[3 * n + 1] = rgb[1] * 255
      px[3 * n + 2] = rgb[2] * 255
    })
    const s = spectrumXYZ((l) => transmitted(l, el))
    const rgb = xyzToSrgb([s[0] / s[1], 1, s[2] / s[1]])
    pics.push(px)
    suns.push(`rgb(${rgb.map((v) => Math.round(v * 255)).join(',')})`)
  }
  return {
    step(dt) {
      if (pics.length < frames.length) build(frames[pics.length]!)
      t += dt
      if (t > 2.5) {
        t = 0
        k = (k + 1) % frames.length
      }
    },
    draw(ctx, w, h) {
      const px = pics[Math.min(k, pics.length - 1)]
      if (!px) return
      const cw = w / W
      const ch = (h * 0.8) / H
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          const n = 3 * (j * W + i)
          ctx.fillStyle = `rgb(${px[n]},${px[n + 1]},${px[n + 2]})`
          ctx.fillRect(i * cw, j * ch, cw + 1, ch + 1)
        }
      }
      ctx.fillStyle = '#2d3a2e'
      ctx.fillRect(0, h * 0.8, w, h * 0.2)
      const el = frames[Math.min(k, pics.length - 1)]!
      ctx.fillStyle = suns[Math.min(k, suns.length - 1)]!
      ctx.beginPath()
      ctx.arc(w / 2, h * 0.8 * (1 - el / 90), 6, 0, 2 * Math.PI)
      ctx.fill()
    },
  }
}
