<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { RollingSeries } from '@/lib/series'
import {
  FEIGENBAUM_DELTA,
  R_INFINITY,
  bifurcationDensity,
  feigenbaumRatios,
  logistic,
  lyapunov,
  period,
  superstableSequence,
} from '@/physics/logistic'
import { R_HI, R_LO, logisticSpecs } from './params'
import { experiments } from './experiments'

const COBWEB_STEPS = 60
const PAD = 8

const { values: p, resetParams } = useUrlParams(logisticSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => {
  diagram = null
  invalidate()
})
const { ctx, size } = useCanvas2D(canvas, () => {
  diagram = null
  invalidate()
})

// The visible r window, always ordered and at least a little wide.
const view = computed(() => {
  let lo = Math.min(p.lo, p.hi)
  let hi = Math.max(p.lo, p.hi)
  if (hi - lo < 1e-4) {
    lo = Math.max(1, lo - 5e-5)
    hi = lo + 1e-4
  }
  return { lo, hi }
})

// Cobweb state.
let x = p.x0
let acc = 0
const path: number[] = [] // x₀, x₁, … (the most recent COBWEB_STEPS + 1)
const xs = new RollingSeries(120)
const plotVersion = ref(0)
const iter = ref(0)

function restart() {
  x = p.x0
  acc = 0
  path.length = 0
  path.push(x)
  xs.clear()
  xs.push(x)
  iter.value = 0
  plotVersion.value++
  invalidate()
}

function step(dt: number) {
  acc += dt * p.speed
  const n = Math.min(Math.floor(acc), 30)
  if (n < 1) return
  acc -= n
  for (let i = 0; i < n; i++) {
    x = logistic(p.r, x)
    path.push(x)
    xs.push(x)
  }
  if (path.length > COBWEB_STEPS + 1) path.splice(0, path.length - COBWEB_STEPS - 1)
  iter.value += n
  plotVersion.value++
}

// Analysis of the current r (cheap: a few thousand iterations).
const lambda = computed(() => lyapunov(p.r, 6000, 2000))
const cycle = computed(() => period(p.r, 64, 20_000, 1e-7))
const R = superstableSequence(11)
const ratios = feigenbaumRatios(R)
const delta = ratios[ratios.length - 1]!

// Layout: the diagram with a λ(r) strip below it, and the cobweb beside it (or below on a narrow screen).
interface Layout {
  d: { x: number; y: number; w: number; h: number }
  l: { x: number; y: number; w: number; h: number }
  c: { x: number; y: number; s: number }
}
function layout(): Layout {
  const { width: w, height: h } = size
  if (w >= h * 1.15) {
    const cs = Math.min(h - 2 * PAD, w * 0.36)
    const dw = w - cs - 3 * PAD
    const dh = (h - 3 * PAD) * 0.76
    return {
      d: { x: PAD, y: PAD, w: dw, h: dh },
      l: { x: PAD, y: 2 * PAD + dh, w: dw, h: h - 3 * PAD - dh },
      c: { x: w - PAD - cs, y: (h - cs) / 2, s: cs },
    }
  }
  const cs = Math.min(w - 2 * PAD, h * 0.42)
  const rest = h - cs - 4 * PAD
  const dh = rest * 0.74
  return {
    d: { x: PAD, y: PAD, w: w - 2 * PAD, h: dh },
    l: { x: PAD, y: 2 * PAD + dh, w: w - 2 * PAD, h: rest - dh },
    c: { x: (w - cs) / 2, y: h - PAD - cs, s: cs },
  }
}

// Cached diagram image and λ curve, rebuilt when the window, size or colours change.
interface Diagram {
  key: string
  img: HTMLCanvasElement
  xMin: number
  xMax: number
  lam: Float64Array
  lamMin: number
  lamMax: number
}
let diagram: Diagram | null = null

