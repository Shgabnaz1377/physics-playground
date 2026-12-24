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
import {
  blochStep,
  echoSequence,
  ensembleDetunings,
  rabiFlip,
  ramseySequence,
  runSequence,
  segmentAt,
  sequenceLength,
  type Relax,
  type Segment,
  type Vec3,
} from '@/physics/bloch'
import { spinSpecs } from './params'
import { experiments } from './experiments'

const TWO_PI = 2 * Math.PI
const N_SPINS = 48
const BINS = 300
const SHOTS = 80
const TAU_MAX = 4

const { values: p, resetParams } = useUrlParams(spinSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let spins: Vec3[] = []
let det: Float64Array = new Float64Array(N_SPINS)
/** Time within the current run (Rabi) or shot (Ramsey, echo), μs. */
let t = 0
let shot = 0
let hold = 0
const trail: Vec3[] = []
const sim = new Float64Array(BINS)
const theory = new Float64Array(BINS)
let filled = 0
const plotVersion = ref(0)
const mean = ref<Vec3>([0, 0, 1])
const echoSeen = ref(NaN)
const segLabel = ref('')
let azimuth = -0.9
const ELEV = 0.38

const omega = computed(() => TWO_PI * p.rabi)
const relaxation = computed<Relax>(() => ({ T1: p.T1, T2: Math.min(p.T2, 2 * p.T1), M0: 1 }))
const rabiSpan = computed(() => Math.min(10, 5 / p.rabi))
/** The pulse sequence of the current shot (Ramsey's wait changes from shot to shot). */
let seqCache: { key: string; seq: Segment[] } = { key: '', seq: [] }
function currentSequence(): Segment[] {
  const key = `${p.mode}|${omega.value}|${p.tau}|${shot}`
  if (seqCache.key !== key)
    seqCache = { key, seq: p.mode === 'echo' ? echoSequence(omega.value, p.tau, p.tau) : ramseySequence(omega.value, shotTau(shot)) }
  return seqCache.seq
}

function shotTau(k: number) {
  return (k * TAU_MAX) / (SHOTS - 1)
}

function resetSpins() {
  spins = Array.from({ length: N_SPINS }, () => [0, 0, 1] as Vec3)
  t = 0
  trail.length = 0
}

function restart() {
  det = ensembleDetunings(N_SPINS, TWO_PI * p.detuning, TWO_PI * p.spread)
  resetSpins()
  shot = 0
  hold = 0
  filled = 0
  sim.fill(NaN)
  fillTheory()
  updateMean()
  plotVersion.value++
  invalidate()
}

function fillTheory() {
  const W = TWO_PI * p.detuning
  const s = TWO_PI * p.spread
  for (let i = 0; i < BINS; i++) {
    if (p.mode === 'rabi') theory[i] = rabiFlip(omega.value, W, ((i + 0.5) / BINS) * rabiSpan.value)
    else if (p.mode === 'ramsey') {
      const tau = shotTau(Math.round((i / (BINS - 1)) * (SHOTS - 1)))
      const coherence = Math.exp(-((s * tau) ** 2) / 2 - tau / relaxation.value.T2)
      theory[i] = (1 + coherence * Math.cos(W * tau)) / 2
    } else {
      // Echo: the refocused coherence at 2τ is e^{−2τ/T2}; draw it across the plot as a guide.
      theory[i] = NaN
    }
  }
}

function updateMean() {
  const m: Vec3 = [0, 0, 0]
  for (const v of spins) for (let k = 0; k < 3; k++) m[k] += v[k]! / spins.length
  mean.value = m
}

function record(value: number, frac: number) {
  const b = Math.min(BINS - 1, Math.floor(frac * BINS))
  for (let i = filled; i <= b; i++) sim[i] = value
  filled = Math.max(filled, b + 1)
}

function step(dtReal: number) {
  if (hold > 0) {
    hold -= dtReal
    if (hold <= 0) {
      if (p.mode === 'ramsey' && shot < SHOTS - 1) {
        shot++
        resetSpins()
      } else restart()
    }
    return
  }
  const r = relaxation.value
  // Ramsey shots play at a fixed pace so a scan takes about half a minute at the default speed.
  const advance = p.mode === 'ramsey' ? (dtReal * (p.speed / 0.5) * sequenceLength(currentSequence())) / 0.35 : dtReal * p.speed
  const end = p.mode === 'rabi' ? rabiSpan.value : sequenceLength(currentSequence())
  let left = Math.min(advance, end - t)
  while (left > 1e-12) {
    const h = Math.min(end / 400, left)
    if (p.mode === 'rabi') {
      for (let i = 0; i < spins.length; i++) spins[i] = blochStep(spins[i]!, { omega: omega.value, phase: 0, detuning: det[i]! }, r, h)
    } else {
      const seq = currentSequence()
      for (let i = 0; i < spins.length; i++) spins[i] = runSequence(spins[i]!, seq, det[i]!, r, t, t + h)
    }
    t += h
    left -= h
    updateMean()
    const m = mean.value
    trail.push([m[0], m[1], m[2]])
    if (trail.length > 500) trail.shift()
    if (p.mode === 'rabi') record((1 - m[2]) / 2, t / end)
    else if (p.mode === 'echo') {
      record(Math.hypot(m[0], m[1]), t / end)
      const seq = currentSequence()
      const echoAt = sequenceLength(seq.slice(0, 4))
      if (t >= echoAt && t - h < echoAt) echoSeen.value = Math.hypot(m[0], m[1])
    }
  }
  if (p.mode !== 'rabi') {
    const k = segmentAt(currentSequence(), t)
    segLabel.value = k >= 0 ? currentSequence()[k]!.label : 'done'
  }
  if (t >= end - 1e-9) {
    if (p.mode === 'ramsey') {
      const flip = (1 - mean.value[2]) / 2
      const b0 = Math.floor((shot / SHOTS) * BINS)
      const b1 = Math.floor(((shot + 1) / SHOTS) * BINS)
      for (let i = b0; i < b1; i++) sim[i] = flip
      filled = b1
      hold = 0.15
    } else hold = 1.2
  }
  plotVersion.value++
}

function project(v: Vec3) {
  const c = Math.cos(azimuth)
  const s = Math.sin(azimuth)
  const x1 = v[0] * c - v[1] * s
  const y1 = v[0] * s + v[1] * c
  return {
    x: x1,
    y: v[2] * Math.cos(ELEV) - y1 * Math.sin(ELEV),
    depth: -y1 * Math.cos(ELEV) + v[2] * Math.sin(ELEV),
  }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const R = Math.min(w, h) * 0.38
  const cx = w / 2
  const cy = h / 2 + 4
  const X = (v: Vec3) => cx + R * project(v).x
  const Y = (v: Vec3) => cy - R * project(v).y

  // Sphere outline and a light fill.
  c.fillStyle = col.dark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)'
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.arc(cx, cy, R, 0, TWO_PI)
  c.fill()
  c.stroke()
  // Equator and the xz meridian, back halves dashed.
  for (const circle of [(a: number): Vec3 => [Math.cos(a), Math.sin(a), 0], (a: number): Vec3 => [Math.cos(a), 0, Math.sin(a)]]) {
    for (const back of [true, false]) {
      c.setLineDash(back ? [3, 4] : [])
      c.beginPath()
      let pen = false
      for (let i = 0; i <= 96; i++) {
        const v = circle((i / 96) * TWO_PI)
        const isBack = project(v).depth < 0
        if (isBack !== back) {
          pen = false
          continue
        }
        if (!pen) c.moveTo(X(v), Y(v))
        else c.lineTo(X(v), Y(v))
        pen = true
      }
      c.stroke()
    }
  }
  c.setLineDash([])
  // Axes.
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const axes: [Vec3, string][] = [
    [[1, 0, 0], 'x'],
    [[0, 1, 0], 'y'],
    [[0, 0, 1], '|0⟩'],
    [[0, 0, -1], '|1⟩'],
  ]
  for (const [v, label] of axes) {
    c.strokeStyle = col.grid
    c.beginPath()
    c.moveTo(cx, cy)
    c.lineTo(X(v), Y(v))
    c.stroke()
    const o: Vec3 = [v[0] * 1.14, v[1] * 1.14, v[2] * 1.12]
    c.fillText(label, X(o), Y(o))
  }
  // The drive axis while a pulse is on.
  let driving = p.mode === 'rabi'
  let phase = 0
  if (p.mode !== 'rabi') {
    const k = segmentAt(currentSequence(), t)
    if (k >= 0 && currentSequence()[k]!.omega > 0) {
      driving = true
      phase = currentSequence()[k]!.phase
    }
  }
  if (driving && hold <= 0) {
    const W = TWO_PI * p.detuning
    const Om = omega.value
    const n = Math.hypot(Om, W)
    const a: Vec3 = [(Om * Math.cos(phase)) / n, (Om * Math.sin(phase)) / n, W / n]
    c.strokeStyle = col.series[2]!
    c.lineWidth = 2
    c.setLineDash([5, 4])
    c.beginPath()
    c.moveTo(cx, cy)
    c.lineTo(X(a), Y(a))
    c.stroke()
    c.setLineDash([])
  }
  // Trail of the average.
  c.strokeStyle = col.series[1]!
  c.lineWidth = 1.5
  for (let i = 1; i < trail.length; i++) {
    c.globalAlpha = 0.15 + 0.7 * (i / trail.length)
    c.beginPath()
    c.moveTo(X(trail[i - 1]!), Y(trail[i - 1]!))
    c.lineTo(X(trail[i]!), Y(trail[i]!))
    c.stroke()
  }
  c.globalAlpha = 1
  // Each spin of the ensemble, then the average as an arrow.
  for (const v of spins) {
    const q = project(v)
    c.fillStyle = col.series[0]!
    c.globalAlpha = q.depth < 0 ? 0.35 : 0.9
    c.beginPath()
    c.arc(cx + R * q.x, cy - R * q.y, 2.5, 0, TWO_PI)
    c.fill()
  }
  c.globalAlpha = 1
  const m = mean.value
  c.strokeStyle = col.fg
  c.fillStyle = col.fg
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(cx, cy)
  c.lineTo(X(m), Y(m))
  c.stroke()
  c.beginPath()
  c.arc(X(m), Y(m), 4, 0, TWO_PI)
  c.fill()

  c.textAlign = 'left'
  c.textBaseline = 'top'
  c.fillStyle = col.muted
  const status =
    p.mode === 'rabi'
      ? `drive on, t = ${t.toFixed(2)} μs`
      : p.mode === 'ramsey'
        ? `shot ${shot + 1}/${SHOTS}, τ = ${shotTau(shot).toFixed(2)} μs: ${segLabel.value}`
        : `${segLabel.value}, t = ${t.toFixed(2)} μs`
  c.fillText(status, 12, 10)
  c.fillText('drag to turn', 12, h - 22)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

let dragX: number | null = null
function onDown(e: PointerEvent) {
  dragX = e.clientX
  ;(e.target as Element).setPointerCapture?.(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (dragX === null) return
  azimuth += (e.clientX - dragX) * 0.01
  dragX = e.clientX
  invalidate()
}
function onUp() {
  dragX = null
}

watch(() => [p.mode, p.rabi, p.detuning, p.spread, p.T1, p.T2, p.tau], () => {
  echoSeen.value = NaN
  restart()
})
restart()

function reset() {
  resetParams()
  restart()
}

const flipNow = computed(() => (1 - mean.value[2]) / 2)
const coherence = computed(() => Math.hypot(mean.value[0], mean.value[1]))
const maxFlip = computed(() => {
  const W = p.detuning
  return (p.rabi * p.rabi) / (p.rabi * p.rabi + W * W)
})
const echoPredicted = computed(() => Math.exp((-2 * p.tau) / relaxation.value.T2))

const series = computed<PlotSeries[]>(() => {
  const s: PlotSeries[] = [{ label: p.mode === 'echo' ? 'coherence |Mxy|' : 'flip probability', color: 0, length: BINS, at: (i) => sim[i]! }]
  if (p.mode === 'rabi') s.push({ label: 'Rabi’s formula (one spin)', color: 1, length: BINS, at: (i) => theory[i]! })
  if (p.mode === 'ramsey') s.push({ label: 'hard-pulse prediction', color: 1, length: BINS, at: (i) => theory[i]! })
  return s
})
const plotTitle = computed(() =>
  p.mode === 'rabi'
    ? `Probability the spin is flipped, over ${rabiSpan.value.toFixed(1)} μs of driving`
    : p.mode === 'ramsey'
      ? `Probability flipped after the second pulse, against the wait τ from 0 to ${TAU_MAX} μs`
      : 'Coherence |Mxy| of the ensemble through the sequence',
)
const refLines = computed(() => (p.mode === 'echo' ? [{ y: echoPredicted.value, label: 'e^(−2τ/T2)' }] : []))
const modeLabels = { rabi: 'Rabi oscillations', ramsey: 'Ramsey fringes', echo: 'Spin echo' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Spin resonance: Rabi, Ramsey and the echo"
    lede="A cloud of spins on the Bloch sphere, driven by a resonant field. Flip them with Rabi oscillations, read the detuning from Ramsey fringes, and bring a dephased cloud back together with Hahn's spin echo."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main bloch"
      role="img"
      :aria-label="`Bloch sphere with ${N_SPINS} spins; average flip probability ${(flipNow * 100).toFixed(0)} percent.`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
    <LinePlot :series="series" :version="plotVersion" :title="plotTitle" :y-min="0" :y-max="1.02" :ref-lines="refLines" :height="120" />

    <template #readouts>
      <span>flipped <b>{{ (flipNow * 100).toFixed(1) }}%</b></span>
      <span>coherence |Mxy| <b>{{ coherence.toFixed(3) }}</b></span>
      <span v-if="p.mode === 'rabi'">most it can flip Ω²/(Ω² + Δ²) = <b>{{ (maxFlip * 100).toFixed(1) }}%</b></span>
      <span v-if="p.mode === 'ramsey'">fringe period 1/|Δ| = <b>{{ p.detuning === 0 ? '∞' : (1 / Math.abs(p.detuning)).toFixed(2) + ' μs' }}</b></span>
      <template v-if="p.mode === 'echo'">
        <span>echo at 2τ = <b>{{ (2 * p.tau).toFixed(2) }} μs</b></span>
        <span>predicted e^(−2τ/T2) = <b>{{ echoPredicted.toFixed(3) }}</b></span>
        <span v-if="Number.isFinite(echoSeen)">measured <b>{{ echoSeen.toFixed(3) }}</b></span>
      </template>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.mode" label="Experiment" :options="spinSpecs.mode.options" :labels="modeLabels" />
      <RangeControl v-model="p.rabi" label="Rabi frequency Ω/2π" unit="MHz" :spec="spinSpecs.rabi" />
      <RangeControl v-model="p.detuning" label="Detuning Δ/2π" unit="MHz" :spec="spinSpecs.detuning" />
      <RangeControl v-model="p.spread" label="Spread of detunings σ/2π" unit="MHz" :spec="spinSpecs.spread" />
      <RangeControl v-if="p.mode === 'echo'" v-model="p.tau" label="Wait τ" unit="μs" :spec="spinSpecs.tau" />
      <RangeControl v-model="p.T1" label="T1 (energy relaxation)" unit="μs" :spec="spinSpecs.T1" />
      <RangeControl v-model="p.T2" label="T2 (dephasing)" unit="μs" :spec="spinSpecs.T2" hint="Physics requires T2 ≤ 2T1; larger values are capped." />
      <RangeControl v-model="p.speed" label="Playback speed" unit="μs/s" :spec="spinSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        Any two-level quantum system, such as a nuclear spin in an MRI scanner, an electron spin or a qubit,
        can be pictured as a unit vector on the Bloch sphere: the north pole is
        <TexMath expr="|0\rangle" />, the south pole <TexMath expr="|1\rangle" />, and points between are
        superpositions. A field oscillating near the spin's own frequency, seen from a frame rotating with it,
        becomes a steady field about which the vector precesses:
      </p>
      <TexMath display expr="\frac{d\mathbf{M}}{dt} = \boldsymbol{\omega}\times\mathbf{M} - \frac{M_x\hat{x} + M_y\hat{y}}{T_2} - \frac{(M_z - 1)\,\hat{z}}{T_1},\qquad \boldsymbol{\omega} = (\Omega\cos\varphi,\ \Omega\sin\varphi,\ \Delta)." />
      <p>
        <b>Rabi oscillations.</b> Driving from <TexMath expr="|0\rangle" /> gives the flip probability
        <TexMath expr="P(t) = \frac{\Omega^2}{\Omega^2+\Delta^2}\sin^2\!\left(\tfrac12\sqrt{\Omega^2+\Delta^2}\,t\right)" />.
        A pulse of length <TexMath expr="\pi/\Omega" /> is a π pulse (a NOT gate); half of it, a π/2 pulse,
        makes an equal superposition.
      </p>
      <p>
        <b>Ramsey fringes.</b> A π/2 pulse, a free wait <TexMath expr="\tau" />, another π/2 pulse. During the wait
        the vector turns about <TexMath expr="z" /> by <TexMath expr="\Delta\tau" />, so the final flip probability is
        <TexMath expr="\tfrac12(1 + \cos\Delta\tau)" />: an interferometer for frequency, which is how caesium clocks
        lock to their atoms.
      </p>
      <p>
        <b>The spin echo.</b> Real spins sit in slightly different fields, so their detunings are spread by
        <TexMath expr="\sigma" /> and the cloud fans out, dephasing as <TexMath expr="e^{-\sigma^2 t^2/2}" />. A π pulse
        at <TexMath expr="\tau" /> mirrors the fan; each spin's head start becomes a deficit, and all meet again at
        <TexMath expr="2\tau" />. What the echo cannot undo is random, spin-by-spin loss, which shrinks it by
        <TexMath expr="e^{-2\tau/T_2}" />. Measuring that is how MRI and NMR find T2.
      </p>
      <p>
        Each step is an exact rotation sandwiched between exact relaxations, so without relaxation the motion
        is exact. The tests check Rabi's formula to 1e-10, the steady state of the driven, damped equations,
        Ramsey fringes against <TexMath expr="\cos^2(\Delta\tau/2)" />, the Gaussian dephasing and the full echo,
        and the <TexMath expr="e^{-2\tau/T_2}" /> loss.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.bloch {
  aspect-ratio: 16 / 10;
  max-height: 560px;
  cursor: grab;
  touch-action: pan-y;
}
@media (max-width: 600px) {
  .bloch {
    aspect-ratio: 1;
  }
}
</style>
