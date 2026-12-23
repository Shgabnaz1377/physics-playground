import type { ThumbFactory } from '@/sims/registry'
import { createRoad, occupancy, stepRoad } from '@/physics/traffic'

/** A space–time picture of a ring road: jams appear as stripes drifting backwards. */
export const createThumb: ThumbFactory = () => {
  const L = 160
  const T = 100
  const road = createRoad(L, 30, 5, 2)
  const occ = new Int8Array(L)
  const off = document.createElement('canvas')
  off.width = L
  off.height = T
  const octx = off.getContext('2d')!
  const row = new ImageData(L, 1)
  for (let k = 0; k < 300; k++) stepRoad(road, 0.3)
  let acc = 0
  let dark = true
  return {
    step(dt) {
      acc += dt * 20
      while (acc >= 1) {
        acc -= 1
        stepRoad(road, 0.3)
        occupancy(road, occ)
        for (let x = 0; x < L; x++) {
          const v = occ[x]!
          const t = v / 5
          const c = v < 0 ? (dark ? [18, 21, 28] : [244, 244, 240]) : t < 0.5 ? [220, 50 + 300 * t, 40] : [220 - 340 * (t - 0.5), 200, 40 + 80 * (t - 0.5)]
          row.data[4 * x] = c[0]!
          row.data[4 * x + 1] = c[1]!
          row.data[4 * x + 2] = c[2]!
          row.data[4 * x + 3] = 255
        }
        octx.drawImage(off, 0, 1)
        octx.putImageData(row, 0, 0)
      }
    },
    draw(ctx, w, h, colors) {
      dark = colors.dark
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, w, h)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(off, 0, 0, w, h)
    },
  }
}
