import type { ThumbFactory } from '@/sims/registry'
import { DIVERGING_DARK, DIVERGING_LIGHT, buildLut, lutIndex, packRgba } from '@/lib/colormap'
import { inject, ramp, stepFdtd } from '@/physics/maxwell'
import { buildScene } from './scene'

export const createThumb: ThumbFactory = () => {
  const nx = 120
  const ny = 75
  const sc = buildScene({ scene: 'array', wavelength: 9, elements: 6, spacing: 0.5, phase: 70, width: 20, index: 1.5, gap: 5 }, nx, ny, 10)
  for (const a of sc.antennas) a.x = 16
  const g = sc.grid
  const off = document.createElement('canvas')
  off.width = nx
  off.height = ny
  const octx = off.getContext('2d')!
  const img = new ImageData(nx, ny)
  const px = new Uint32Array(img.data.buffer)
  const lutLight = buildLut(DIVERGING_LIGHT)
  const lutDark = buildLut(DIVERGING_DARK)
  let acc = 0

  return {
    step(dt) {
      acc += dt * 60
      while (acc >= 1) {
        for (let k = 0; k < 3; k++) {
          const on = ramp(g.t, 20)
          for (const a of sc.antennas) inject(g, a.x, a.y, on * Math.sin(sc.omega * g.t - a.phase))
          stepFdtd(g)
        }
        acc -= 1
      }
    },
    draw(ctx, w, h, colors) {
      const lut = colors.dark ? lutDark : lutLight
      const dot = colors.dark ? packRgba(240, 240, 240) : packRgba(20, 24, 33)
      for (let i = 0; i < px.length; i++) px[i] = lut[lutIndex(g.ez[i]!, -0.5, 0.5)]!
      for (const a of sc.antennas) px[a.y * nx + a.x] = dot
      octx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(off, 0, 0, w, h)
    },
  }
}
