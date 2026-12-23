import type { ThumbFactory } from '@/sims/registry'
import {
  CrankNicolson,
  buildPotential,
  createGrid,
  setAbsorbingEdges,
  setGaussian,
  setPotential,
  snapToGrid,
} from '@/physics/quantum'
import { drawWave, type WaveView } from './draw'

export const createThumb: ThumbFactory = () => {
  const dx = 0.1
  const g = createGrid(1400, dx)
  const L = (g.n - 1) * dx
  const xc = L / 2
  const pot = snapToGrid(buildPotential('barrier', xc, 1, 1.2, 0), dx)
  setPotential(g, pot)
  setAbsorbingEdges(g, 15, 0.5)
  const sigma = 4
  const k0 = 1.3
  const cn = new CrankNicolson(g, 0.05)
  let peak = 1
  function launch() {
    setGaussian(g, xc - 28, sigma, k0)
    cn.resetCounters()
    peak = 0
    for (let i = 0; i < g.n; i++) peak = Math.max(peak, g.re[i]! ** 2 + g.im[i]! ** 2)
  }
  launch()
  const view: WaveView = {
    x0: xc - 48,
    x1: xc + 48,
    eMin: -0.1,
    eMax: 1.6,
    E: (k0 * k0) / 2,
    densityScale: peak * 1.1,
    absorb: 15,
    length: L,
  }
  return {
    step(dt) {
      const n = Math.round(dt / 0.05) * 6
      for (let i = 0; i < n; i++) cn.step()
      if (cn.time > 75) launch()
    },
    draw(ctx, w, h, colors) {
      drawWave(ctx, w, h, g, pot, view, colors, 'phase', false)
    },
  }
}
