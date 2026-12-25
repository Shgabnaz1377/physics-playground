/** Draws centred text at x, moved sideways just enough to stay inside [0, width]. */
export function fillTextCentredInside(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number) {
  const half = c.measureText(text).width / 2
  const align = c.textAlign
  c.textAlign = 'center'
  c.fillText(text, Math.min(Math.max(x, half + 2), width - half - 2), y)
  c.textAlign = align
}
