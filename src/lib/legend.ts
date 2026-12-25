/**
 * Title-and-legend line drawn across the top of a small plot. When it does not fit the canvas
 * width (on a phone, or with long labels) the title wraps at spaces and legend entries move to
 * further lines, so nothing runs off the edge. Lay it out first, size the plot's top padding from
 * `height`, then draw it.
 */
export interface LegendItem {
  label: string
  color: string
  /** Swatch: a short line (default) or a filled block. */
  block?: boolean
}

export interface LegendLayout {
  title: string[]
  items: Array<LegendItem & { x: number; y: number }>
  /** Extra height beyond a single line, in px. */
  extra: number
}

const LINE = 14

export function layoutLegend(
  c: CanvasRenderingContext2D,
  title: string,
  items: LegendItem[],
  left: number,
  right: number,
): LegendLayout {
  const lines: string[] = []
  for (const word of title.split(' ')) {
    const last = lines[lines.length - 1]
    if (last !== undefined && c.measureText(`${last} ${word}`).width <= right - left) {
      lines[lines.length - 1] = `${last} ${word}`
    } else lines.push(word)
  }
  let y = 10 + LINE * (lines.length - 1)
  let x = left + c.measureText(lines[lines.length - 1] ?? '').width + 14
  const placed: LegendLayout['items'] = []
  for (const it of items) {
    const wi = 14 + c.measureText(it.label).width
    if (x + wi > right && x > left) {
      x = left
      y += LINE
    }
    placed.push({ ...it, x, y })
    x += wi + 12
  }
  return { title: lines, items: placed, extra: y - 10 }
}

/** Draws a laid-out legend; expects the font to be the one it was laid out with. */
export function drawLegend(c: CanvasRenderingContext2D, l: LegendLayout, left: number, fg: string, muted: string) {
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = fg
  l.title.forEach((line, i) => c.fillText(line, left, 10 + LINE * i))
  for (const it of l.items) {
    c.fillStyle = it.color
    if (it.block) c.fillRect(it.x, it.y - 4, 10, 8)
    else c.fillRect(it.x, it.y - 3, 10, 3)
    c.fillStyle = muted
    c.fillText(it.label, it.x + 14, it.y)
  }
}
