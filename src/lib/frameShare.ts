/**
 * One requestAnimationFrame loop shared by many small animations (the gallery's
 * thumbnails). Each frame it runs them in turn until a time budget is spent;
 * the rest go first next frame. So a page with a dozen animated cards never
 * makes one long frame, even on a slow phone, and each card just updates a
 * little less often there.
 */
type Tick = (now: number) => void

const ticks: Tick[] = []
let raf = 0
let cursor = 0
const BUDGET_MS = 8

function frame(now: number) {
  raf = 0
  const n = ticks.length
  if (!n) return
  const t0 = performance.now()
  let ran = 0
  while (ran < n) {
    if (cursor >= ticks.length) cursor = 0
    const tick = ticks[cursor++]
    tick?.(now)
    ran++
    if (performance.now() - t0 > BUDGET_MS) break
  }
  if (ticks.length) raf = requestAnimationFrame(frame)
}

/** Start calling `tick` every frame (or as often as the budget allows). Returns a stop function. */
export function shareFrames(tick: Tick): () => void {
  ticks.push(tick)
  if (!raf) raf = requestAnimationFrame(frame)
  return () => {
    const i = ticks.indexOf(tick)
    if (i >= 0) {
      ticks.splice(i, 1)
      if (cursor > i) cursor--
    }
    if (!ticks.length && raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
}
