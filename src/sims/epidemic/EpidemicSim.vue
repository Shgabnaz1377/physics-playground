<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries, type RefLine } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useTheme } from '@/composables/useTheme'
import { mulberry32 } from '@/lib/random'
import { unpackRgba } from '@/lib/colormap'
import {
  State,
  createOutbreak,
  finalSize,
  herdThreshold,
  infect,
  seedOutbreak,
  sirCurve,
  stepOutbreak,
  type Outbreak,
  type Sir,
} from '@/physics/epidemic'
import { epidemicSpecs } from './params'
import { experiments } from './experiments'
import { EPI_DARK, EPI_LIGHT } from './colors'

const SEEDS = 5
const MAX_DAYS = 1500

const { values: p, resetParams } = useUrlParams(epidemicSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const { theme } = useTheme()

let rnd = mulberry32(3)
let outbreak: Outbreak = createOutbreak(p.size, p.vaccinated, rnd)
/** Susceptible fraction at the start (everyone but the vaccinated and the seeds). */
const startS = ref(1)
let model: Sir[] = []
/** Daily fractions of the whole population infectious and recovered. */
let infHist: number[] = []
let recHist: number[] = []
let acc = 0
const plotVersion = ref(0)
const status = ref({ day: 0, infectious: 0, ever: 0, peak: 0, peakDay: 0, over: false })
let image: ImageData | null = null
let pixels: Uint32Array | null = null
let ctx: CanvasRenderingContext2D | null = null

const rates = computed(() => ({ R0: p.R0, gamma: 1 / p.days, mixing: p.mixing, contacts: 4 }))
const N = () => p.size * p.size
const unvaccinated = () => N() - outbreak.counts[State.V]

function restart() {
  const n = p.size
  rnd = mulberry32(Math.floor(Math.random() * 2 ** 31))
  outbreak = createOutbreak(n, p.vaccinated, rnd)
  seedOutbreak(outbreak, SEEDS, rnd)
  infHist = []
  recHist = []
  acc = 0
  status.value = { day: 0, infectious: 0, ever: 0, peak: 0, peakDay: 0, over: false }
  if (canvas.value) {
    canvas.value.width = n
    canvas.value.height = n
    image = new ImageData(n, n)
    pixels = new Uint32Array(image.data.buffer)
  }
  remodel()
  record()
  invalidate()
}

/** The mean-field curve from the same starting mix of people. */
function remodel() {
  const c = outbreak.counts
  const start: Sir = { s: c[State.S] / N(), i: c[State.I] / N(), r: 0 }
  startS.value = start.s
  model = sirCurve(start, p.R0, 1 / p.days, Math.min(MAX_DAYS, 60 * p.days + 200))
  plotVersion.value++
}

function record() {
  const c = outbreak.counts
  const inf = c[State.I] / N()
  infHist.push(inf)
  recHist.push(c[State.R] / N())
  const s = status.value
  const peak = inf > s.peak
  status.value = {
    day: outbreak.day,
    infectious: inf,
    ever: (c[State.I] + c[State.R]) / Math.max(1, unvaccinated()),
    peak: peak ? inf : s.peak,
    peakDay: peak ? outbreak.day : s.peakDay,
    over: outbreak.active.length === 0,
  }
}

function step(dt: number) {
  if (outbreak.active.length === 0 || outbreak.day >= MAX_DAYS) return
  acc += dt * p.rate
  const t0 = performance.now()
  while (acc >= 1 && outbreak.active.length && performance.now() - t0 < 12) {
    stepOutbreak(outbreak, rates.value, rnd)
    record()
    acc--
  }
  acc = Math.min(acc, 2)
  plotVersion.value++
}

function draw() {
  if (!ctx || !image || !pixels) return
  const pal = theme.value === 'dark' ? EPI_DARK : EPI_LIGHT
  const st = outbreak.state
  for (let i = 0; i < pixels.length; i++) pixels[i] = pal[st[i]!]!
  ctx.putImageData(image, 0, 0)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Click or drag to infect people.
let dragging = false
function infectAt(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  const n = p.size
  const cx = Math.floor(((e.clientX - r.left) / r.width) * n)
  const cy = Math.floor(((e.clientY - r.top) / r.height) * n)
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx
      const y = cy + dy
      if (x >= 0 && y >= 0 && x < n && y < n) infect(outbreak, y * n + x)
    }
  status.value = { ...status.value, over: false }
  invalidate()
}
function onDown(e: PointerEvent) {
  dragging = true
  canvas.value!.setPointerCapture(e.pointerId)
  infectAt(e)
}
function onMove(e: PointerEvent) {
  if (dragging) infectAt(e)
}
function onUp() {
  dragging = false
}

onMounted(() => {
  ctx = canvas.value!.getContext('2d')
  restart()
})
watch(() => [p.size, p.vaccinated], restart)
watch(
  () => [p.R0, p.days],
  () => remodel(),
)
watch(theme, () => invalidate())

function reset() {
  resetParams()
  restart()
}

const plotLength = computed(() => {
  void plotVersion.value
  // Show at least the mean-field epidemic, and all of the simulated one.
  const tail = model.findIndex((x, d) => d > 5 && x.i < 2e-4 && x.i < model[d - 1]!.i)
  return Math.max(infHist.length, tail > 0 ? tail : model.length, 30)
})
const series = computed<PlotSeries[]>(() => [
  { label: 'infectious', color: 1, length: plotLength.value, at: (d) => infHist[d] ?? NaN },
  { label: 'recovered', color: 0, length: plotLength.value, at: (d) => recHist[d] ?? NaN },
  { label: 'infectious, mean field', color: 2, length: plotLength.value, at: (d) => model[d]?.i ?? NaN },
  { label: 'recovered, mean field', color: 3, length: plotLength.value, at: (d) => model[d]?.r ?? NaN },
])
/** Mean-field fraction of the susceptibles eventually infected. */
const predicted = computed(() => finalSize(p.R0, startS.value))
const refLines = computed<RefLine[]>(() => [{ y: predicted.value * startS.value, label: 'mean-field final size' }])
const threshold = computed(() => herdThreshold(p.R0))
const swatches = computed(() =>
  (theme.value === 'dark' ? EPI_DARK : EPI_LIGHT).map((w) => {
    const [r, g, b] = unpackRgba(w)
    return `rgb(${r}, ${g}, ${b})`
  }),
)
const pct = (x: number, d = 0) => `${(100 * x).toFixed(d)}%`
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Epidemics: SIR on a grid"
    lede="A town of people on a grid, each meeting a few others a day. Infection spreads, people recover and become immune. Compare the outbreak with the textbook SIR curve, and find how many must be vaccinated to stop it."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main town"
      :width="p.size"
      :height="p.size"
      role="img"
      :aria-label="`${p.size} by ${p.size} grid of people on day ${status.day}: ${pct(status.infectious, 1)} infectious, ${pct(status.ever)} of the unvaccinated infected so far. Click to infect people.`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
    <div class="legend" aria-hidden="true">
      <span v-for="(name, j) in ['susceptible', 'infectious', 'recovered', 'vaccinated']" :key="name"><i class="sw" :style="{ background: swatches[j] }" />{{ name }}</span>
    </div>
    <LinePlot
      :series="series"
      :version="plotVersion"
      title="Fraction of the town infectious and recovered each day, against the mean-field SIR curves"
      :y-min="0"
      :y-max="1"
      :ref-lines="refLines"
      :height="140"
    />

    <template #readouts>
      <span>day <b>{{ status.day }}</b></span>
      <span>infectious now <b>{{ pct(status.infectious, 1) }}</b>, peak <b>{{ pct(status.peak, 1) }}</b> on day {{ status.peakDay }}</span>
      <span>ever infected <b>{{ pct(status.ever) }}</b> of the unvaccinated (mean field {{ pct(predicted) }})</span>
      <span>herd immunity at <b>{{ pct(threshold) }}</b> immune, {{ p.vaccinated >= threshold ? 'reached by vaccination' : 'not reached by vaccination' }}</span>
      <span v-if="status.over"><b>over</b> after {{ status.day }} days</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.R0" label="Basic reproduction number R0" :spec="epidemicSpecs.R0" />
      <RangeControl v-model="p.days" label="Infectious for" unit="days" :spec="epidemicSpecs.days" />
      <RangeControl v-model="p.mixing" label="Contacts with strangers" :spec="epidemicSpecs.mixing" :hint="`${pct(p.mixing)} of contacts are with a random person anywhere, the rest with a neighbour`" />
      <RangeControl v-model="p.vaccinated" label="Vaccinated" :spec="epidemicSpecs.vaccinated" :hint="pct(p.vaccinated)" />
      <RangeControl v-model="p.size" label="Town size" unit="people a side" :spec="epidemicSpecs.size" />
      <RangeControl v-model="p.rate" label="Days per second" :spec="epidemicSpecs.rate" />
      <button type="button" class="btn" @click="restart">New outbreak</button>
    </template>

    <template #explainer>
      <p>
        Kermack and McKendrick's SIR model (1927) splits a population into the <b>susceptible</b> <TexMath expr="s" />,
        <b>infectious</b> <TexMath expr="i" /> and <b>recovered</b> <TexMath expr="r" />. If everyone is equally likely to meet
        everyone,
      </p>
      <TexMath display expr="\dot s = -\beta s i,\qquad \dot i = \beta s i - \gamma i,\qquad \dot r = \gamma i,\qquad R_0 = \beta/\gamma ." />
      <p>
        An outbreak grows while <TexMath expr="R_0 s > 1" />, so it peaks when the susceptible fraction falls to
        <TexMath expr="1/R_0" />, the <b>herd-immunity threshold</b>. It doesn't stop there: the people already infectious go on
        infecting, and the epidemic overshoots. The fraction <TexMath expr="z" /> eventually infected solves
      </p>
      <TexMath display expr="z = 1 - e^{-R_0 z}," />
      <p>
        about 80 % at <TexMath expr="R_0 = 2" /> and 89 % at 2.5. Vaccinating a fraction <TexMath expr="v" /> at random replaces
        <TexMath expr="R_0" /> by <TexMath expr="R_0 (1 - v)" />, which is why <TexMath expr="v > 1 - 1/R_0" /> stops an epidemic
        before it starts.
      </p>
      <h3>The grid</h3>
      <p>
        Here each person lives on a square of a grid. Every day each infectious person makes 4 contacts: one of the 24 people in the 5 × 5 block around them, or
        with the "strangers" probability a random person anywhere. Each contact with a susceptible infects with probability
        <TexMath expr="R_0 \gamma / 4" />, and an infectious person recovers with probability <TexMath expr="\gamma" /> a day. With
        all contacts random this is the mean-field model, and the simulated curves follow the smooth ones. With local contacts,
        infected people mostly meet each other and the already-recovered, so the epidemic moves as a slow front, takes several
        times as long and, for modest <TexMath expr="R_0" />, infects fewer. A few long-range contacts are enough to plant outbreaks
        far ahead of the front and bring back most of the mean-field speed.
      </p>
      <p>
        The tests check the final-size equation, that the mean-field curves conserve people, peak at the predicted height and end at
        the predicted size, that a fully mixed simulation of 14 400 people ends within 2 % of the mean-field size, that local
        contacts spread less, that vaccination above the threshold stops an outbreak and below it shrinks one as predicted, and that
        the running counts always match the grid.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.town {
  aspect-ratio: 1;
  width: min(100%, 560px);
  height: auto;
  margin: 0 auto;
  display: block;
  image-rendering: pixelated;
  border-radius: 6px;
  touch-action: none;
  cursor: crosshair;
}
.legend {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  justify-content: center;
  font-size: 0.8rem;
  color: var(--fg-muted);
  margin: 0.4rem 0;
}
.sw {
  display: inline-block;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 2px;
  margin-right: 0.3rem;
  vertical-align: -1px;
  border: 1px solid var(--border);
}
</style>