function buildDiagram(L: Layout): Diagram {
  const { lo, hi } = view.value
  const dpr = size.dpr
  const cols = Math.max(2, Math.round(L.d.w * dpr))
  const rows = Math.max(2, Math.round(L.d.h * dpr))
  // Fit x to what the attractor visits in this window, so zooms fill the frame.
  let xMin = 1
  let xMax = 0
  for (let c = 0; c < 200; c++) {
    const r = lo + ((hi - lo) * (c + 0.5)) / 200
    let v = 0.3
    for (let i = 0; i < 400; i++) v = logistic(r, v)
    for (let i = 0; i < 100; i++) {
      v = logistic(r, v)
      if (v < xMin) xMin = v
      if (v > xMax) xMax = v
    }
  }
  const span = Math.max(xMax - xMin, 1e-3)
  xMin = Math.max(0, xMin - span * 0.06)
  xMax = Math.min(1, xMax + span * 0.06)
  if (hi - lo > 1.2) {
    xMin = 0
    xMax = 1
  }
  const keep = Math.round(Math.min(600, Math.max(150, rows * 0.6)))
  const { counts, max } = bifurcationDensity(lo, hi, xMin, xMax, cols, rows, 600, keep)
  // Alpha from visit density; the colour is applied with source-in so no colour parsing is needed.
  const img = document.createElement('canvas')
  img.width = cols
  img.height = rows
  const g = img.getContext('2d')!
  const data = g.createImageData(cols, rows)
  const scale = 1 / Math.log1p(max)
  for (let k = 0; k < counts.length; k++) {
    const n = counts[k]!
    if (n) data.data[4 * k + 3] = Math.min(255, 70 + 185 * Math.log1p(n) * scale)
  }
  g.putImageData(data, 0, 0)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = colors.value.accent
  g.fillRect(0, 0, cols, rows)

  const lamCols = Math.max(2, Math.round(L.l.w))
  const lam = new Float64Array(lamCols)
  let lamMin = -0.5
  const lamMax = 0.75
  for (let c = 0; c < lamCols; c++) {
    const v = lyapunov(lo + ((hi - lo) * (c + 0.5)) / lamCols, 500, 300)
    lam[c] = v
    if (v < lamMin) lamMin = v
  }
  lamMin = Math.max(lamMin, -2)
  return { key: diagramKey(L), img, xMin, xMax, lam, lamMin, lamMax }
}

function diagramKey(L: Layout): string {
  return `${view.value.lo}:${view.value.hi}:${L.d.w}:${L.d.h}:${L.l.w}:${size.dpr}`
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40 || h < 40) return
  const L = layout()
  if (!diagram || diagram.key !== diagramKey(L)) diagram = buildDiagram(L)
  const D = diagram
  const { lo, hi } = view.value
  const rx = (r: number) => L.d.x + ((r - lo) / (hi - lo)) * L.d.w

  c.drawImage(D.img, L.d.x, L.d.y, L.d.w, L.d.h)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.strokeRect(L.d.x, L.d.y, L.d.w, L.d.h)
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  label(c, `x (${D.xMin.toFixed(D.xMax - D.xMin < 0.1 ? 3 : 2)}–${D.xMax.toFixed(D.xMax - D.xMin < 0.1 ? 3 : 2)})`, L.d.x + 6, L.d.y + 4)

  // Zoom selection in progress.
  if (drag && Math.abs(drag.x1 - drag.x0) > 4) {
    c.fillStyle = col.series[1]
    c.globalAlpha = 0.18
    c.fillRect(Math.min(drag.x0, drag.x1), L.d.y, Math.abs(drag.x1 - drag.x0), L.d.h + PAD + L.l.h)
    c.globalAlpha = 1
  }

  // λ(r) strip with its zero line.
  const ly = (v: number) => L.l.y + ((D.lamMax - Math.max(D.lamMin, Math.min(D.lamMax, v))) / (D.lamMax - D.lamMin)) * L.l.h
  c.strokeStyle = col.grid
  c.strokeRect(L.l.x, L.l.y, L.l.w, L.l.h)
  c.beginPath()
  c.moveTo(L.l.x, ly(0))
  c.lineTo(L.l.x + L.l.w, ly(0))
  c.stroke()
  c.strokeStyle = col.series[2]
  c.lineWidth = 1.2
  c.beginPath()
  for (let k = 0; k < D.lam.length; k++) {
    const X = L.l.x + ((k + 0.5) / D.lam.length) * L.l.w
    if (k) c.lineTo(X, ly(D.lam[k]!))
    else c.moveTo(X, ly(D.lam[k]!))
  }
  c.stroke()
  c.fillStyle = col.muted
  label(c, 'Lyapunov exponent λ (above the line: chaos)', L.l.x + 6, L.l.y + 3)
  c.textBaseline = 'bottom'
  label(c, `r = ${trim(lo)}`, L.l.x + 4, L.l.y + L.l.h - 2)
  c.textAlign = 'right'
  label(c, trim(hi), L.l.x + L.l.w - 4, L.l.y + L.l.h - 2)
  c.textAlign = 'left'

  // Marker at the current r, and r∞ if it is in view.
  if (R_INFINITY > lo && R_INFINITY < hi) {
    c.strokeStyle = col.muted
    c.setLineDash([3, 4])
    c.beginPath()
    c.moveTo(rx(R_INFINITY), L.d.y)
    c.lineTo(rx(R_INFINITY), L.l.y + L.l.h)
    c.stroke()
    c.setLineDash([])
  }
  if (p.r >= lo && p.r <= hi) {
    c.strokeStyle = col.series[1]
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(rx(p.r), L.d.y)
    c.lineTo(rx(p.r), L.l.y + L.l.h)
    c.stroke()
  }

  drawCobweb(c, L)
}

