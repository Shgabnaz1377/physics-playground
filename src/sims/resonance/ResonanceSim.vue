<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { RollingSeries } from '@/lib/series'
import { Driven, linearAmplitude, linearLag, qualityFactor, type DrivenParams } from '@/physics/driven'
import { OMEGA0, W_MAX, W_MIN, resonanceSpecs } from './params'
import { experiments } from './experiments'

const STEPS_PER_PERIOD = 200
const SWEEP_POINTS = 64

const { values: p, resetParams } = useUrlParams(resonanceSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const params = (): DrivenParams => ({ omega0: OMEGA0, gamma: p.gamma, beta: p.beta, F: p.F, omega: p.omega })
const osc = new Driven(params())
const xSeries = new RollingSeries(500)
const fSeries = new RollingSeries(500)
const plotVersion = ref(0)
const measured = ref({ amplitude: Number.NaN, lag: Number.NaN, steady: false })
let sumA = 0
let sumB = 0
let count = 0
let periodIndex = 0
let lastAmp = Number.NaN
let sampleAcc = 0
const elapsed = ref(0)

// Sweep: one frequency per frame, up then down, carrying the motion along.
interface Sweep {
  omegas: number[]
  i: number
  dir: 'up' | 'down'
}
let sweepState: Sweep | null = null
const sweeping = ref(false)
const upPoints = ref<[number, number][]>([])
const downPoints = ref<[number, number][]>([])

function resetMeasurement() {
  sumA = sumB = count = 0
  periodIndex = Math.floor(osc.phase / (2 * Math.PI))
  lastAmp = Number.NaN
  measured.value = { amplitude: Number.NaN, lag: Number.NaN, steady: false }
}

function restart() {
  osc.p = params()
  osc.y.fill(0)
  elapsed.value = 0
  xSeries.clear()
  fSeries.clear()
  upPoints.value = []
  downPoints.value = []
  stopSweep()
  resetMeasurement()
  invalidate()
}

function stepOnce(h: number) {
  const ph = osc.phase
  sumA += osc.x * Math.cos(ph)
  sumB += osc.x * Math.sin(ph)
  count++
  osc.step(h)
  const k = Math.floor(osc.phase / (2 * Math.PI))
  if (k > periodIndex) {
    periodIndex = k
    if (count > 0) {
      const a = (2 * sumA) / count
      const b = (2 * sumB) / count
      const amp = Math.hypot(a, b)
      const steady = Number.isFinite(lastAmp) && Math.abs(amp - lastAmp) < 0.005 * Math.max(amp, 1e-6)
      measured.value = { amplitude: amp, lag: Math.atan2(b, a), steady }
      lastAmp = amp
    }
    sumA = sumB = count = 0
  }
}

function step(dt: number) {
  if (sweepState) {
    sweepFrame()
    return
  }
  const T = (2 * Math.PI) / p.omega
  const h = T / STEPS_PER_PERIOD
  const tEnd = dt * p.speed * 2 * Math.PI // model time advanced this frame
  const n = Math.max(1, Math.round(tEnd / h))
  for (let i = 0; i < n; i++) stepOnce(h)
  elapsed.value += n * h
  sampleAcc += dt
  if (sampleAcc >= 1 / 30) {
    sampleAcc = 0
    xSeries.push(osc.x)
    fSeries.push((p.F / OMEGA0 ** 2) * Math.cos(osc.phase))
    plotVersion.value++
  }
}

function startSweep() {
  const omegas = Array.from({ length: SWEEP_POINTS }, (_, i) => W_MIN + ((W_MAX - W_MIN) * i) / (SWEEP_POINTS - 1))
  upPoints.value = []
  downPoints.value = []
  osc.p = { ...params(), omega: omegas[0]! }
  sweepState = { omegas, i: 0, dir: 'up' }
  sweeping.value = true
  running.value = true
}

function stopSweep() {
  sweepState = null
  sweeping.value = false
}

function sweepFrame() {
  const s = sweepState!
  const w = s.omegas[s.i]!
  osc.p = { ...params(), omega: w }
  osc.settle(40, 120)
  const m = osc.measure(2, 120)
  const pt: [number, number] = [w, m.amplitude]
  if (s.dir === 'up') upPoints.value = [...upPoints.value, pt]
  else downPoints.value = [...downPoints.value, pt]
  p.omega = Math.round(w * 100) / 100
  measured.value = { amplitude: m.amplitude, lag: m.lag, steady: true }
  s.i++
  if (s.i >= s.omegas.length) {
    if (s.dir === 'up') {
      s.omegas.reverse()
      s.i = 0
      s.dir = 'down'
    } else {
      stopSweep()
      osc.p = params()
      resetMeasurement()
    }
  }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)

  // Left: spring, mass and the driving force.
  const leftW = Math.min(w * 0.3, 220)
  const cx = leftW / 2
  const top = 16
  const restY = h * 0.5
  const pxPerUnit = (h * 0.32) / Math.max(1.2, Math.min(4, maxAmp.value))
  const my = restY + Math.max(-h * 0.42, Math.min(h * 0.42, osc.x * pxPerUnit))
  c.fillStyle = col.muted
  c.fillRect(cx - 30, top - 6, 60, 6)
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(cx, top)
  const coils = 14
  for (let i = 1; i <= coils; i++) c.lineTo(cx + (i % 2 ? 10 : -10), top + ((my - 18 - top) * i) / (coils + 1))
  c.lineTo(cx, my - 18)
  c.stroke()
  c.fillStyle = col.accent
  c.fillRect(cx - 20, my - 18, 40, 36)
  c.strokeStyle = col.grid
  c.setLineDash([3, 4])
  c.beginPath()
  c.moveTo(cx - 34, restY)
  c.lineTo(cx + 34, restY)
  c.stroke()
  c.setLineDash([])
  // Force arrow.
  const f = p.F * Math.cos(osc.phase)
  const len = (f / 1) * h * 0.18
  c.strokeStyle = col.series[1]
  c.fillStyle = col.series[1]
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(cx + 32, my)
  c.lineTo(cx + 32, my + len)
  c.stroke()
  if (Math.abs(len) > 6) {
    const d = Math.sign(len)
    c.beginPath()
    c.moveTo(cx + 26, my + len - 6 * d)
    c.lineTo(cx + 38, my + len - 6 * d)
    c.lineTo(cx + 32, my + len + 2 * d)
    c.fill()
  }

  // Right: resonance curve.
  const x0 = leftW + 36
  const x1 = w - 12
  const y0 = h - 28
  const y1 = 14
  const aMax = maxAmp.value * 1.12
  const X = (om: number) => x0 + ((om - W_MIN) / (W_MAX - W_MIN)) * (x1 - x0)
  const Y = (a: number) => y0 - (a / aMax) * (y0 - y1)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x0, y1)
  c.lineTo(x0, y0)
  c.lineTo(x1, y0)
  c.moveTo(X(OMEGA0), y1)
  c.lineTo(X(OMEGA0), y0)
  c.stroke()
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  c.fillText('ω₀', X(OMEGA0) + 4, y0 + 4)
  c.fillText(`${W_MIN}`, x0, y0 + 4)
  c.textAlign = 'right'
  c.fillText(`${W_MAX}`, x1, y0 + 4)
  c.textAlign = 'center'
  c.fillText('drive ω →', (X(OMEGA0) + x1) / 2, y0 + 4)
  c.textAlign = 'left'
  c.textBaseline = 'bottom'
  c.fillText(p.beta > 0 ? 'amplitude (line: linear theory, β = 0)' : 'amplitude (line: theory)', x0 + 6, y1 + 14)

  c.strokeStyle = col.accent
  c.lineWidth = 2
  c.beginPath()
  for (let i = 0; i <= 200; i++) {
    const om = W_MIN + ((W_MAX - W_MIN) * i) / 200
    const y = Math.max(y1, Y(linearAmplitude({ ...params(), omega: om })))
    if (i) c.lineTo(X(om), y)
    else c.moveTo(X(om), y)
  }
  c.stroke()

  const dot = (pts: [number, number][], color: string, r: number) => {
    c.fillStyle = color
    for (const [om, a] of pts) {
      c.beginPath()
      c.arc(X(om), Y(a), r, 0, 2 * Math.PI)
      c.fill()
    }
  }
  dot(upPoints.value, col.series[1], 3.5)
  dot(downPoints.value, col.series[2], 2.5)

  // Current frequency and measured amplitude.
  c.strokeStyle = col.series[1]
  c.setLineDash([4, 4])
  c.beginPath()
  c.moveTo(X(p.omega), y1)
  c.lineTo(X(p.omega), y0)
  c.stroke()
  c.setLineDash([])
  const a = measured.value.amplitude
  if (Number.isFinite(a)) {
    c.fillStyle = col.fg
    c.beginPath()
    c.arc(X(p.omega), Y(a), 5, 0, 2 * Math.PI)
    c.fill()
  }
  if (upPoints.value.length || downPoints.value.length) {
    c.textBaseline = 'top'
    c.fillStyle = col.series[1]
    c.fillText('● sweep up', x1 - 160, y1 + 22)
    c.fillStyle = col.series[2]
    c.fillText('● sweep down', x1 - 80, y1 + 22)
  }
}

