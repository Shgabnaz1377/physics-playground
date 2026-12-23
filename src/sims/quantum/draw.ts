import type { CanvasColors } from '@/composables/useTheme'
import type { Piecewise, QuantumGrid } from '@/physics/quantum'

export interface WaveView {
  /** Visible x range in model units. */
  x0: number
  x1: number
  /** Energy range mapped to the vertical axis. */
  eMin: number
  eMax: number
  /** Packet energy; |ψ|² is drawn with its zero on this line. */
  E: number
  /** Probability density that reaches the top margin. */
  densityScale: number
  /** Width of the absorbing layer at each end, shaded. */
  absorb: number
  length: number
}

/** 256 colours around the hue wheel, for colouring |ψ|² by the phase arg ψ. */
function phaseLut(dark: boolean): string[] {
  const l = dark ? 62 : 48
  return Array.from({ length: 256 }, (_, i) => `hsl(${(i / 256) * 360} 80% ${l}%)`)
}
let lutCache: { dark: boolean; lut: string[] } | null = null
export function lut(dark: boolean): string[] {
  if (!lutCache || lutCache.dark !== dark) lutCache = { dark, lut: phaseLut(dark) }
  return lutCache.lut
}

export function drawWave(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  g: QuantumGrid,
  pot: Piecewise,
  view: WaveView,
  colors: CanvasColors,
  mode: 'phase' | 'parts',
  labels = true,
): void {
  const top = 12
  const bottom = h - 10
  const X = (x: number) => ((x - view.x0) / (view.x1 - view.x0)) * w
  const Y = (e: number) => bottom - ((e - view.eMin) / (view.eMax - view.eMin)) * (bottom - h * 0.42)
  const yE = Y(view.E)
  const dScale = (yE - top) / view.densityScale

  ctx.fillStyle = colors.bg
  ctx.fillRect(0, 0, w, h)

  // Absorbing layers.
  ctx.fillStyle = colors.grid
  ctx.globalAlpha = 0.45
  ctx.fillRect(0, 0, X(view.absorb), h)
  ctx.fillRect(X(view.length - view.absorb), 0, w - X(view.length - view.absorb), h)
  ctx.globalAlpha = 1

  // Potential, filled down to the bottom.
  const xs = [view.x0, ...pot.edges, view.x1]
  ctx.beginPath()
  ctx.moveTo(0, bottom + 10)
  for (let r = 0; r < pot.values.length; r++) {
    const y = Y(pot.values[r]!)
    ctx.lineTo(X(xs[r]!), y)
    ctx.lineTo(X(xs[r + 1]!), y)
  }
  ctx.lineTo(w, bottom + 10)
  ctx.closePath()
  ctx.fillStyle = colors.grid
  ctx.fill()
  ctx.strokeStyle = colors.muted
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Energy line.
  ctx.setLineDash([5, 5])
  ctx.strokeStyle = colors.muted
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, Math.round(yE) + 0.5)
  ctx.lineTo(w, Math.round(yE) + 0.5)
  ctx.stroke()
  ctx.setLineDash([])

  const i0 = Math.max(0, Math.floor(view.x0 / g.dx))
  const i1 = Math.min(g.n - 1, Math.ceil(view.x1 / g.dx))
  const perPx = (i1 - i0) / w

  if (mode === 'phase') {
    const hues = lut(colors.dark)
    for (let px = 0; px < w; px++) {
      // Use the densest grid point under this pixel column so narrow peaks are not missed.
      const a = i0 + Math.floor(px * perPx)
      const b = Math.max(a + 1, i0 + Math.floor((px + 1) * perPx))
      let best = a
      let bestP = -1
      for (let i = a; i < b && i < g.n; i++) {
        const p = g.re[i]! * g.re[i]! + g.im[i]! * g.im[i]!
        if (p > bestP) {
          bestP = p
          best = i
        }
      }
      const hgt = bestP * dScale
      if (hgt < 0.3) continue
      const phase = Math.atan2(g.im[best]!, g.re[best]!)
      ctx.fillStyle = hues[(Math.floor(((phase + Math.PI) / (2 * Math.PI)) * 256) & 255)]!
      ctx.fillRect(px, yE - hgt, 1, hgt)
    }
  } else {
    const amp = Math.sqrt(view.densityScale)
    const aScale = ((yE - top) * 0.95) / amp
    const line = (arr: Float64Array, color: string) => {
      ctx.strokeStyle = color
      ctx.lineWidth = 1.3
      ctx.beginPath()
      for (let px = 0; px <= w; px++) {
        const i = Math.min(g.n - 1, i0 + Math.round(px * perPx))
        const y = yE - arr[i]! * aScale
        if (px) ctx.lineTo(px, y)
        else ctx.moveTo(px, y)
      }
      ctx.stroke()
    }
    line(g.re, colors.series[0])
    line(g.im, colors.series[2])
  }

  // |ψ|² outline on top in both modes.
  ctx.strokeStyle = colors.fg
  ctx.lineWidth = 1.2
  ctx.beginPath()
  for (let px = 0; px <= w; px++) {
    const i = Math.min(g.n - 1, i0 + Math.round(px * perPx))
    const y = yE - (g.re[i]! * g.re[i]! + g.im[i]! * g.im[i]!) * dScale
    if (px) ctx.lineTo(px, y)
    else ctx.moveTo(px, y)
  }
  ctx.stroke()

  if (labels) {
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif'
    ctx.fillStyle = colors.muted
    ctx.textBaseline = 'bottom'
    ctx.textAlign = 'right'
    ctx.fillText('packet energy E', w - 8, yE - 3)
    if (X(view.absorb) > 60) {
      ctx.textAlign = 'left'
      ctx.fillText('absorbing layer', 6, h - 4)
    }
    const vmax = Math.max(...pot.values)
    const vmin = Math.min(...pot.values)
    const vLabel = vmax > 0 ? vmax : vmin
    const r = pot.values.indexOf(vLabel)
    if (vLabel !== 0 && r >= 0) {
      // Beside the right edge of the potential, below the energy line, away from the packet.
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      const xr = Math.min(X(xs[xs.length - 2]!) + 6, w - 70)
      ctx.fillText(`V₀ = ${Math.abs(vLabel).toFixed(2)}`, xr, Math.max(Y(vLabel), yE) + 6)
    }
  }
}
