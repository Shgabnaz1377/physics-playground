import { bobPositions, type PendulumParams } from '@/physics/pendulum'

export { Trail } from '@/lib/trail'

export function drawPendulum(
  ctx: CanvasRenderingContext2D,
  p: PendulumParams,
  state: ArrayLike<number>,
  ox: number,
  oy: number,
  scale: number,
  rodColor: string,
  bobColor: string,
  alpha = 1,
): void {
  const [x1, y1, x2, y2] = bobPositions(p, state)
  const r1 = 5 + 4 * Math.cbrt(p.m1)
  const r2 = 5 + 4 * Math.cbrt(p.m2)
  ctx.globalAlpha = alpha
  ctx.strokeStyle = rodColor
  ctx.lineWidth = 2.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(ox, oy)
  ctx.lineTo(ox + x1 * scale, oy + y1 * scale)
  ctx.lineTo(ox + x2 * scale, oy + y2 * scale)
  ctx.stroke()
  ctx.fillStyle = bobColor
  ctx.beginPath()
  ctx.arc(ox + x1 * scale, oy + y1 * scale, r1, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(ox + x2 * scale, oy + y2 * scale, r2, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
}
