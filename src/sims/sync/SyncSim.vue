<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors, useTheme } from '@/composables/useTheme'
import { DIVERGING_DARK, DIVERGING_LIGHT, buildLut, lutIndex, unpackRgba } from '@/lib/colormap'
import { RollingSeries } from '@/lib/series'
import { mulberry32 } from '@/lib/random'
import { criticalCoupling, frequencies, incoherent, order, steadyR, step as kStep, workspace } from '@/physics/kuramoto'
import { syncSpecs } from './params'
import { experiments } from './experiments'

const DT = 0.05
const K_MAX = 4

const { values: p, resetParams } = useUrlParams(syncSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const { theme } = useTheme()
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const luts = { light: buildLut(DIVERGING_LIGHT), dark: buildLut(DIVERGING_DARK) }

let seed = 1
let omega = frequencies(p.n, p.dist, p.width)
let theta = incoherent(p.n, mulberry32(seed))
let work = workspace(p.n)
let acc = 0
let sweepDir = 1
const t = ref(0)
const r = ref(0)
const psi = ref(0)
/** r averaged over the last few time units, for the dot on the r(K) diagram. */
const rAvg = ref(0)
const history = new RollingSeries(600)
const plotVersion = ref(0)
/** Recent (K, r̄) points, drawn as a fading trail on the diagram. */
const trail: [number, number][] = []

function rebuild(keepPhases: boolean) {
  omega = frequencies(p.n, p.dist, p.width)
  if (!keepPhases || theta.length !== p.n) theta = incoherent(p.n, mulberry32(++seed))
  work = workspace(p.n)
  ;[r.value, psi.value] = order(theta)
  invalidate()
}

function scramble() {
  theta = incoherent(p.n, mulberry32(++seed))
  history.clear()
  trail.length = 0
  t.value = 0
  rAvg.value = order(theta)[0]
  plotVersion.value++
  invalidate()
}

function step(dt: number) {
  acc = Math.min(acc + dt * 3 * p.speed, 2)
  while (acc >= DT) {
    kStep(theta, omega, p.k, DT, work)
    acc -= DT
    t.value += DT
    const [rr] = order(theta)
    rAvg.value += (rr - rAvg.value) * (DT / 4)
    if (p.sweep) {
      // Raise K slowly to the top of the range, then lower it again.
      let k = p.k + sweepDir * DT * 0.02 * 4
      if (k >= K_MAX) {
        k = K_MAX
        sweepDir = -1
      } else if (k <= 0) {
        k = 0
        sweepDir = 1
      }
      p.k = Math.round(k * 1e4) / 1e4
    }
  }
  ;[r.value, psi.value] = order(theta)
  history.push(r.value)
  trail.push([p.k, rAvg.value])
  if (trail.length > 400) trail.shift()
  plotVersion.value++
}

function rgb(word: number): string {
  const [rr, g, b] = unpackRgba(word)
  return `rgb(${rr},${g},${b})`
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  const wide = w > h * 1.3
  const circleBox = wide ? { x: 0, y: 0, w: w * 0.5, h } : { x: 0, y: 0, w, h: h * 0.58 }
  const diagBox = wide ? { x: w * 0.53, y: 16, w: w * 0.44, h: h - 48 } : { x: 44, y: h * 0.6 + 10, w: w - 60, h: h * 0.4 - 40 }

  // The oscillators on the unit circle, coloured by natural frequency.
  const R = Math.min(circleBox.w, circleBox.h) * 0.4
  const cx = circleBox.x + circleBox.w / 2
  const cy = circleBox.y + circleBox.h / 2
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.arc(cx, cy, R, 0, 2 * Math.PI)
  c.stroke()
  const lut = luts[theme.value]
  const scale = Math.max(p.width, 0.05) * 2
  const locked = p.k * r.value
  const dot = Math.max(1.5, Math.min(4, 60 / Math.sqrt(p.n)))
  for (let i = 0; i < theta.length; i++) {
    const isLocked = Math.abs(omega[i]!) <= locked
    const rad = isLocked ? R : R * 1.1
    c.fillStyle = rgb(lut[lutIndex(omega[i]!, -scale, scale)]!)
    c.beginPath()
    c.arc(cx + rad * Math.cos(theta[i]!), cy - rad * Math.sin(theta[i]!), dot, 0, 2 * Math.PI)
    c.fill()
  }
  // Order parameter r e^{iψ}.
  c.strokeStyle = col.fg
  c.fillStyle = col.fg
  c.lineWidth = 3
  const ex = cx + R * r.value * Math.cos(psi.value)
  const ey = cy - R * r.value * Math.sin(psi.value)
  c.beginPath()
  c.moveTo(cx, cy)
  c.lineTo(ex, ey)
  c.stroke()
  c.beginPath()
  c.arc(ex, ey, 4, 0, 2 * Math.PI)
  c.fill()
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  c.fillStyle = col.muted
  c.fillText('inner ring: locked (|ω| ≤ K r)   outer ring: drifting', circleBox.x + 8, circleBox.y + 6)

  // r against K: theory for N → ∞ and where the simulation is.
  const X = (k: number) => diagBox.x + (k / K_MAX) * diagBox.w
  const Y = (rr: number) => diagBox.y + diagBox.h - rr * diagBox.h
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(X(0), Y(0))
  c.lineTo(X(K_MAX), Y(0))
  c.moveTo(X(0), Y(0))
  c.lineTo(X(0), Y(1))
  c.stroke()
  c.fillStyle = col.muted
  c.textBaseline = 'top'
  c.fillText('r', X(0) - 14, Y(1))
  c.textAlign = 'right'
  c.textBaseline = 'bottom'
  c.fillText('coupling K →', X(K_MAX), Y(0) - 4)
  c.textBaseline = 'top'
  c.textAlign = 'left'
  for (const k of [0, 1, 2, 3, 4]) c.fillText(String(k), X(k) - 3, Y(0) + 4)
  c.strokeStyle = col.accent
  c.lineWidth = 2
  c.beginPath()
  for (let i = 0; i <= 160; i++) {
    const k = (i / 160) * K_MAX
    const rr = p.width === 0 ? (k > 0 ? 1 : 0) : curve.value[i]!
    if (i) c.lineTo(X(k), Y(rr))
    else c.moveTo(X(k), Y(rr))
  }
  c.stroke()
  const kc = p.width === 0 ? 0 : criticalCoupling(p.dist, p.width)
  if (kc <= K_MAX) {
    c.setLineDash([3, 3])
    c.strokeStyle = col.muted
    c.beginPath()
    c.moveTo(X(kc), Y(0))
    c.lineTo(X(kc), Y(1))
    c.stroke()
    c.setLineDash([])
    c.fillStyle = col.muted
    c.fillText('K_c', X(kc) + 3, Y(1))
  }
  trail.forEach(([k, rr], i) => {
    c.globalAlpha = (i / trail.length) * 0.5
    c.fillStyle = col.series[1]
    c.fillRect(X(k) - 1, Y(rr) - 1, 2, 2)
  })
  c.globalAlpha = 1
  c.fillStyle = col.series[1]
  c.beginPath()
  c.arc(X(p.k), Y(rAvg.value), 5, 0, 2 * Math.PI)
  c.fill()
}

const curve = computed(() => {
  const out: number[] = []
  for (let i = 0; i <= 160; i++) out.push(p.width === 0 ? 1 : steadyR(p.dist, p.width, (i / 160) * K_MAX))
  return out
})

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(() => [p.n, p.dist, p.width], () => rebuild(true))
watch(
  () => [p.k, p.sweep],
  () => invalidate(),
)

function reset() {
  resetParams()
  rebuild(false)
  scramble()
}

const kc = computed(() => (p.width === 0 ? 0 : criticalCoupling(p.dist, p.width)))
const rTheory = computed(() => (p.width === 0 ? 1 : steadyR(p.dist, p.width, p.k)))
const lockedFraction = computed(() => {
  void r.value
  let n = 0
  for (let i = 0; i < omega.length; i++) if (Math.abs(omega[i]!) <= p.k * rAvg.value) n++
  return n / omega.length
})
const series = computed<PlotSeries[]>(() => [
  { label: 'r(t)', color: 1, get length() { return history.length }, at: (i) => history.at(i) },
])
const refLines = computed(() => (rTheory.value > 0 ? [{ y: rTheory.value, label: 'N → ∞' }] : []))
const distLabels = { lorentzian: 'Lorentzian (width γ)', gaussian: 'Gaussian (width σ)', uniform: 'Uniform (half-width)' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Synchronisation: the Kuramoto model"
    lede="Hundreds of oscillators, each with its own natural frequency, all gently pulled towards the crowd. Raise the coupling past a critical value and a synchronised cluster suddenly forms, like fireflies flashing together or applause falling into step."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main sync"
      role="img"
      :aria-label="`${p.n} oscillators on a circle with coupling K = ${p.k.toFixed(2)}; order parameter r = ${r.toFixed(2)}. Beside it, r against K with the theory curve.`"
    />
    <LinePlot :series="series" :version="plotVersion" title="Order parameter r over time" :y-min="0" :y-max="1" :ref-lines="refLines" :height="110" />

    <template #readouts>
      <span>K = <b>{{ p.k.toFixed(2) }}</b>, K<sub>c</sub> = 2/πg(0) = <b>{{ kc.toFixed(3) }}</b></span>
      <span>r = <b>{{ rAvg.toFixed(3) }}</b> (averaged), theory for N → ∞ <b>{{ rTheory.toFixed(3) }}</b></span>
      <span>locked: <b>{{ (lockedFraction * 100).toFixed(0) }} %</b> of oscillators</span>
      <span>t = {{ t.toFixed(0) }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.k" label="Coupling K" :spec="syncSpecs.k" />
      <ToggleControl v-model="p.sweep" label="Sweep K slowly up and down" />
      <ChoiceControl v-model="p.dist" label="Spread of natural frequencies" :options="syncSpecs.dist.options" :labels="distLabels" />
      <RangeControl v-model="p.width" label="Frequency spread" :spec="syncSpecs.width" />
      <RangeControl v-model="p.n" label="Number of oscillators N" :spec="syncSpecs.n" />
      <RangeControl v-model="p.speed" label="Speed" :spec="syncSpecs.speed" />
      <button type="button" class="btn" @click="scramble">Scramble phases</button>
    </template>

    <template #explainer>
      <p>
        Each oscillator has a phase <TexMath expr="\theta_i" /> and a natural frequency
        <TexMath expr="\omega_i" />, and feels every other one through a sine coupling:
      </p>
      <TexMath display expr="\dot\theta_i = \omega_i + \frac{K}{N}\sum_{j=1}^{N} \sin(\theta_j - \theta_i) = \omega_i + K r \sin(\psi - \theta_i), \qquad r e^{i\psi} = \frac1N \sum_j e^{i\theta_j}." />
      <p>
        The order parameter <TexMath expr="r" /> (the arrow) measures how bunched the phases are. The
        second form shows that each oscillator only sees the crowd's average, pulling with strength
        <TexMath expr="Kr" />: the more synchronised the crowd, the harder it pulls, a feedback that
        causes a phase transition. Oscillators with <TexMath expr="|\omega_i| \le Kr" /> lock to the
        crowd (inner ring); faster ones keep slipping round (outer ring).
      </p>
      <p>
        Kuramoto showed that for <TexMath expr="N \to \infty" /> synchrony appears at
        <TexMath expr="K_c = 2/\pi g(0)" />, where <TexMath expr="g" /> is the distribution of natural
        frequencies. For a Lorentzian of width <TexMath expr="\gamma" /> the answer is exact,
        <TexMath expr="r = \sqrt{1 - 2\gamma/K}" />; for other shapes the curve comes from the
        self-consistency condition <TexMath expr="1 = K\int_{-\pi/2}^{\pi/2} \cos^2\theta\, g(Kr\sin\theta)\,d\theta" />.
        A uniform spread gives an abrupt jump to <TexMath expr="r = \pi/4" />. The frequencies here sit at
        the quantiles of the distribution rather than being drawn at random, so even a few hundred
        oscillators follow the infinite-N theory closely.
      </p>
      <p>
        The tests check the quantiles and the error function behind the Gaussian ones, that r stays near
        zero below <TexMath expr="K_c" /> and reaches <TexMath expr="\sqrt{1 - 2\gamma/K}" /> within 0.03
        above it, the Gaussian self-consistent value, that exactly the oscillators with
        <TexMath expr="|\omega| \le Kr" /> lock, and that identical oscillators synchronise fully.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.sync {
  aspect-ratio: 2 / 1;
  max-height: 520px;
}
@media (max-width: 600px) {
  .sync {
    aspect-ratio: 3 / 4;
  }
}
.btn {
  justify-self: start;
}
</style>
