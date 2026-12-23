import { rotate, type Body, type Quat, type Vec3 } from '@/physics/rigid'
import { hexToRgb } from '@/lib/colormap'

export interface View {
  az: number
  el: number
}

/** Lab vector (z up) to camera coordinates: [right, up, towards the viewer]. */
export function toCamera(v: Vec3, view: View): Vec3 {
  const ca = Math.cos(view.az)
  const sa = Math.sin(view.az)
  const ce = Math.cos(view.el)
  const se = Math.sin(view.el)
  return [
    -sa * v[0] + ca * v[1],
    -se * ca * v[0] - se * sa * v[1] + ce * v[2],
    ce * ca * v[0] + ce * sa * v[1] + se * v[2],
  ]
}

const LIGHT: Vec3 = (() => {
  const l: Vec3 = [-0.4, 0.7, 0.6]
  const n = Math.hypot(...l)
  return [l[0] / n, l[1] / n, l[2] / n]
})()

/**
 * Draw the body with simple flat shading. Faces whose normal lies along `axis` are coloured to tell
 * its two ends apart; the rest are neutral.
 */
export function drawBody(
  ctx: CanvasRenderingContext2D,
  body: Body,
  q: Quat,
  view: View,
  scale: number,
  cx: number,
  cy: number,
  axis: number,
  colours: { plus: string; minus: string; side: string; edge: string },
): void {
  const faces: { pts: [number, number][]; depth: number; fill: string }[] = []
  const rgb = { plus: hexToRgb(colours.plus), minus: hexToRgb(colours.minus), side: hexToRgb(colours.side) }
  for (const part of body.parts) {
    const h = [part.s[0] / 2, part.s[1] / 2, part.s[2] / 2]
    for (let a = 0; a < 3; a++) {
      for (const sgn of [-1, 1]) {
        const nBody: Vec3 = [0, 0, 0]
        nBody[a] = sgn
        const n = toCamera(rotate(q, nBody), view)
        if (n[2] <= 1e-6) continue
        const b = (a + 1) % 3
        const c = (a + 2) % 3
        const corners: [number, number][] = []
        let depth = 0
        for (const [u, v] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const) {
          const p: Vec3 = [part.c[0], part.c[1], part.c[2]]
          p[a] += sgn * h[a]!
          p[b] += u * h[b]!
          p[c] += v * h[c]!
          const w = toCamera(rotate(q, p), view)
          corners.push([cx + w[0] * scale, cy - w[1] * scale])
          depth += w[2]
        }
        const shade = 0.5 + 0.5 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])
        const base = a === axis ? (sgn > 0 ? rgb.plus : rgb.minus) : rgb.side
        faces.push({
          pts: corners,
          depth: depth / 4,
          fill: `rgb(${Math.round(base[0] * shade)},${Math.round(base[1] * shade)},${Math.round(base[2] * shade)})`,
        })
      }
    }
  }
  faces.sort((x, y) => x.depth - y.depth)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1
  ctx.strokeStyle = colours.edge
  for (const f of faces) {
    ctx.beginPath()
    f.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fillStyle = f.fill
    ctx.fill()
    ctx.stroke()
  }
}
