<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import { experiments } from './experiments'
import RangeControl from '@/components/RangeControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import LinePlot, { type PlotSeries, type RefLine } from '@/components/LinePlot.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { RollingSeries } from '@/lib/series'
import { mulberry32 } from '@/lib/random'
import { LorenzCloud, fixedPoints, hopfRho, lyapunov, type LorenzParams } from '@/physics/lorenz'
import { lorenzSpecs } from './params'
import { fitCamera, project } from './draw'

const H = 0.004
const TRAIL = 2500

const { values: p, resetParams } = useUrlParams(lorenzSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const params = (): LorenzParams => ({ sigma: p.sigma, rho: p.rho, beta: p.beta })
let cloud = new LorenzCloud(p.cloud, params())
const lead = new LorenzCloud(1, params())
const trail = new Float64Array(3 * TRAIL)
let trailHead = 0
let trailCount = 0
let yaw = 0.7
let time = 0
const spreadSeries = new RollingSeries(900)
const plotVersion = ref(0)
const stats = ref({ t: 0, spread: 0 })
const lambda = ref(Number.NaN)

/** Start every point of the cloud in a tiny ball around the lead point, already on the attractor. */
function restart() {
  const q = params()
  lead.params = q
  lead.pts.set([1, 1, Math.max(q.rho - 1, 1)])
  // Let the lead point fall onto the attractor, then record a stretch of its path so the
  // butterfly is visible from the start, and seed the cloud where the lead point ends up.
  for (let i = 0; i < 1500; i++) lead.step(H)
  trailHead = 0
  trailCount = 0
  for (let i = 0; i < TRAIL; i++) {
    lead.step(H)
    lead.step(H)
    pushTrail()
  }
  cloud = new LorenzCloud(p.cloud, q)
  cloud.seedBall(lead.pts[0]!, lead.pts[1]!, lead.pts[2]!, 10 ** p.logR, mulberry32(7))
  time = 0
  spreadSeries.clear()
  sample()
  scheduleLyapunov()
  invalidate()
}

let lyapTimer: ReturnType<typeof setTimeout> | undefined
function scheduleLyapunov() {
  clearTimeout(lyapTimer)
  lambda.value = Number.NaN
  // Computed off the frame loop, after the sliders settle.
  lyapTimer = setTimeout(() => (lambda.value = lyapunov(params(), { time: 150 })), 250)
}

onBeforeUnmount(() => clearTimeout(lyapTimer))

function sample() {
  const s = cloud.spread()
  spreadSeries.push(Math.max(s, 1e-16))
  stats.value = { t: time, spread: s }
  plotVersion.value++
}

function pushTrail() {
  trail[3 * trailHead] = lead.pts[0]!
  trail[3 * trailHead + 1] = lead.pts[1]!
  trail[3 * trailHead + 2] = lead.pts[2]!
  trailHead = (trailHead + 1) % TRAIL
  trailCount = Math.min(trailCount + 1, TRAIL)
}

/** Model time per second of wall time at speed 1. */
const RATE = 2

function step(dt: number) {
  const n = Math.max(1, Math.round((dt * p.speed * RATE) / H))
  for (let i = 0; i < n; i++) {
    cloud.step(H)
    lead.step(H)
    time += H
    if (i % 2 === 0) pushTrail()
  }
  if (p.spin && !dragging) yaw += dt * 0.12
  sample()
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const cam = fitCamera(w, h, p.rho, yaw)

  // Fixed points C±.
  c.strokeStyle = col.muted
  c.lineWidth = 1.5
  for (const [x, y, z] of fixedPoints(params())) {
    const [sx, sy] = project(cam, x, y, z)
    c.beginPath()
    c.moveTo(sx - 5, sy - 5)
    c.lineTo(sx + 5, sy + 5)
    c.moveTo(sx - 5, sy + 5)
    c.lineTo(sx + 5, sy - 5)
    c.stroke()
  }

  if (p.trail && trailCount > 1) {
    c.strokeStyle = col.series[0]
    c.globalAlpha = 0.55
    c.lineWidth = 1
    c.beginPath()
    const start = (trailHead - trailCount + TRAIL) % TRAIL
    for (let i = 0; i < trailCount; i++) {
      const k = (start + i) % TRAIL
      const [sx, sy] = project(cam, trail[3 * k]!, trail[3 * k + 1]!, trail[3 * k + 2]!)
      if (i) c.lineTo(sx, sy)
      else c.moveTo(sx, sy)
    }
    c.stroke()
    c.globalAlpha = 1
  }

  c.fillStyle = col.series[1]
  const pts = cloud.pts
  for (let i = 0; i < cloud.count; i++) {
    const [sx, sy] = project(cam, pts[3 * i]!, pts[3 * i + 1]!, pts[3 * i + 2]!)
    c.fillRect(sx - 1, sy - 1, 2, 2)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Drag horizontally to turn the view.
let dragging = false
let lastX = 0
function onDown(e: PointerEvent) {
  dragging = true
  lastX = e.clientX
  canvas.value!.setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (!dragging) return
  yaw += (e.clientX - lastX) * 0.01
  lastX = e.clientX
  invalidate()
}
function onUp() {
  dragging = false
}

watch(() => [p.sigma, p.rho, p.beta, p.cloud, p.logR], restart)
watch(() => [p.trail], () => invalidate())

function reset() {
  resetParams()
  restart()
}

restart()

const series: PlotSeries[] = [
  { label: 'cloud size (rms)', color: 1, get length() { return spreadSeries.length }, at: (i) => spreadSeries.at(i) },
]
const refLines = computed<RefLine[]>(() => [{ y: 10 ** p.logR, label: 'start' }])

const regime = computed(() => {
  const q = params()
  if (q.rho < 1) return 'ρ < 1: everything decays to the origin'
  const hopf = q.sigma > q.beta + 1 ? hopfRho(q) : Infinity
  if (!Number.isFinite(hopf)) return 'σ ≤ β + 1: C± stay stable for every ρ, so the cloud ends up at a fixed point'
  if (q.rho < hopf) return `ρ < ${hopf.toFixed(2)}: C± are stable, so the cloud ends up at a fixed point (after a possibly long chaotic transient)`
  return `ρ > ${hopf.toFixed(2)}: C± are unstable, so the motion stays chaotic`
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Lorenz attractor"
    :lede="`Lorenz's three-variable model of convection. A cloud of ${p.cloud} points starts in a ball ${(10 ** p.logR).toExponential(0)} across and is smeared over the whole butterfly within seconds. Drag to turn it.`"
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main lorenz"
      role="img"
      :aria-label="`Lorenz attractor for sigma ${p.sigma}, rho ${p.rho}, beta ${p.beta}, with a cloud of ${p.cloud} points`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
    <LinePlot :series="series" :version="plotVersion" title="Size of the cloud" log-y :y-min="Math.min(p.logR, -1) - 0.5" :y-max="2" :ref-lines="refLines" :height="130" />

    <template #readouts>
      <span>t = <b>{{ stats.t.toFixed(2) }}</b></span>
      <span>cloud size = <b>{{ stats.spread.toExponential(2) }}</b></span>
      <span>largest Lyapunov exponent λ ≈ <b>{{ Number.isNaN(lambda) ? '…' : lambda.toFixed(3) }}</b></span>
      <span>{{ regime }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.rho" label="Rayleigh number ρ" :spec="lorenzSpecs.rho" />
      <RangeControl v-model="p.sigma" label="Prandtl number σ" :spec="lorenzSpecs.sigma" />
      <RangeControl v-model="p.beta" label="Geometry factor β" :spec="lorenzSpecs.beta" />
      <RangeControl v-model="p.cloud" label="Points in the cloud" :spec="lorenzSpecs.cloud" />
      <RangeControl
        v-model="p.logR"
        label="Starting ball size"
        :spec="lorenzSpecs.logR"
        :format="(v: number) => `1e${v}`"
      />
      <RangeControl v-model="p.speed" label="Speed" :spec="lorenzSpecs.speed" />
      <ToggleControl v-model="p.spin" label="Turn slowly" />
      <ToggleControl v-model="p.trail" label="Trajectory of one point" />
    </template>

    <template #explainer>
      <p>
        In 1963 Edward Lorenz cut a model of a fluid layer heated from below down to three variables:
        <TexMath expr="x" /> measures the convective flow, and <TexMath expr="y, z" /> the temperature
        variations across the layer.
      </p>
      <TexMath display expr="\dot x = \sigma(y - x),\qquad \dot y = x(\rho - z) - y,\qquad \dot z = xy - \beta z" />
      <p>
        <TexMath expr="\rho" /> is the heating (a scaled Rayleigh number), <TexMath expr="\sigma" /> the
        Prandtl number of the fluid and <TexMath expr="\beta" /> a shape factor. With his values
        <TexMath expr="\sigma = 10,\ \beta = 8/3,\ \rho = 28" />, every trajectory ends up on the
        butterfly-shaped <em>strange attractor</em>, looping around one wing a few times before jumping
        to the other in a sequence that never repeats.
      </p>
      <h3>Sensitive dependence</h3>
      <p>
        The cloud starts as a ball a millionth wide. Nearby points separate like
        <TexMath expr="e^{\lambda t}" /> with <TexMath expr="\lambda \approx 0.906" />, so the cloud's size
        grows as a straight line on the log plot until it covers the attractor. That is why weather
        cannot be forecast far ahead: an error of <TexMath expr="10^{-6}" /> becomes order one in about
        <TexMath expr="\ln(10^6)/\lambda \approx 15" /> time units. The readout estimates
        <TexMath expr="\lambda" /> with Benettin's method: follow two nearby trajectories and keep
        renormalising their separation.
      </p>
      <h3>Shrinking volume</h3>
      <p>
        The divergence of the flow is <TexMath expr="-(\sigma + 1 + \beta) \approx -13.7" /> everywhere,
        so any blob of initial conditions loses volume like <TexMath expr="e^{-13.7t}" />. The attractor
        therefore has zero volume: it is a fractal with dimension about 2.06, stretched in one direction
        and squeezed in another, which is exactly what the cloud of points shows.
      </p>
      <h3>Changing ρ</h3>
      <p>
        For <TexMath expr="\rho < 1" /> the fluid does not convect and everything decays to the origin.
        Above 1 two steady convection states appear,
        <TexMath expr="C_\pm = \left(\pm\sqrt{\beta(\rho-1)}, \pm\sqrt{\beta(\rho-1)}, \rho - 1\right)" />,
        marked with crosses. They lose stability at
        <TexMath expr="\rho_H = \sigma(\sigma+\beta+3)/(\sigma-\beta-1) \approx 24.74" />, and above that
        the motion stays chaotic. The tests check the fixed points, <TexMath expr="\rho_H" />, the
        volume contraction rate, decay for <TexMath expr="\rho < 1" />, convergence to <TexMath expr="C_\pm" />
        at <TexMath expr="\rho = 15" />, and <TexMath expr="\lambda" /> between 0.86 and 0.95.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.lorenz {
  aspect-ratio: 16 / 10;
  max-height: 600px;
  cursor: grab;
}
@media (max-width: 600px) {
  .lorenz {
    aspect-ratio: 1 / 1;
  }
}
</style>
