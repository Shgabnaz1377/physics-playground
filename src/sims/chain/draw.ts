import type { Chain } from '@/physics/chain'
import type { CanvasColors } from '@/composables/useTheme'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** Horizontal position of mass j (0 = left wall, n+1 = right wall). */
export function massX(box: Box, n: number, j: number): number {
  return box.x + (box.w * j) / (n + 1)
}

/** Draw the chain with displacements shown sideways (vertically), springs as lines. */
export function drawChain(c: CanvasRenderingContext2D, box: Box, chain: Chain, scale: number, col: CanvasColors, highlight = -1) {
  const n = chain.n
  const mid = box.y + box.h / 2
  const py = (j: number) => mid - (j >= 1 && j <= n ? chain.x[j - 1]! : 0) * scale

  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(box.x, mid)
  c.lineTo(box.x + box.w, mid)
  c.stroke()

  // Walls.
  c.fillStyle = col.muted
  c.fillRect(box.x - 4, mid - 18, 4, 36)
  c.fillRect(box.x + box.w, mid - 18, 4, 36)

  c.strokeStyle = col.fg
  c.globalAlpha = 0.6
  c.lineWidth = 1.5
  c.beginPath()
  for (let j = 0; j <= n + 1; j++) {
    const x = massX(box, n, j)
    if (j) c.lineTo(x, py(j))
    else c.moveTo(x, py(j))
  }
  c.stroke()
  c.globalAlpha = 1

  const r = Math.max(2, Math.min(6, box.w / (n + 1) / 3))
  for (let j = 1; j <= n; j++) {
    c.fillStyle = j === highlight ? col.series[1] : col.accent
    c.beginPath()
    c.arc(massX(box, n, j), py(j), r, 0, 2 * Math.PI)
    c.fill()
  }
}

/** Bar chart of the share of energy in each normal mode. */
export function drawModeBars(c: CanvasRenderingContext2D, box: Box, shares: Float64Array, col: CanvasColors) {
  const n = shares.length
  const bw = box.w / n
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(box.x, box.y + box.h)
  c.lineTo(box.x + box.w, box.y + box.h)
  c.stroke()
  for (let k = 0; k < n; k++) {
    const hgt = Math.min(1, shares[k]!) * box.h
    c.fillStyle = col.series[Math.min(k, 3)]!
    c.fillRect(box.x + k * bw + bw * 0.15, box.y + box.h - hgt, Math.max(1, bw * 0.7), hgt)
  }
}