function drawCobweb(c: CanvasRenderingContext2D, L: Layout) {
  const col = colors.value
  const { x: X0, y: Y0, s } = L.c
  const px = (v: number) => X0 + v * s
  const py = (v: number) => Y0 + (1 - v) * s
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.strokeRect(X0, Y0, s, s)
  // Diagonal y = x and the parabola y = r x (1 − x).
  c.beginPath()
  c.moveTo(px(0), py(0))
  c.lineTo(px(1), py(1))
  c.stroke()
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  c.beginPath()
  for (let i = 0; i <= 80; i++) {
    const v = i / 80
    if (i) c.lineTo(px(v), py(logistic(p.r, v)))
    else c.moveTo(px(v), py(logistic(p.r, v)))
  }
  c.stroke()
  // The cobweb: up to the curve, across to the diagonal; older steps fade.
  c.strokeStyle = col.series[1]
  const n = path.length
  for (let i = 0; i + 1 < n; i++) {
    c.globalAlpha = 0.15 + 0.85 * ((i + 1) / (n - 1)) ** 2
    c.beginPath()
    c.moveTo(px(path[i]!), py(i === 0 && iter.value <= COBWEB_STEPS ? 0 : path[i]!))
    c.lineTo(px(path[i]!), py(path[i + 1]!))
    c.lineTo(px(path[i + 1]!), py(path[i + 1]!))
    c.stroke()
  }
  c.globalAlpha = 1
  c.fillStyle = col.series[1]
  c.beginPath()
  c.arc(px(path[n - 1]!), py(path[n - 1]!), 4, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.muted
  c.textBaseline = 'top'
  label(c, 'cobweb: xₙ → xₙ₊₁', X0 + 6, Y0 + 4)
}

/** Text on a patch of background, so it stays readable over the plotted points. */
function label(c: CanvasRenderingContext2D, text: string, x: number, y: number) {
  const m = c.measureText(text)
  const w = m.width
  const left = c.textAlign === 'right' ? x - w : x
  const top = c.textBaseline === 'bottom' ? y - 14 : y - 1
  c.save()
  c.fillStyle = colors.value.bg
  c.globalAlpha = 0.8
  c.fillRect(left - 3, top, w + 6, 16)
  c.restore()
  c.fillText(text, x, y)
}

function trim(v: number): string {
  return String(Number(v.toFixed(4)))
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Click the diagram to pick r; drag across it to zoom into that range.
let drag: { x0: number; x1: number; id: number } | null = null
function inDiagram(e: PointerEvent): { X: number; Y: number; L: Layout } | null {
  const el = canvas.value
  if (!el) return null
  const rect = el.getBoundingClientRect()
  const X = e.clientX - rect.left
  const Y = e.clientY - rect.top
  const L = layout()
  const inside = X >= L.d.x && X <= L.d.x + L.d.w && Y >= L.d.y && Y <= L.l.y + L.l.h
  return inside ? { X, Y, L } : null
}
function rAt(X: number, L: Layout): number {
  const { lo, hi } = view.value
  const r = lo + ((X - L.d.x) / L.d.w) * (hi - lo)
  return Math.min(4, Math.max(1, Math.round(r * 1e4) / 1e4))
}
function onDown(e: PointerEvent) {
  const hit = inDiagram(e)
  if (!hit) return
  drag = { x0: hit.X, x1: hit.X, id: e.pointerId }
  canvas.value?.setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const rect = canvas.value!.getBoundingClientRect()
  const L = layout()
  drag.x1 = Math.min(L.d.x + L.d.w, Math.max(L.d.x, e.clientX - rect.left))
  invalidate()
}
function onUp(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const L = layout()
  const a = rAt(Math.min(drag.x0, drag.x1), L)
  const b = rAt(Math.max(drag.x0, drag.x1), L)
  if (Math.abs(drag.x1 - drag.x0) > 8 && b - a >= 1e-4) {
    p.lo = a
    p.hi = b
    if (p.r < a || p.r > b) p.r = Number(((a + b) / 2).toFixed(4))
  } else {
    p.r = rAt(drag.x0, L)
  }
  drag = null
  invalidate()
}

function zoomOut() {
  p.lo = R_LO
  p.hi = R_HI
}
function zoomIn() {
  const { lo, hi } = view.value
  const half = (hi - lo) / 8
  const a = Math.max(1, p.r - half)
  const b = Math.min(4, a + 2 * half)
  p.lo = Number(a.toFixed(4))
  p.hi = Number(b.toFixed(4))
}
const zoomed = computed(() => view.value.lo !== R_LO || view.value.hi !== R_HI)

watch(() => [p.r, p.x0], restart)
watch(() => [p.lo, p.hi], () => invalidate())

function reset() {
  resetParams()
  restart()
}

restart()

const series = computed<PlotSeries[]>(() => [{ label: 'xₙ', color: 1, get length() { return xs.length }, at: (i) => xs.at(i) }])

const behaviour = computed(() => {
  const n = cycle.value
  if (n === 1) return 'settles on a fixed point'
  if (n > 1) return `cycle of period ${n}`
  return lambda.value > 0.005 ? 'chaotic (no repeating cycle)' : 'no short cycle (at the edge of chaos)'
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Logistic map: the road to chaos"
    lede="One line of arithmetic, xₙ₊₁ = r xₙ (1 − xₙ), repeated. As r grows the long-run behaviour goes from a single value to cycles of 2, 4, 8, … and then chaos. Click the diagram to pick r, or drag across it to zoom in."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main logistic"
      role="img"
      :aria-label="`Bifurcation diagram of the logistic map for r from ${trim(view.lo)} to ${trim(view.hi)}, with the cobweb plot at r = ${p.r}: ${behaviour}`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="drag = null"
    />
    <LinePlot :series="series" :version="plotVersion" title="Iterates xₙ" :y-min="0" :y-max="1" :height="110" />

    <template #readouts>
      <span>r = <b>{{ p.r.toFixed(4) }}</b></span>
      <span>long run: <b>{{ behaviour }}</b></span>
      <span>Lyapunov λ = <b>{{ lambda.toFixed(3) }}</b><template v-if="p.r === 4"> (theory ln 2 = 0.693)</template></span>
      <span>n = <b>{{ iter }}</b>, xₙ = <b>{{ (path[path.length - 1] ?? x).toFixed(4) }}</b></span>
      <span>δ from the first 10 doublings = <b>{{ delta.toFixed(4) }}</b> (Feigenbaum {{ FEIGENBAUM_DELTA.toFixed(4) }})</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.r" label="Growth rate r" :spec="logisticSpecs.r" />
      <RangeControl v-model="p.x0" label="Starting value x₀" :spec="logisticSpecs.x0" />
      <RangeControl v-model="p.speed" label="Steps per second" :spec="logisticSpecs.speed" />
      <div class="zoom">
        <button type="button" class="btn" @click="zoomIn">Zoom in around r</button>
        <button type="button" class="btn" :disabled="!zoomed" @click="zoomOut">Show all</button>
      </div>
    </template>

    <template #explainer>
      <p>
        The logistic map was proposed as a toy model of a population that grows at rate
        <TexMath expr="r" /> but is held back by crowding:
      </p>
      <TexMath display expr="x_{n+1} = r\,x_n(1 - x_n), \qquad 0 \le x \le 1." />
      <p>
        The cobweb on the right runs it graphically: go up to the parabola to get the next value, then
        across to the diagonal to use it as the input. The big diagram plots, for every
        <TexMath expr="r" /> across the window, where the orbit ends up after the start-up is thrown away.
        Darker means visited more often.
      </p>
      <h3>Period doubling</h3>
      <p>
        For <TexMath expr="1 < r < 3" /> every start ends at the fixed point
        <TexMath expr="x^* = 1 - 1/r" />. At <TexMath expr="r = 3" /> it becomes unstable and the orbit
        alternates between two values, at <TexMath expr="1 + \sqrt 6 \approx 3.449" /> between four, then
        eight, sixteen… The doublings come faster and faster and pile up at
        <TexMath expr="r_\infty \approx 3.5699" /> (the dashed line), where chaos begins. The gaps shrink by
        a universal factor, the Feigenbaum constant:
      </p>
      <TexMath display expr="\delta = \lim_{n\to\infty} \frac{R_n - R_{n-1}}{R_{n+1} - R_n} = 4.6692\ldots" />
      <p>
        The page finds the superstable parameters <TexMath expr="R_n" /> (where
        <TexMath expr="x = \tfrac12" /> lies on the cycle of length <TexMath expr="2^n" />) by Newton's method
        and shows the ratio. The same <TexMath expr="\delta" /> appears in dripping taps, convection rolls
        and electronic circuits: any smooth map with a single hump gives it.
      </p>
      <h3>Chaos and the Lyapunov exponent</h3>
      <p>
        Two starts a distance <TexMath expr="\varepsilon" /> apart end up
        <TexMath expr="\varepsilon\,e^{\lambda n}" /> apart after <TexMath expr="n" /> steps, with
        <TexMath expr="\lambda = \langle \ln |r(1 - 2x_n)| \rangle" />. In a cycle
        <TexMath expr="\lambda < 0" /> and errors die out; in chaos <TexMath expr="\lambda > 0" /> and
        they grow until the orbit is unpredictable, even though every step is exact. At
        <TexMath expr="r = 4" />, <TexMath expr="\lambda = \ln 2" />: each step loses one bit of the starting
        value. Inside the chaos there are windows of order, the largest with period 3, and zooming into a
        window shows a small copy of the whole diagram.
      </p>
      <p>
        The tests check the fixed point and its <TexMath expr="\lambda = \ln|2 - r|" />, the doublings at 3
        and <TexMath expr="1 + \sqrt 6" />, the exact period-2 cycle, ten superstable parameters converging
        to <TexMath expr="r_\infty" /> with <TexMath expr="\delta" /> to 2·10⁻⁴,
        <TexMath expr="\lambda = \ln 2" /> and the arcsine density at <TexMath expr="r = 4" />, and the
        period-3 window.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.logistic {
  aspect-ratio: 16 / 9;
  max-height: 600px;
  touch-action: pan-y;
  cursor: crosshair;
}
@media (max-width: 600px) {
  .logistic {
    aspect-ratio: 3 / 4;
  }
}
.zoom {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
</style>
