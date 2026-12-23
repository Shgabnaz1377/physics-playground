<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { hexToRgb } from '@/lib/colormap'
import { mulberry32 } from '@/lib/random'
import { createChain, effectiveSampleSize, hmc, makeTarget, metropolis, type Chain, type Target, type TargetName } from '@/physics/mcmc'
import { mcmcSpecs, type Method } from './params'
import { experiments } from './experiments'

/** Samples kept on screen. */
const KEEP = 4000
/** Trace length in the plot. */
const TRACE = 300
/** Samples used for the running effective sample size. */
const ESS_WINDOW = 2000
const DENSITY_RES = 160

const { values: p, resetParams } = useUrlParams(mcmcSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => {
  densityKey = ''
  invalidate()
})
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let target: Target = makeTarget(p.target)
let chain: Chain = createChain(target, 0, 0)
let rnd = mulberry32(7)
const xs = new Float32Array(KEEP)
const ys = new Float32Array(KEEP)
let count = 0
let sumX = 0
let sumY = 0
let sumXX = 0
let sumYY = 0
let lastPath: number[] = []
let lastProposal: { x: number; y: number; ok: boolean } | null = null
let acc = 0
let frame = 0
const traceVersion = ref(0)
const stats = ref({ steps: 0, acceptance: NaN, ess: NaN, meanX: NaN, meanY: NaN, varX: NaN, varY: NaN })

const START: Record<TargetName, [number, number]> = {
  gaussian: [2.5, -2.5],
  banana: [4, -2],
  donut: [2.5, 0],
  'two-modes': [2.5, 0],
}

function restart() {
  target = makeTarget(p.target)
  const [x, y] = START[p.target]
  chain = createChain(target, x, y)
  rnd = mulberry32(7)
  count = 0
  sumX = sumY = sumXX = sumYY = 0
  lastPath = []
  lastProposal = null
  acc = 0
  densityKey = ''
  sync()
  invalidate()
}

function record() {
  const i = count % KEEP
  xs[i] = chain.x
  ys[i] = chain.y
  count++
  sumX += chain.x
  sumY += chain.y
  sumXX += chain.x * chain.x
  sumYY += chain.y * chain.y
}

function sync() {
  const n = count
  const meanX = n ? sumX / n : NaN
  const meanY = n ? sumY / n : NaN
  let ess = NaN
  const w = Math.min(n, ESS_WINDOW)
  if (w >= 50) {
    const s = new Float64Array(w)
    for (let k = 0; k < w; k++) s[k] = xs[(n - w + k) % KEEP]!
    // Per 1000 steps, so slow and fast chains compare fairly.
    ess = (effectiveSampleSize(s, Math.min(400, w - 1)) / w) * 1000
  }
  stats.value = {
    steps: chain.steps,
    acceptance: chain.steps ? chain.accepted / chain.steps : NaN,
    ess,
    meanX,
    meanY,
    varX: n > 1 ? sumXX / n - meanX * meanX : NaN,
    varY: n > 1 ? sumYY / n - meanY * meanY : NaN,
  }
  traceVersion.value++
}

function stepChain(method: Method, keepPath: boolean) {
  if (method === 'hmc') {
    const path: number[] = []
    const r = hmc(chain, target, p.eps, p.L, rnd, keepPath ? path : undefined)
    if (keepPath) lastPath = path
    lastProposal = { x: r.px, y: r.py, ok: r.accepted }
  } else {
    const r = metropolis(chain, target, p.step, rnd)
    lastPath = []
    lastProposal = { x: r.px, y: r.py, ok: r.accepted }
  }
  record()
}

function step(dt: number) {
  acc += dt * p.speed
  const n = Math.floor(acc)
  acc -= n
  if (!n) return
  // Keep a frame under ~10 ms however fast the chain is asked to run.
  const t0 = performance.now()
  for (let k = 0; k < n; k++) {
    stepChain(p.method, k === n - 1)
    if (performance.now() - t0 > 10) break
  }
  if (++frame % 4 === 0 || p.speed < 40) sync()
}

