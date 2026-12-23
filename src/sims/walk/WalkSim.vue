<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { RollingSeries } from '@/lib/series'
import { mulberry32 } from '@/lib/random'
import { Walkers, diffusionCoefficient, histogram, normalMass, type WalkOptions } from '@/physics/walk'
import { WALL, walkSpecs, type WalkKind } from './params'
import { experiments } from './experiments'

const MAX_DRAWN = 6000
const BINS = 41

const { values: p, resetParams } = useUrlParams(walkSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let walkers = new Walkers(p.n)
let rnd = mulberry32(1)
let acc = 0
let view = 20
const measured = new RollingSeries(600)
const predicted = new RollingSeries(600)
const diffusive = new RollingSeries(600)
const plotVersion = ref(0)
const stats = ref({ t: 0, meanX: 0, msd: 0, median: 0 })
let levyRef: { t: number; r: number } | null = null

const options = (): WalkOptions => ({
  kind: p.kind,
  drift: p.drift,
  alpha: p.alpha,
  wall: p.walls ? WALL : Infinity,
})
const D = computed(() => diffusionCoefficient(p.kind))
const isLevy = computed(() => p.kind === 'levy')

function restart() {
  if (walkers.n !== p.n) walkers = new Walkers(p.n)
  walkers.reset()
  rnd = mulberry32(1)
  acc = 0
  view = 20
  levyRef = null
  measured.clear()
  predicted.clear()
  diffusive.clear()
  sample()
  invalidate()
}

function sample() {
  const w = walkers
  const s = { t: w.t, meanX: w.meanX(), msd: w.msd(), median: w.medianDistance() }
  stats.value = s
  if (w.t > 0) {
    if (isLevy.value) {
      // Reference curves anchored at the first sample after t = 20: t^(1/α) for the flight, t^(1/2) for diffusion.
      if (!levyRef && w.t >= 20) levyRef = { t: w.t, r: s.median }
      if (levyRef) {
        measured.push(s.median)
        predicted.push(levyRef.r * (w.t / levyRef.t) ** (1 / p.alpha))
        diffusive.push(levyRef.r * Math.sqrt(w.t / levyRef.t))
      }
    } else {
      measured.push(s.msd)
      const free = 4 * D.value * w.t + (p.drift * w.t) ** 2
      predicted.push(p.walls ? Math.min(free, (2 * WALL * WALL) / 3) : free)
    }
  }
  plotVersion.value++
}

function step(dt: number) {
  acc += dt * p.speed
  const n = Math.min(Math.floor(acc), 20)
  if (n < 1) return
  acc -= n
  for (let i = 0; i < n; i++) walkers.step(rnd, options())
  sample()
}

/** Half-width of the view: follows the cloud so it stays visible as it spreads. */
function targetView(): number {
  if (p.walls) return WALL * 1.05
  const s = stats.value
  const spread = isLevy.value ? 3 * s.median : 2.5 * Math.sqrt(Math.max(s.msd - s.meanX ** 2, 0))
  return Math.max(20, spread + Math.abs(s.meanX))
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  view += (targetView() - view) * 0.15

  const fieldH = h * 0.68
  const cx = w / 2
  const cy = fieldH / 2
  const scale = Math.min(w / 2, fieldH / 2) / view

  // Walls.
  if (p.walls) {
    c.strokeStyle = col.muted
    c.lineWidth = 2
    c.strokeRect(cx - WALL * scale, cy - WALL * scale, 2 * WALL * scale, 2 * WALL * scale)
  }
  // Start point and the predicted rms circle.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(cx - 6, cy)
  c.lineTo(cx + 6, cy)
  c.moveTo(cx, cy - 6)
  c.lineTo(cx, cy + 6)
  c.stroke()
  const t = walkers.t
  if (!isLevy.value && !p.walls && t > 0) {
    c.strokeStyle = col.series[1]
    c.setLineDash([5, 4])
    c.beginPath()
    c.arc(cx + p.drift * t * scale, cy, Math.sqrt(4 * D.value * t) * scale, 0, 2 * Math.PI)
    c.stroke()
    c.setLineDash([])
  }

  c.fillStyle = col.accent
  const shown = Math.min(walkers.n, MAX_DRAWN)
  for (let i = 0; i < shown; i++) {
    const sx = cx + walkers.x[i]! * scale
    const sy = cy + walkers.y[i]! * scale
    if (sy < fieldH) c.fillRect(sx - 1, sy - 1, 2, 2)
  }

  // Histogram of x with the Gaussian prediction.
  const top = fieldH + 18
  const hh = h - top - 4
  let width = (2 * view) / BINS
  if (p.kind === 'lattice' && p.drift === 0) width = Math.max(2, 2 * Math.round(width / 2)) // whole pairs of sites
  const lo = -width * (BINS / 2) + (p.kind === 'lattice' && p.drift === 0 ? -0.5 : 0)
  const hist = histogram(walkers.x, BINS, lo, lo + width * BINS)
  const pred = new Float64Array(BINS)
  const gaussian = !isLevy.value && !p.walls && t > 0
  if (gaussian) for (let k = 0; k < BINS; k++) pred[k] = normalMass(lo + k * width, lo + (k + 1) * width, p.drift * t, 2 * D.value * t)
  let peak = 1e-9
  for (let k = 0; k < BINS; k++) peak = Math.max(peak, hist[k]!, pred[k]!)
  const bx = (k: number) => cx + (lo + k * width) * scale
  c.fillStyle = col.series[0]
  c.globalAlpha = 0.75
  for (let k = 0; k < BINS; k++) {
    const bh = (hist[k]! / peak) * hh
    c.fillRect(bx(k), top + hh - bh, Math.max(1, width * scale - 1), bh)
  }
  c.globalAlpha = 1
  if (gaussian) {
    c.strokeStyle = col.series[1]
    c.lineWidth = 2
    c.beginPath()
    for (let k = 0; k < BINS; k++) {
      const x = bx(k) + (width * scale) / 2
      const y = top + hh - (pred[k]! / peak) * hh
      if (k) c.lineTo(x, y)
      else c.moveTo(x, y)
    }
    c.stroke()
  }
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  c.fillText(gaussian ? 'histogram of x, with the Gaussian prediction' : 'histogram of x', 8, fieldH + 2)
  // Scale bar.
  const unit = 10 ** Math.floor(Math.log10(view))
  c.fillRect(8, fieldH - 12, unit * scale, 2)
  c.textBaseline = 'bottom'
  c.fillText(`${unit} step lengths`, 8, fieldH - 14)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(() => [p.kind, p.n, p.drift, p.alpha, p.walls], restart)

function reset() {
  resetParams()
  restart()
}

restart()

const series = computed<PlotSeries[]>(() => {
  const s: PlotSeries[] = [
    { label: isLevy.value ? 'median distance' : 'measured ⟨r²⟩', color: 0, get length() { return measured.length }, at: (i) => measured.at(i) },
    { label: isLevy.value ? `∝ t^(1/α) = t^${(1 / p.alpha).toFixed(2)}` : 'prediction', color: 1, get length() { return predicted.length }, at: (i) => predicted.at(i) },
  ]
  if (isLevy.value) s.push({ label: 'diffusion, ∝ t^0.5', color: 2, get length() { return diffusive.length }, at: (i) => diffusive.at(i) })
  return s
})

const kindLabels: Record<WalkKind, string> = {
  gaussian: 'Gaussian steps',
  lattice: 'Lattice (±1 steps)',
  levy: 'Lévy flights',
}
const measuredD = computed(() => {
  const s = stats.value
  return s.t > 0 ? (s.msd - s.meanX ** 2) / (4 * s.t) : Number.NaN
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Random walks and diffusion"
    :lede="`${p.n.toLocaleString('en')} walkers start at the same point and take independent random steps. Their cloud spreads like the square root of time, and the histogram of positions turns into a bell curve, whatever the individual steps look like, unless the steps are heavy-tailed.`"
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main walk"
      role="img"
      :aria-label="`${p.n} random walkers using ${kindLabels[p.kind]}, after ${stats.t} steps, with a histogram of their x positions`"
    />
    <LinePlot
      :series="series"
      :version="plotVersion"
      :title="isLevy ? 'Median distance from the start' : 'Mean squared distance ⟨r²⟩'"
      :y-min="0"
      :height="130"
    />

    <template #readouts>
      <span>t = <b>{{ stats.t }}</b> steps</span>
      <span v-if="!isLevy">⟨r²⟩ = <b>{{ stats.msd.toFixed(1) }}</b></span>
      <span v-if="!isLevy && !p.walls">
        measured D = (⟨r²⟩ − ⟨x⟩²)/4t = <b>{{ Number.isNaN(measuredD) ? '…' : measuredD.toFixed(3) }}</b> (theory {{ D.toFixed(2) }})
      </span>
      <span v-if="p.walls && !isLevy">box limit 2L²/3 = <b>{{ ((2 * WALL * WALL) / 3).toFixed(0) }}</b></span>
      <span v-if="p.drift > 0">⟨x⟩/t = <b>{{ stats.t ? (stats.meanX / stats.t).toFixed(3) : '…' }}</b> (drift {{ p.drift }})</span>
      <span>median distance = <b>{{ stats.median.toFixed(1) }}</b></span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.kind" label="Steps" :options="walkSpecs.kind.options" :labels="kindLabels" />
      <RangeControl v-if="isLevy" v-model="p.alpha" label="Tail exponent α" :spec="walkSpecs.alpha" />
      <RangeControl v-model="p.n" label="Walkers" :spec="walkSpecs.n" />
      <RangeControl v-model="p.drift" label="Drift v (per step, to the right)" :spec="walkSpecs.drift" />
      <RangeControl v-model="p.speed" label="Steps per second" :spec="walkSpecs.speed" />
      <ToggleControl v-model="p.walls" label="Reflecting walls" />
    </template>

    <template #explainer>
      <p>
        Each walker takes one step per unit time, independent of every other walker and of its own
        past. After <TexMath expr="t" /> steps its position is a sum of <TexMath expr="t" /> independent
        random vectors, so means and variances simply add:
      </p>
      <TexMath display expr="\langle x \rangle = v t, \qquad \langle r^2 \rangle - \langle x\rangle^2 = 4 D t" />
      <p>
        where <TexMath expr="v" /> is the drift and <TexMath expr="4D" /> is the variance of one step
        (in two dimensions). This is Einstein's 1905 result for Brownian motion: the cloud's width grows
        like <TexMath expr="\sqrt{t}" />, not like <TexMath expr="t" />. A lattice step of length 1 has
        <TexMath expr="D = 1/4" />, and Gaussian steps with unit variance on each axis have
        <TexMath expr="D = 1/2" />. The dashed circle has the predicted radius
        <TexMath expr="\sqrt{4Dt}" />.
      </p>
      <h3>The central limit theorem</h3>
      <p>
        A lattice walker can only step <TexMath expr="\pm 1" />, yet the histogram of
        <TexMath expr="x" /> soon matches the Gaussian
        <TexMath expr="\frac{1}{\sqrt{4\pi D t}}\,e^{-(x - vt)^2/4Dt}" />, which is also the solution of the
        diffusion equation <TexMath expr="\partial_t P = D\nabla^2 P - v\,\partial_x P" />. Any step
        distribution with a finite variance gives the same bell curve; only <TexMath expr="D" /> and
        <TexMath expr="v" /> survive. That is why diffusion looks the same for ink in water, heat in a
        metal and perfume in a room. Compare the heat simulation, which solves the same equation directly.
      </p>
      <h3>Lévy flights</h3>
      <p>
        If step lengths have a power-law tail <TexMath expr="P(\ell > s) = s^{-\alpha}" /> with
        <TexMath expr="\alpha < 2" />, the variance of one step is infinite and the theorem fails. A few
        enormous jumps dominate, <TexMath expr="\langle r^2 \rangle" /> never settles, and the typical
        distance grows like <TexMath expr="t^{1/\alpha}" />, faster than diffusion. Such superdiffusion is
        seen in turbulent transport and in the search paths of some foraging animals.
      </p>
      <h3>Walls</h3>
      <p>
        Reflecting walls at <TexMath expr="|x|, |y| = L" /> stop the spreading. The walkers end up evenly
        spread over the box, where <TexMath expr="\langle r^2 \rangle = 2L^2/3" />.
      </p>
      <p>
        The tests check <TexMath expr="\langle r^2 \rangle = 4Dt" /> to 3 % for both step kinds, the
        Gaussian shape of the lattice histogram, the drift, the box limit
        <TexMath expr="2L^2/3" />, and the <TexMath expr="t^{1/\alpha}" /> growth of Lévy flights.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.walk {
  aspect-ratio: 4 / 3;
  max-height: 640px;
}
@media (max-width: 600px) {
  .walk {
    aspect-ratio: 3 / 4;
  }
}
</style>