const maxAmp = computed(() => {
  let m = linearAmplitude({ ...params(), omega: Math.sqrt(Math.max(OMEGA0 ** 2 - p.gamma ** 2 / 2, 0.01)) })
  for (const [, a] of [...upPoints.value, ...downPoints.value]) m = Math.max(m, a)
  return Math.min(m, 40)
})

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(
  () => [p.omega, p.gamma, p.F, p.beta],
  () => {
    if (sweepState) return
    // Turning a knob changes the system but not where the mass is: the transient is part of the show.
    osc.p = params()
    resetMeasurement()
    invalidate()
  },
)
watch(
  () => [p.gamma, p.F, p.beta],
  () => {
    if (!sweepState) {
      upPoints.value = []
      downPoints.value = []
    }
  },
)
onBeforeUnmount(stopSweep)

function reset() {
  resetParams()
  restart()
}

restart()

const series: PlotSeries[] = [
  { label: 'x(t)', color: 0, get length() { return xSeries.length }, at: (i) => xSeries.at(i) },
  { label: 'F cos ωt / ω₀² (static push)', color: 1, get length() { return fSeries.length }, at: (i) => fSeries.at(i) },
]

const theoryAmp = computed(() => linearAmplitude(params()))
const theoryLag = computed(() => linearLag(params()))
const deg = (r: number) => `${((r * 180) / Math.PI).toFixed(1)}°`
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Driven oscillator and resonance"
    :lede="`A mass on a spring, pushed by a force that swings at frequency ω. Near the natural frequency ω₀ a small push builds a large motion. Change ω and watch the transient settle onto the resonance curve, or sweep the whole curve.`"
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main resonance"
      role="img"
      :aria-label="`Driven mass on a spring at drive frequency ${p.omega}, with the resonance curve for damping ${p.gamma}`"
    />
    <LinePlot :series="series" :version="plotVersion" title="Motion and drive" :height="120" />

    <template #readouts>
      <span>ω/ω₀ = <b>{{ (p.omega / OMEGA0).toFixed(2) }}</b></span>
      <span>
        amplitude = <b>{{ Number.isNaN(measured.amplitude) ? '…' : measured.amplitude.toFixed(3) }}</b>
        <template v-if="p.beta === 0"> (theory {{ theoryAmp.toFixed(3) }})</template>
      </span>
      <span>
        phase lag = <b>{{ Number.isNaN(measured.lag) ? '…' : deg(measured.lag) }}</b>
        <template v-if="p.beta === 0"> (theory {{ deg(theoryLag) }})</template>
      </span>
      <span>Q = ω₀/γ = <b>{{ qualityFactor({ omega0: OMEGA0, gamma: p.gamma }).toFixed(1) }}</b></span>
      <span>{{ sweeping ? 'sweeping…' : measured.steady ? 'steady state' : `settling (transients fade over ~${(2 / p.gamma).toFixed(0)} time units)` }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.omega" label="Drive frequency ω" :spec="resonanceSpecs.omega" :format="(v: number) => `${v.toFixed(2)} ω₀`" />
      <RangeControl v-model="p.gamma" label="Damping γ" :spec="resonanceSpecs.gamma" />
      <RangeControl v-model="p.F" label="Drive strength F" :spec="resonanceSpecs.F" />
      <RangeControl v-model="p.beta" label="Spring stiffening β (x³ term)" :spec="resonanceSpecs.beta" />
      <RangeControl v-model="p.speed" label="Speed (drive periods per second at ω₀)" :spec="resonanceSpecs.speed" />
      <button type="button" class="btn sweep" :disabled="sweeping" @click="startSweep">
        {{ sweeping ? 'Sweeping…' : `Sweep ω from ${W_MIN} to ${W_MAX} and back` }}
      </button>
    </template>

    <template #explainer>
      <p>The mass obeys</p>
      <TexMath display expr="\ddot x + \gamma \dot x + \omega_0^2 x + \beta x^3 = F\cos\omega t" />
      <p>
        with natural frequency <TexMath expr="\omega_0 = 1" />, damping <TexMath expr="\gamma" /> and a
        drive of strength <TexMath expr="F" />. It is integrated with RK4 at 200 steps per drive period.
        After the start-up transient dies away (over a time of order <TexMath expr="2/\gamma" />) the mass
        moves at the drive's frequency, <TexMath expr="x = A\cos(\omega t - \delta)" />, and the page
        measures <TexMath expr="A" /> and the lag <TexMath expr="\delta" /> by projecting each drive
        period onto <TexMath expr="\cos\omega t" /> and <TexMath expr="\sin\omega t" />.
      </p>
      <h3>The resonance curve</h3>
      <p>For a linear spring (<TexMath expr="\beta = 0" />) the steady state is exact:</p>
      <TexMath display expr="A(\omega) = \frac{F}{\sqrt{(\omega_0^2 - \omega^2)^2 + \gamma^2\omega^2}},\qquad \tan\delta = \frac{\gamma\omega}{\omega_0^2 - \omega^2}" />
      <p>
        Driven slowly, the mass follows the force (<TexMath expr="\delta \approx 0" />, amplitude
        <TexMath expr="F/\omega_0^2" />). At <TexMath expr="\omega = \omega_0" /> it lags by exactly a
        quarter period and the amplitude is <TexMath expr="F/\gamma\omega_0" />, larger by the
        <em>quality factor</em> <TexMath expr="Q = \omega_0/\gamma" />. Driven fast, it moves against
        the force with a small amplitude. The peak's width at half power is <TexMath expr="\gamma" />, so
        sharp resonances need little damping: that is how a radio tuner picks one station, and why
        soldiers break step on bridges.
      </p>
      <h3>A stiffening spring: jumps and hysteresis</h3>
      <p>
        With <TexMath expr="\beta > 0" /> (the Duffing oscillator) the spring gets stiffer as it
        stretches, so large swings have a higher natural frequency and the peak leans to the right.
        Over a range of <TexMath expr="\omega" /> two steady motions coexist. A sweep upwards rides the
        large one until it vanishes and the amplitude crashes; a sweep downwards stays on the small one
        and jumps up at a lower frequency. Which motion you see depends on the history: hysteresis.
      </p>
      <p>
        The tests check the measured amplitude against <TexMath expr="A(\omega)" /> to 0.01 % and the
        phase lag, energy decay at rate <TexMath expr="\gamma" /> without a drive, the half-power width
        <TexMath expr="\gamma" />, and that a Duffing sweep peaks above <TexMath expr="\omega_0" /> with
        the up and down sweeps disagreeing by more than 0.8 in amplitude.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.resonance {
  aspect-ratio: 16 / 9;
  max-height: 560px;
}
@media (max-width: 600px) {
  .resonance {
    aspect-ratio: 4 / 3;
  }
}
.sweep {
  width: 100%;
  justify-content: center;
}
</style>
