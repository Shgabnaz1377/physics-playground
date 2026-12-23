<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { hexToRgb, packRgba } from '@/lib/colormap'
import { mulberry32 } from '@/lib/random'
import { P_C, clusters, meanClusterSize, randomField, spanningThreshold, type Clusters } from '@/physics/percolation'
import { percolationSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(percolationSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => {
  dirty = true
  invalidate()
})
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let field = randomField(p.L, mulberry32(p.seed))
const state = shallowRef<Clusters>(clusters(field, p.L, p.p, p.lattice))
const off = document.createElement('canvas')
/** Set when the lattice image needs repainting (new clusters or new colours). */
let dirty = true
const offCtx = off.getContext('2d')!

// Thresholds from independent Newman–Ziff samples, collected while the simulation runs.
const BINS = 100
const hist = new Uint32Array(BINS)
const samples = ref(0)
let sum = 0
let sumSq = 0
let sampler = mulberry32(12345)

function recompute() {
  state.value = clusters(field, p.L, p.p, p.lattice)
  dirty = true
  invalidate()
}

function newField() {
  field = randomField(p.L, mulberry32(p.seed))
  recompute()
}

function clearSamples() {
  hist.fill(0)
  samples.value = 0
  sum = 0
  sumSq = 0
  sampler = mulberry32(12345 + p.L * 7 + (p.lattice === 'square' ? 0 : 1))
  invalidate()
}

/** Cheap hash of a cluster root to one of a few muted hues. */
// Cool, muted hues, so that the highlighted cluster (accent or orange) stands out.
const HUES = [200, 225, 250, 275, 160, 185, 300, 140]
function paint() {
  const c = state.value
  const L = p.L
  off.width = L
  off.height = L
  const img = offCtx.createImageData(L, L)
  const px = new Uint32Array(img.data.buffer)
  const col = colors.value
  const dark = col.dark
  const bg = packRgba(...hexToRgb(col.bg))
  const span = packRgba(...hexToRgb(col.accent))
  const big = packRgba(...hexToRgb(col.series[1]))
  const lut = HUES.map((h) => {
    const [r, g, b] = hsl(h, 0.22, dark ? 0.3 : 0.8)
    return packRgba(r, g, b)
  })
  for (let i = 0; i < px.length; i++) {
    const r = c.label[i]!
    if (r < 0) px[i] = bg
    else if (r === c.spanningRoot) px[i] = span
    else if (r === c.largestRoot) px[i] = big
    else px[i] = lut[(Math.imul(r, 2654435761) >>> 29) & 7]!
  }
  offCtx.putImageData(img, 0, 0)
}

function hsl(h: number, s: number, l: number): [number, number, number] {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

function step() {
  // Spend a few milliseconds per frame on threshold samples.
  const t0 = performance.now()
  do {
    const th = spanningThreshold(p.L, p.lattice, sampler)
    const [lo, hi] = range()
    hist[Math.max(0, Math.min(BINS - 1, Math.floor(((th - lo) / (hi - lo)) * BINS)))]!++
    samples.value++
    sum += th
    sumSq += th * th
  } while (performance.now() - t0 < 4 && samples.value < 100_000)
}

/** The histogram's window of p, centred on the threshold. */
function range(): [number, number] {
  const pc = P_C[p.lattice]
  return [Math.round((pc - 0.25) * 20) / 20, Math.round((pc + 0.25) * 20) / 20]
}

function layout() {
  const { width: w, height: h } = size
  const wide = w > h * 1.25
  if (wide) {
    const lw = Math.min(h - 20, w * 0.6)
    return { lat: { x: 10, y: 10, w: lw, h: h - 20 }, hist: { x: lw + 50, y: 24, w: w - lw - 70, h: h - 64 } }
  }
  const lh = Math.min(w - 20, h * 0.62)
  return { lat: { x: 10, y: 10, w: w - 20, h: lh }, hist: { x: 50, y: lh + 34, w: w - 70, h: h - lh - 70 } }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  if (dirty) {
    paint()
    dirty = false
  }
  const box = layout()
  const L = p.L
  c.imageSmoothingEnabled = false
  if (p.lattice === 'square') {
    const s = Math.min(box.lat.w, box.lat.h)
    c.drawImage(off, box.lat.x + (box.lat.w - s) / 2, box.lat.y + (box.lat.h - s) / 2, s, s)
  } else {
    // Rhombus: row y shifted by y/2 cells, rows √3/2 apart, so that the six neighbours are equidistant.
    const cell = Math.min(box.lat.w / (1.5 * L), box.lat.h / ((Math.sqrt(3) / 2) * L))
    const rowH = (cell * Math.sqrt(3)) / 2
    const x0 = box.lat.x + (box.lat.w - 1.5 * L * cell) / 2
    const y0 = box.lat.y + (box.lat.h - L * rowH) / 2
    for (let y = 0; y < L; y++) {
      c.drawImage(off, 0, y, L, 1, x0 + y * 0.5 * cell, y0 + y * rowH, L * cell, rowH + 0.5)
    }
  }

  // Histogram of spanning thresholds, the fraction spanning at each p, and the current p.
  const hb = box.hist
  const [lo, hi] = range()
  const X = (q: number) => hb.x + Math.max(0, Math.min(1, (q - lo) / (hi - lo))) * hb.w
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(hb.x, hb.y + hb.h)
  c.lineTo(hb.x + hb.w, hb.y + hb.h)
  c.stroke()
  let maxCount = 1
  for (let i = 0; i < BINS; i++) maxCount = Math.max(maxCount, hist[i]!)
  c.fillStyle = col.series[0]
  c.globalAlpha = 0.6
  for (let i = 0; i < BINS; i++) {
    const bh = (hist[i]! / maxCount) * hb.h
    c.fillRect(hb.x + (i / BINS) * hb.w, hb.y + hb.h - bh, hb.w / BINS - 0.5, bh)
  }
  c.globalAlpha = 1
  if (samples.value) {
    c.strokeStyle = col.series[1]
    c.lineWidth = 2
    c.beginPath()
    let acc = 0
    for (let i = 0; i <= BINS; i++) {
      const yy = hb.y + hb.h - (acc / samples.value) * hb.h
      const xx = hb.x + (i / BINS) * hb.w
      if (i) c.lineTo(xx, yy)
      else c.moveTo(xx, yy)
      if (i < BINS) acc += hist[i]!
    }
    c.stroke()
  }
  c.setLineDash([4, 3])
  c.strokeStyle = col.accent
  c.beginPath()
  c.moveTo(X(P_C[p.lattice]), hb.y)
  c.lineTo(X(P_C[p.lattice]), hb.y + hb.h)
  c.stroke()
  c.setLineDash([])
  c.strokeStyle = col.fg
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(X(p.p), hb.y - 4)
  c.lineTo(X(p.p), hb.y + hb.h + 4)
  c.stroke()
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  for (let q = Math.ceil(lo * 10 - 1e-9) / 10; q <= hi + 1e-9; q += 0.1) c.fillText(q.toFixed(1), X(q) - 8, hb.y + hb.h + 4)
  c.textAlign = 'right'
  c.fillText('occupation p →', hb.x + hb.w, hb.y + hb.h + 18)
  c.textAlign = 'left'
  c.textBaseline = 'bottom'
  c.fillStyle = col.series[0]
  c.fillText('thresholds', hb.x, hb.y - 4)
  c.fillStyle = col.series[1]
  c.fillText('fraction spanning', hb.x + 78, hb.y - 4)
  c.fillStyle = col.accent
  c.fillText('p_c', X(P_C[p.lattice]) + 4, hb.y + 14)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(() => p.p, recompute)
watch(
  () => [p.L, p.seed],
  () => {
    newField()
    clearSamples()
  },
)
watch(
  () => p.lattice,
  () => {
    recompute()
    clearSamples()
  },
)

function reset() {
  resetParams()
  newField()
  clearSamples()
}

function reroll() {
  p.seed = (p.seed % 999) + 1
}

const stats = computed(() => {
  const c = state.value
  return {
    spans: c.spanningRoot >= 0,
    largest: c.largest / (p.L * p.L),
    count: c.count,
    chi: meanClusterSize(c),
  }
})
const threshold = computed(() => {
  const n = samples.value
  if (n < 2) return null
  const mean = sum / n
  const sd = Math.sqrt(Math.max(0, sumSq / n - mean * mean))
  return { mean, sd, sem: sd / Math.sqrt(n) }
})
const latticeLabels = { square: 'Square (4 neighbours)', triangular: 'Triangular (6 neighbours)' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Percolation"
    lede="Fill a grid at random, one site at a time. Below a critical density the filled sites form isolated islands; at the threshold a single cluster suddenly connects top to bottom. Slide p and watch the spanning cluster (highlighted) appear."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main percolation"
      role="img"
      :aria-label="`A ${p.L} by ${p.L} ${p.lattice} lattice with ${(p.p * 100).toFixed(1)} % of sites filled; ${stats.spans ? 'a cluster spans from top to bottom' : 'no cluster spans'}. Beside it, a histogram of spanning thresholds.`"
    />

    <template #readouts>
      <span>p = <b>{{ p.p.toFixed(3) }}</b>, p<sub>c</sub> = <b>{{ P_C[p.lattice] }}</b></span>
      <span>spanning: <b>{{ stats.spans ? 'yes' : 'no' }}</b>; largest cluster <b>{{ (stats.largest * 100).toFixed(1) }} %</b> of sites</span>
      <span>clusters <b>{{ stats.count }}</b>, mean finite size χ = <b>{{ stats.chi.toFixed(1) }}</b></span>
      <span>threshold from {{ samples }} samples: <b>{{ threshold ? `${threshold.mean.toFixed(4)} ± ${threshold.sem.toFixed(4)}` : '…' }}</b><template v-if="threshold"> (spread {{ threshold.sd.toFixed(3) }})</template></span>
    </template>

    <template #controls>
      <RangeControl v-model="p.p" label="Occupation probability p" :spec="percolationSpecs.p" :format="(v) => v.toFixed(3)" />
      <ChoiceControl v-model="p.lattice" label="Lattice" :options="percolationSpecs.lattice.options" :labels="latticeLabels" />
      <RangeControl v-model="p.L" label="Lattice size L" :spec="percolationSpecs.L" />
      <button type="button" class="btn" @click="reroll">New random lattice</button>
    </template>

    <template #explainer>
      <p>
        Each site is filled with probability <TexMath expr="p" />, and filled neighbours join into
        clusters. On an infinite lattice there is a sharp threshold <TexMath expr="p_c" />: below it every
        cluster is finite, above it one infinite cluster holds a fraction
        <TexMath expr="P_\infty(p) \propto (p - p_c)^{5/36}" /> of the sites. The threshold depends on the
        lattice: <TexMath expr="p_c = 0.592746\ldots" /> for sites on the square lattice (known only from
        simulations) and exactly <TexMath expr="\tfrac12" /> on the triangular lattice, where swapping
        filled and empty sites maps the problem onto itself.
      </p>
      <p>
        Every site keeps one random number <TexMath expr="u_i" /> and is filled when
        <TexMath expr="u_i < p" />, so sliding <TexMath expr="p" /> only adds sites. Clusters are found with
        union–find. The cluster that touches top and bottom is highlighted, and otherwise the largest one.
        Near <TexMath expr="p_c" /> the finite clusters are biggest: their mean size
        <TexMath expr="\chi = \sum s^2 / \sum s" /> diverges as <TexMath expr="|p - p_c|^{-43/18}" />.
      </p>
      <h3>Measuring p_c</h3>
      <p>
        While it runs, the page keeps sampling fresh lattices with the Newman–Ziff method: fill the sites
        one by one in random order, merging clusters as you go, and note the fraction filled when top and
        bottom first connect. The histogram collects these thresholds and the curve is the fraction of
        lattices that span at each <TexMath expr="p" />. On a finite lattice the thresholds spread over a
        window that narrows as <TexMath expr="L^{-1/\nu}" /> with <TexMath expr="\nu = 4/3" />, so larger
        lattices give a sharper transition.
      </p>
      <p>
        The tests check union–find against a flood fill on both lattices, that a spanning cluster never
        disappears as sites are added, the Newman–Ziff thresholds (within 0.01 of 0.5927 and of ½ for 200
        samples at L = 64), and that χ peaks near <TexMath expr="p_c" /> while the largest cluster grows.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.percolation {
  aspect-ratio: 16 / 10;
  max-height: 640px;
}
@media (max-width: 600px) {
  .percolation {
    aspect-ratio: 3 / 4;
  }
}
.btn {
  justify-self: start;
}
</style>
