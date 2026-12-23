<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useTheme } from '@/composables/useTheme'
import { packRgba } from '@/lib/colormap'
import { mulberry32 } from '@/lib/random'
import { Relaxer, createPile, drop, grains, powerLawFit, type Sandpile } from '@/physics/sandpile'
import { sandpileSpecs } from './params'
import { experiments } from './experiments'

const BINS = 18
const MAX_SIZES = 200000

const { values: p, resetParams } = useUrlParams(sandpileSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const { theme } = useTheme()

let pile: Sandpile = createPile(p.size)
let relaxer: Relaxer | null = null
/** Identity: phase 1 stabilises 6 everywhere, phase 2 stabilises 6 minus that. */
let phase = 0
/** Topplings per cell in recent avalanches, fading each frame (for the highlight). */
let glow = new Float32Array(p.size * p.size)
let toppledNow = new Int32Array(p.size * p.size)
let rnd = mulberry32(1)
let frames = 0
let sizes: number[] = []
const dropped = ref(0)
const filling = ref(true)
const status = ref({ grains: 0, mean: 0, largest: 0, avalanches: 0, slope: NaN, done: false, lost: 0, topplings: 0 })
const hist = new Float64Array(BINS)
const plotVersion = ref(0)
let image: ImageData | null = null
let pixels: Uint32Array | null = null
let ctx: CanvasRenderingContext2D | null = null

function restart() {
  const n = p.size
  pile = createPile(n)
  glow = new Float32Array(n * n)
  toppledNow = new Int32Array(n * n)
  rnd = mulberry32(1)
  sizes = []
  dropped.value = 0
  filling.value = p.mode === 'drive' && p.where === 'random'
  phase = 0
  relaxer = null
  hist.fill(NaN)
  if (p.mode === 'pile') {
    pile.h[(n >> 1) * n + (n >> 1)] = 2 ** p.grains
    relaxer = new Relaxer(pile)
  } else if (p.mode === 'identity') {
    pile.h.fill(6)
    relaxer = new Relaxer(pile)
  }
  if (canvas.value) {
    canvas.value.width = n
    canvas.value.height = n
    image = new ImageData(n, n)
    pixels = new Uint32Array(image.data.buffer)
  }
  update()
  plotVersion.value++
  invalidate()
}

function update() {
  const n = p.size
  const g = grains(pile)
  status.value = {
    grains: g,
    mean: g / (n * n),
    largest: sizes.reduce((a, b) => Math.max(a, b), 0),
    avalanches: sizes.filter((s) => s > 0).length,
    slope: status.value.slope,
    done: relaxer ? relaxer.done && (p.mode !== 'identity' || phase === 1) : false,
    lost: pile.lost,
    topplings: relaxer ? relaxer.topplings : 0,
  }
}

function fit() {
  const f = powerLawFit(sizes, 1, BINS)
  for (let b = 0; b < BINS; b++) hist[b] = f.density[b]! > 0 ? f.density[b]! : NaN
  status.value = { ...status.value, slope: f.slope }
  plotVersion.value++
}

function step() {
  const n = p.size
  for (let i = 0; i < glow.length; i++) glow[i] = glow[i]! * 0.86
  if (p.mode === 'drive') {
    const centre = (n >> 1) * n + (n >> 1)
    // Every avalanche this frame adds into one toppling count, which then lights up the glow.
    toppledNow.fill(0)
    let any = false
    const t0 = performance.now()
    if (filling.value) {
      // Fill quickly (and silently) to the critical state before recording anything.
      while (performance.now() - t0 < 12 && grains(pile) < 2.08 * n * n) for (let k = 0; k < 200; k++) drop(pile, Math.floor(rnd() * n * n))
      if (grains(pile) >= 2.08 * n * n) filling.value = false
      update()
      return
    }
    for (let k = 0; k < p.rate && (k === 0 || performance.now() - t0 < 12); k++) {
      const site = p.where === 'centre' ? centre : Math.floor(rnd() * n * n)
      const a = drop(pile, site, toppledNow)
      if (sizes.length < MAX_SIZES) sizes.push(a.size)
      if (a.size > 0) any = true
      dropped.value++
    }
    if (any) for (let i = 0; i < glow.length; i++) if (toppledNow[i]) glow[i] = 1
    if (++frames % 10 === 0) fit()
  } else if (relaxer) {
    toppledNow.fill(0)
    const done = relaxer.run(p.speed, toppledNow)
    for (let i = 0; i < glow.length; i++) if (toppledNow[i]) glow[i] = 1
    if (done && p.mode === 'identity' && phase === 0) {
      // e = (6 − 6°)°: subtract the stabilised pile from 6 and stabilise again.
      for (let i = 0; i < pile.h.length; i++) pile.h[i] = 6 - pile.h[i]!
      pile.lost = 0
      relaxer = new Relaxer(pile)
      phase = 1
    }
  }
  update()
}

const PALETTES = {
  dark: [packRgba(12, 14, 20), packRgba(36, 74, 120), packRgba(70, 160, 170), packRgba(240, 200, 110)],
  light: [packRgba(248, 248, 244), packRgba(150, 190, 225), packRgba(40, 120, 160), packRgba(20, 40, 70)],
}

function draw() {
  if (!ctx || !image || !pixels) return
  const dark = theme.value === 'dark'
  const pal = dark ? PALETTES.dark : PALETTES.light
  const over = dark ? packRgba(255, 120, 60) : packRgba(220, 70, 20)
  const h = pile.h
  for (let i = 0; i < pixels.length; i++) {
    const v = h[i]!
    const base = v >= 4 ? over : pal[v]!
    const gl = glow[i]!
    if (gl > 0.05) {
      // Blend toward the highlight colour.
      const t = Math.min(1, gl)
      const r = (base & 255) * (1 - t) + (over & 255) * t
      const g = ((base >> 8) & 255) * (1 - t) + ((over >> 8) & 255) * t
      const b = ((base >> 16) & 255) * (1 - t) + ((over >> 16) & 255) * t
      pixels[i] = packRgba(r, g, b)
    } else pixels[i] = base
  }
  ctx.putImageData(image, 0, 0)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

onMounted(() => {
  ctx = canvas.value!.getContext('2d')
  restart()
})
watch(() => [p.mode, p.size, p.where, p.grains], restart)
watch(theme, () => invalidate())

function reset() {
  resetParams()
  restart()
}

const series = computed<PlotSeries[]>(() => [
  { label: 'measured P(s)', color: 0, length: BINS, at: (i) => hist[i]! },
  {
    label: 's^−τ',
    color: 1,
    length: BINS,
    at: (i) => {
      // The fitted line, through the first bin's value.
      const t = status.value.slope
      const first = hist[0]!
      if (!Number.isFinite(t) || !Number.isFinite(first)) return NaN
      const maxS = Math.max(2, status.value.largest + 1)
      const lo = 0
      const w = Math.log(maxS) / BINS
      const c = (b: number) => Math.exp(lo + (b + 0.5) * w)
      return first * (c(i) / c(0)) ** t
    },
  },
])
const modeLabels = { drive: 'Drop grains', pile: 'One big pile', identity: 'The identity' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Sandpile: self-organised criticality"
    lede="Drop grains one at a time; any cell holding four topples, sending one to each neighbour. The pile tunes itself to a critical state where avalanches of every size happen, with no knob turned."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main pixel"
      :width="p.size"
      :height="p.size"
      :style="{ aspectRatio: '1', width: 'min(100%, 600px)', height: 'auto', margin: '0 auto', display: 'block' }"
      role="img"
      :aria-label="`A ${p.size} by ${p.size} sandpile holding ${status.grains} grains, mean height ${status.mean.toFixed(3)}.`"
    />
    <LinePlot
      v-if="p.mode === 'drive'"
      :series="series"
      :version="plotVersion"
      title="Avalanche size distribution P(s), log–log, from 1 topple to the largest seen"
      log-y
      :height="120"
    />

    <template #readouts>
      <span>grains <b>{{ status.grains.toLocaleString('en') }}</b></span>
      <span>mean height <b>{{ status.mean.toFixed(3) }}</b> (critical 17/8 = 2.125)</span>
      <template v-if="p.mode === 'drive'">
        <span v-if="filling"><b>filling to the critical state…</b></span>
        <span>{{ dropped.toLocaleString('en') }} dropped, largest avalanche <b>{{ status.largest.toLocaleString('en') }}</b> topples</span>
        <span v-if="Number.isFinite(status.slope)">power law P(s) ∝ s<sup>−{{ (-status.slope).toFixed(2) }}</sup></span>
      </template>
      <template v-else>
        <span>{{ status.topplings.toLocaleString('en') }} topplings</span>
        <span><b>{{ status.done ? 'stable' : p.mode === 'identity' ? `toppling (stage ${phase + 1} of 2)` : 'toppling' }}</b></span>
        <span v-if="status.lost > 0">{{ status.lost.toLocaleString('en') }} grains fell off the edge</span>
      </template>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.mode" label="Experiment" :options="sandpileSpecs.mode.options" :labels="modeLabels" />
      <RangeControl v-model="p.size" label="Grid size" unit="cells" :spec="sandpileSpecs.size" />
      <template v-if="p.mode === 'drive'">
        <ChoiceControl v-model="p.where" label="Grains land" :options="sandpileSpecs.where.options" :labels="{ random: 'Anywhere at random', centre: 'On the centre' }" />
        <RangeControl v-model="p.rate" label="Grains per frame" :spec="sandpileSpecs.rate" />
      </template>
      <RangeControl v-if="p.mode === 'pile'" v-model="p.grains" label="Grains on the centre, log₂" :spec="sandpileSpecs.grains" :hint="`${(2 ** p.grains).toLocaleString('en')} grains`" />
      <RangeControl v-if="p.mode !== 'drive'" v-model="p.speed" label="Cells toppled per frame" :spec="sandpileSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        Bak, Tang and Wiesenfeld's rule (1987): every cell holds a whole number of grains. When a cell
        reaches 4 it topples, giving one grain to each of its four neighbours; that may make them topple in
        turn. Grains pushed over the edge are lost. Colours show heights 0 to 3, and cells that just
        toppled glow.
      </p>
      <p>
        Drop grains slowly and the pile fills until it sits in a <b>critical state</b>, with mean height close
        to <TexMath expr="17/8" />. There, the number of topplings <TexMath expr="s" /> caused by one grain has
        no typical size: its distribution is a power law,
      </p>
      <TexMath display expr="P(s) \propto s^{-\tau},\qquad \tau \approx 1.1\text{–}1.3 \text{ on grids this size}," />
      <p>
        cut off only by the size of the grid. No parameter was tuned to get there; the dynamics found the
        critical point on its own. That is <b>self-organised criticality</b>, offered as a picture of
        earthquakes (the Gutenberg–Richter law), forest fires and solar flares.
      </p>
      <h3>Order doesn't matter</h3>
      <p>
        Dhar showed that the final pile doesn't depend on the order in which unstable cells topple, nor on
        the order grains are added. So "add two piles and topple" is a well-defined operation, and the
        stable piles reachable from the critical state form a group. Its zero, the identity, is the
        fractal shown in the third experiment; it is computed as <TexMath expr="(6 - 6^\circ)^\circ" />, where
        <TexMath expr="^\circ" /> means "topple until stable".
      </p>
      <p>
        The tests check grain conservation, that sequential and parallel toppling give identical piles and
        toppling counts, the square's symmetry of a single-site pile, that the identity satisfies
        <TexMath expr="e + e = e" />, the mean height and the avalanche exponent, and that a paused and resumed
        relaxation gives the same result.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.pixel {
  aspect-ratio: 1;
  max-height: 600px;
  width: auto;
  max-width: 100%;
  margin: 0 auto;
  display: block;
  image-rendering: pixelated;
}
</style>
