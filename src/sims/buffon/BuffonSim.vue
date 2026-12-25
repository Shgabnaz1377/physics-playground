<script setup lang="ts">
import { fillTextCentredInside } from '@/lib/canvasText'
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { crossingProbability, drop, estimatePi, expectedCrossings, type Needle } from '@/physics/buffon'
import { mulberry32 } from '@/lib/random'
import { buffonSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(buffonSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const plot = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: pctx, size: psize } = useCanvas2D(plot, () => invalidate())

const ROWS = 6
/** Only the latest needles are drawn, so the floor stays readable. */
const SHOWN = 400
let shown: Needle[] = []
let rnd = mulberry32(1)
let due = 0
const count = ref(0)
const crossings = ref(0)
const hits = ref(0)
let squares = 0
/** The estimate after 1, 2, 4, 8, … needles, and in between, for the convergence plot. */
let history: { n: number; pi: number }[] = []
let nextRecord = 1

function restart() {
  shown = []
  rnd = mulberry32(1)
  due = 0
  count.value = 0
  crossings.value = 0
  hits.value = 0
  squares = 0
  history = []
  nextRecord = 1
  layerKey = ''
  invalidate()
}

function width(w: number, h: number) {
  return (w / h) * ROWS
}

function step(dt: number) {
  due += dt * p.rate
  const W = width(size.width || 600, size.height || 400)
  let n = count.value
  let c = crossings.value
  let k = hits.value
  while (due >= 1) {
    due -= 1
    const nd = drop(p.length, ROWS, W, rnd)
    n++
    c += nd.crossings
    squares += nd.crossings * nd.crossings
    if (nd.crossings) k++
    shown.push(nd)
    if (n >= nextRecord) {
      history.push({ n, pi: estimatePi(p.length, n, c) })
      nextRecord = Math.max(n + 1, Math.ceil(n * 1.05))
    }
  }
  if (shown.length > SHOWN) shown = shown.slice(shown.length - SHOWN)
  count.value = n
  crossings.value = c
  hits.value = k
}

/** Stroke needles, crossing ones in the accent colour. */
function paintNeedles(g: CanvasRenderingContext2D, list: Needle[], w: number, h: number) {
  const d = h / ROWS
  const across = new Path2D()
  const clear = new Path2D()
  const half = (p.length * d) / 2
  const W = width(w, h)
  for (const nd of list) {
    const cx = (nd.x / W) * w
    const cy = nd.y * d
    const dx = half * Math.cos(nd.theta)
    const dy = half * Math.sin(nd.theta)
    const path = nd.crossings ? across : clear
    path.moveTo(cx - dx, cy - dy)
    path.lineTo(cx + dx, cy + dy)
  }
  const col = colors.value
  g.lineWidth = 1.5
  // Opaque colours: a translucent stroke over hundreds of crossing segments is slow to paint.
  g.strokeStyle = col.dark ? '#5d626c' : '#b3b6bd'
  g.stroke(clear)
  g.strokeStyle = col.accent
  g.stroke(across)
}

/**
 * Hundreds of needles are slow to stroke every frame, so each is painted once, into one of two
 * transparent layers. When the newer layer holds half of SHOWN needles, the older one is cleared
 * and becomes the newer: between SHOWN/2 and SHOWN needles are on show, the oldest leaving in a batch.
 */
const layers: HTMLCanvasElement[] = []
let newer = 0
let inNewer = 0
let painted = 0
let layerKey = ''
function clearLayer(L: HTMLCanvasElement, w: number, h: number) {
  L.width = Math.round(w * size.dpr)
  L.height = Math.round(h * size.dpr)
  L.getContext('2d')!.setTransform(size.dpr, 0, 0, size.dpr, 0, 0)
}
function drawFloor() {
  const g = ctx.value
  if (!g || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  const key = `${w},${h},${size.dpr},${col.bg},${col.accent},${p.length}`
  if (layers.length < 2) layers.push(document.createElement('canvas'), document.createElement('canvas'))
  const first = count.value - shown.length
  if (key !== layerKey || painted > count.value) {
    // Start again: everything still remembered goes into the newer layer.
    layerKey = key
    clearLayer(layers[0]!, w, h)
    clearLayer(layers[1]!, w, h)
    newer = 0
    inNewer = 0
    painted = first
  }
  painted = Math.max(painted, first)
  while (painted < count.value) {
    if (inNewer >= SHOWN / 2) {
      newer = 1 - newer
      clearLayer(layers[newer]!, w, h)
      inNewer = 0
    }
    const take = Math.min(count.value - painted, SHOWN / 2 - inNewer)
    paintNeedles(layers[newer]!.getContext('2d')!, shown.slice(painted - first, painted - first + take), w, h)
    painted += take
    inNewer += take
  }
  g.fillStyle = col.bg
  g.fillRect(0, 0, w, h)
  g.drawImage(layers[1 - newer]!, 0, 0, w, h)
  g.drawImage(layers[newer]!, 0, 0, w, h)
  // The lines on top, so they stay visible under the needles.
  const d = h / ROWS
  g.strokeStyle = col.fg
  g.lineWidth = 1.5
  g.beginPath()
  for (let k = 0; k <= ROWS; k++) {
    g.moveTo(0, k * d)
    g.lineTo(w, k * d)
  }
  g.stroke()
}

let plotKey = ''
function drawPlot() {
  const g = pctx.value
  if (!g || psize.width < 10) return
  const w = psize.width
  const h = psize.height
  const col = colors.value
  const key = `${count.value},${w},${h},${psize.dpr},${col.bg},${col.fg}`
  if (key === plotKey) return
  plotKey = key
  g.fillStyle = col.bg
  g.fillRect(0, 0, w, h)
  const ml = 44
  const mr = 12
  const top = 20
  const bottom = h - 24
  const nMax = Math.max(10, count.value)
  const X = (n: number) => ml + (Math.log10(n) / Math.log10(nMax)) * (w - ml - mr)
  const lo = 2.4
  const hi = 3.9
  const Y = (v: number) => bottom - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (bottom - top)
  // The expected spread: ±2 standard errors around π, shrinking like 1/√n.
  const sigma1 = sigmaOne.value
  g.fillStyle = col.dark ? 'rgba(120,170,255,0.18)' : 'rgba(40,100,220,0.12)'
  g.beginPath()
  const pts = 80
  for (let k = 0; k <= pts; k++) {
    const n = 10 ** ((k / pts) * Math.log10(nMax))
    const y = Y(Math.PI + (2 * sigma1) / Math.sqrt(n))
    if (k) g.lineTo(X(n), y)
    else g.moveTo(X(n), y)
  }
  for (let k = pts; k >= 0; k--) {
    const n = 10 ** ((k / pts) * Math.log10(nMax))
    g.lineTo(X(n), Y(Math.PI - (2 * sigma1) / Math.sqrt(n)))
  }
  g.closePath()
  g.fill()
  g.strokeStyle = col.muted
  g.setLineDash([4, 3])
  g.beginPath()
  g.moveTo(ml, Y(Math.PI))
  g.lineTo(w - mr, Y(Math.PI))
  g.stroke()
  g.setLineDash([])
  g.strokeStyle = col.accent
  g.lineWidth = 2
  g.beginPath()
  let started = false
  for (const pt of history) {
    if (!Number.isFinite(pt.pi)) continue
    if (started) g.lineTo(X(pt.n), Y(pt.pi))
    else g.moveTo(X(pt.n), Y(pt.pi))
    started = true
  }
  g.stroke()
  g.font = '11px system-ui, sans-serif'
  g.fillStyle = col.muted
  g.textAlign = 'right'
  for (const v of [2.5, 3, Math.PI, 3.5]) g.fillText(v === Math.PI ? 'π' : v.toFixed(1), ml - 6, Y(v) + 4)
  g.textAlign = 'center'
  for (let e = 0; 10 ** e <= nMax; e++) {
    fillTextCentredInside(g, e < 4 ? `${10 ** e}` : `10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[e]}`, X(10 ** e), bottom + 15, w)
  }
  g.fillStyle = col.fg
  g.textAlign = 'left'
  g.fillText(w < 500 ? 'estimate of π against needles' : 'estimate of π against needles dropped (log scale); shaded: ±2 standard errors', ml, 13)
}

function draw() {
  drawFloor()
  drawPlot()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => p.length, restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

/** Standard error of the π estimate from one needle: π × (spread of crossings) / (mean crossings). */
const sigmaOne = computed(() => {
  const l = p.length
  const mean = expectedCrossings(l, 1)
  // For a short needle the crossings are 0 or 1, so the spread is √(P(1 − P)).
  if (l <= 1) return (Math.PI * Math.sqrt(mean * (1 - mean))) / mean
  void count.value
  const n = count.value
  if (n < 10) return Math.PI
  const m = crossings.value / n
  return (Math.PI * Math.sqrt(Math.max(0, squares / n - m * m))) / m
})
const estimate = computed(() => estimatePi(p.length, count.value, crossings.value))
const error = computed(() => (count.value ? sigmaOne.value / Math.sqrt(count.value) : Infinity))
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Buffon's needle: measuring π by throwing needles"
    lede="Drop needles at random on a floor of parallel lines and count how many land across one. The share that cross is 2l/πd, so the needles measure π, slowly and noisily, the way every Monte Carlo method does."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`Needles ${p.length} times the line spacing dropped on a floor of lines; ${count} so far, estimate of pi ${Number.isFinite(estimate) ? estimate.toFixed(3) : 'not yet'}.`"
    />
    <canvas ref="plot" class="plot" role="img" aria-label="The estimate of pi against the number of needles, on a log scale, with the expected error band." />

    <template #readouts>
      <span>needles <b>{{ count }}</b>, crossings {{ crossings }}</span>
      <span>π ≈ <b>{{ Number.isFinite(estimate) ? estimate.toFixed(4) : '…' }}</b><template v-if="count > 10"> ± {{ error.toFixed(4) }}</template></span>
      <span>crossing at least one line <b>{{ count ? ((100 * hits) / count).toFixed(1) : '0' }}%</b> (theory {{ (100 * crossingProbability(p.length, 1)).toFixed(1) }}%)</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.length" label="Needle length (line spacings)" :spec="buffonSpecs.length" />
      <RangeControl v-model="p.rate" label="Needles per second" :spec="buffonSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        In 1777 Georges-Louis Leclerc, Comte de Buffon, asked how likely a needle of length l, dropped at random on a floor of
        planks a distance d wide, is to land across a crack. Describe the needle by its centre's distance y from the nearest line
        and its angle θ: it crosses when y ≤ (l/2) sin θ. Averaging over y and θ, for a needle no longer than the gap,
      </p>
      <TexMath display expr="P = \frac{2}{\pi}\int_0^{\pi/2} \frac{l \sin\theta}{d}\, d\theta = \frac{2l}{\pi d} ." />
      <p>
        So π ≈ 2l n / (d × crossings). For a needle longer than the gap the chance of crossing at least one line is more
        complicated, but the average number of lines crossed is still 2l/πd, which is what the estimate here counts.
      </p>
      <p>
        Each throw is a coin flip with a biased coin, so the estimate's error shrinks only like 1/√n: a hundred times more
        needles for one more correct digit. That slow, sure convergence is the signature of every Monte Carlo calculation,
        and the shaded band shows it. The tests check the formula against the direct integral, the counting of crossings and
        the estimate against its own error bar.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(260px, 30vw, 360px);
  display: block;
  border-radius: 8px;
}
.plot {
  width: 100%;
  height: 200px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
</style>