// --- Density backdrop, rendered once per target, theme and size.
let densityKey = ''
const density = document.createElement('canvas')
function renderDensity(w: number, h: number) {
  const key = `${p.target}|${w}x${h}|${colors.value.bg}|${colors.value.series[1]}`
  if (key === densityKey) return
  densityKey = key
  const rw = DENSITY_RES
  const rh = Math.max(2, Math.round((DENSITY_RES * h) / Math.max(1, w)))
  density.width = rw
  density.height = rh
  const g = density.getContext('2d')!
  const img = g.createImageData(rw, rh)
  const [x0, x1, y0, y1] = target.view
  const lp = new Float64Array(rw * rh)
  let max = -Infinity
  for (let j = 0; j < rh; j++)
    for (let i = 0; i < rw; i++) {
      const v = target.logp(x0 + ((i + 0.5) / rw) * (x1 - x0), y1 - ((j + 0.5) / rh) * (y1 - y0))
      lp[j * rw + i] = v
      if (v > max) max = v
    }
  const bg = hexToRgb(colors.value.bg)
  const fg = hexToRgb(colors.value.series[1])
  for (let k = 0; k < lp.length; k++) {
    const t = Math.sqrt(Math.exp(lp[k]! - max)) * 0.55
    img.data[4 * k] = bg[0] + (fg[0] - bg[0]) * t
    img.data[4 * k + 1] = bg[1] + (fg[1] - bg[1]) * t
    img.data[4 * k + 2] = bg[2] + (fg[2] - bg[2]) * t
    img.data[4 * k + 3] = 255
  }
  g.putImageData(img, 0, 0)
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  if (w < 2 || h < 2) return
  renderDensity(w, h)
  c.imageSmoothingEnabled = true
  c.drawImage(density, 0, 0, w, h)
  const [x0, x1, y0, y1] = target.view
  const X = (x: number) => ((x - x0) / (x1 - x0)) * w
  const Y = (y: number) => h - ((y - y0) / (y1 - y0)) * h

  c.fillStyle = col.fg
  c.globalAlpha = 0.55
  const n = Math.min(count, KEEP)
  for (let i = 0; i < n; i++) c.fillRect(X(xs[i]!) - 1, Y(ys[i]!) - 1, 2, 2)
  c.globalAlpha = 1

  // The chain's recent path.
  if (count > 1) {
    c.strokeStyle = col.muted
    c.lineWidth = 1
    c.beginPath()
    const m = Math.min(count, 25)
    for (let k = 0; k < m; k++) {
      const i = (count - m + k) % KEEP
      if (k === 0) c.moveTo(X(xs[i]!), Y(ys[i]!))
      else c.lineTo(X(xs[i]!), Y(ys[i]!))
    }
    c.stroke()
  }
  if (lastPath.length > 2) {
    c.strokeStyle = col.accent
    c.lineWidth = 2
    c.beginPath()
    for (let i = 0; i < lastPath.length; i += 2) {
      if (i === 0) c.moveTo(X(lastPath[0]!), Y(lastPath[1]!))
      else c.lineTo(X(lastPath[i]!), Y(lastPath[i + 1]!))
    }
    c.stroke()
  }
  if (lastProposal && !lastProposal.ok) {
    const px = X(lastProposal.x)
    const py = Y(lastProposal.y)
    c.strokeStyle = '#e5484d'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(px - 5, py - 5)
    c.lineTo(px + 5, py + 5)
    c.moveTo(px + 5, py - 5)
    c.lineTo(px - 5, py + 5)
    c.stroke()
  }
  c.fillStyle = col.accent
  c.strokeStyle = col.bg
  c.lineWidth = 2
  c.beginPath()
  c.arc(X(chain.x), Y(chain.y), 6, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(() => [p.target, p.method], restart)
watch(() => [p.step, p.eps, p.L], () => {
  // A new step size starts a fresh tally, so the readouts describe the new setting.
  restart()
})
restart()

function reset() {
  resetParams()
  restart()
}

const traceSeries = computed<PlotSeries[]>(() => {
  void traceVersion.value
  const n = Math.min(count, TRACE)
  return [
    {
      label: 'x along the chain',
      color: 0,
      length: TRACE,
      at: (i) => (i < TRACE - n ? NaN : xs[(count - TRACE + i + KEEP * 4) % KEEP]!),
    },
  ]
})
const traceRefs = computed(() => (Number.isFinite(target.mean[0]) ? [{ y: target.mean[0], label: 'true mean' }] : []))
const traceRange = computed(() => [target.view[0], target.view[1]] as const)

const targetLabels: Record<TargetName, string> = {
  gaussian: 'Narrow ridge',
  banana: 'Banana',
  donut: 'Ring',
  'two-modes': 'Two modes',
}
const methodLabels: Record<Method, string> = { metropolis: 'Metropolis', hmc: 'Hamiltonian' }
const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '…')
const truth = computed(() => {
  void p.target
  return target
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Markov chain Monte Carlo"
    lede="How do you draw samples from a distribution you can only evaluate point by point? Take a random walk that accepts or rejects each step, and its path fills in the shape. Then give it momentum, and it fills in far faster."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main mcmc"
      role="img"
      :aria-label="`${methodLabels[p.method]} sampling of the ${targetLabels[p.target]} distribution: ${stats.steps} steps, acceptance ${fmt(stats.acceptance * 100, 0)} percent.`"
    />
    <LinePlot :series="traceSeries" :version="traceVersion" :title="`Trace: x over the last ${TRACE} steps`" :y-min="traceRange[0]" :y-max="traceRange[1]" :ref-lines="traceRefs" :height="110" />

    <template #readouts>
      <span>steps <b>{{ stats.steps }}</b></span>
      <span>accepted <b>{{ fmt(stats.acceptance * 100, 0) }}%</b></span>
      <span>effective samples <b>{{ fmt(stats.ess, 0) }}</b> per 1000 steps</span>
      <span>mean (<b>{{ fmt(stats.meanX) }}</b>, <b>{{ fmt(stats.meanY) }}</b>)<template v-if="Number.isFinite(truth.mean[0])">, true ({{ truth.mean[0] }}, {{ truth.mean[1] }})</template></span>
      <span v-if="Number.isFinite(truth.variance[0])">variance x <b>{{ fmt(stats.varX) }}</b> (true {{ fmt(truth.variance[0]) }}), y <b>{{ fmt(stats.varY) }}</b> (true {{ fmt(truth.variance[1]) }})</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.target" label="Distribution" :options="mcmcSpecs.target.options" :labels="targetLabels" />
      <ChoiceControl v-model="p.method" label="Sampler" :options="mcmcSpecs.method.options" :labels="methodLabels" />
      <RangeControl v-if="p.method === 'metropolis'" v-model="p.step" label="Proposal size" :spec="mcmcSpecs.step" />
      <template v-else>
        <RangeControl v-model="p.eps" label="Leapfrog step ε" :spec="mcmcSpecs.eps" />
        <RangeControl v-model="p.L" label="Leapfrog steps per proposal" :spec="mcmcSpecs.L" />
      </template>
      <RangeControl v-model="p.speed" label="Chain steps per second" :spec="mcmcSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        Bayesian statistics, statistical physics and machine learning all need averages over a probability density
        <TexMath expr="p(x)" /> that is known only up to a constant. Markov chain Monte Carlo builds a random walk whose
        long-run distribution is exactly <TexMath expr="p" />, so averages along the walk converge to averages over
        <TexMath expr="p" />.
      </p>
      <p>
        <b>Metropolis</b> (1953) proposes a random step and accepts it with probability
      </p>
      <TexMath display expr="\alpha = \min\!\left(1, \frac{p(x')}{p(x)}\right)." />
      <p>
        Steps uphill are always taken, steps downhill only sometimes; that rule (detailed balance) is what makes
        <TexMath expr="p" /> the walk's equilibrium. A rejected step leaves the chain where it is, and the old point counts
        again. Small steps are nearly always accepted but go nowhere; large ones are nearly always rejected.
      </p>
      <p>
        <b>Hamiltonian Monte Carlo</b> treats <TexMath expr="-\log p" /> as a potential energy, gives the point a random
        momentum <TexMath expr="m" />, and lets it roll without friction under
        <TexMath expr="H = -\log p(q) + \tfrac12 |m|^2" /> for <TexMath expr="L" /> leapfrog steps (the highlighted curve). The
        leapfrog scheme is reversible and keeps volume, and energy is nearly conserved, so the far end of the trajectory is
        accepted with probability <TexMath expr="\min(1, e^{-\Delta H})" />, usually close to 1. It is the engine of Stan
        and PyMC.
      </p>
      <p>
        Successive samples are correlated. The <b>effective sample size</b> counts how many independent draws they are
        worth: <TexMath expr="n/\tau" />, with the integrated autocorrelation time
        <TexMath expr="\tau = 1 + 2\sum_k \rho_k" />. The tests check the gradients, that Metropolis and HMC recover the true
        means and variances, that leapfrog is reversible with an energy error falling as <TexMath expr="\varepsilon^2" />,
        that HMC mixes at least five times better on the narrow ridge, and the effective sample size of independent and
        AR(1) series.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.mcmc {
  aspect-ratio: 4 / 3;
  max-height: 560px;
}
</style>
