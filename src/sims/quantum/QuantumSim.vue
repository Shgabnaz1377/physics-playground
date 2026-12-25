<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import { experiments } from './experiments'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import {
  CrankNicolson,
  buildPotential,
  createGrid,
  energy,
  norm,
  packetTransmission,
  probabilityIn,
  setAbsorbingEdges,
  setGaussian,
  setPotential,
  snapToGrid,
  transmission,
  type Piecewise,
} from '@/physics/quantum'
import { quantumSpecs } from './params'
import { drawWave, type WaveView } from './draw'

const DX = 0.05
const N = 6144
const DT = 0.05
const LENGTH = (N - 1) * DX
const ABSORB = 20
const XC = LENGTH / 2
const VIEW_HALF = 80

const { values: p, resetParams } = useUrlParams(quantumSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const plotCanvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => {
  invalidate()
  drawPlot()
})
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const plot = useCanvas2D(plotCanvas, () => drawPlot())

const grid = createGrid(N, DX)
setAbsorbingEdges(grid, ABSORB, 0.5)
const cn = new CrankNicolson(grid, DT)
const pot = shallowRef<Piecewise>(potential())
let peak = 1
let x0 = defaultStart()

const stats = ref({ t: 0, T: 0, R: 0, E: 0, accounted: 1, settled: false })

function potential(): Piecewise {
  return snapToGrid(buildPotential(p.potential, XC, p.V0, p.a, p.gap), DX)
}

function defaultStart(): number {
  const left = pot.value.edges[0]!
  return Math.max(ABSORB + 3.5 * p.sigma, left - 4 * p.sigma - 15)
}

function launch() {
  setGaussian(grid, x0, p.sigma, p.k0)
  cn.resetCounters()
  peak = 0
  for (let i = 0; i < N; i++) peak = Math.max(peak, grid.re[i]! ** 2 + grid.im[i]! ** 2)
  measure()
  invalidate()
}

function rebuild() {
  pot.value = potential()
  setPotential(grid, pot.value)
  cn.rebuild()
  x0 = defaultStart()
  launch()
  drawPlot()
}

function measure() {
  const left = pot.value.edges[0]!
  const right = pot.value.edges[pot.value.edges.length - 1]!
  const T = probabilityIn(grid, right, Infinity) + cn.absorbedRight
  const R = probabilityIn(grid, 0, left) + cn.absorbedLeft
  const remaining = norm(grid)
  // Let the vertical scale grow when probability piles up (e.g. between two barriers at a
  // resonance), so the peak stays on screen. It resets with each new packet.
  for (let i = 0; i < N; i++) {
    const d = grid.re[i]! ** 2 + grid.im[i]! ** 2
    if (d > peak) peak = d
  }
  const near = probabilityIn(grid, left - 3 * p.sigma, right + 3 * p.sigma)
  stats.value = {
    t: cn.time,
    T,
    R,
    E: remaining > 1e-9 ? energy(grid) : stats.value.E,
    accounted: remaining + cn.absorbedLeft + cn.absorbedRight,
    // The packet has finished scattering once nothing is left near the potential.
    settled: cn.time > 0 && near < 1e-4 && x0 < left,
  }
}

function step() {
  if (stats.value.settled) {
    // Leave the result on screen for a moment, then send the next packet.
    if (cn.time > settleTime + 12) launch()
    else cn.time += DT * p.speed
    return
  }
  for (let k = 0; k < p.speed; k++) cn.step()
  measure()
  if (stats.value.settled) {
    settleTime = cn.time
    drawPlot()
  }
}
let settleTime = 0

function view(): WaveView {
  const values = pot.value.values
  const E = (p.k0 * p.k0) / 2
  const vmin = Math.min(0, ...values)
  const vmax = Math.max(E, ...values)
  const span = vmax - vmin
  return {
    // Zoom in on the scattering region; the packet starts inside the view.
    x0: XC - VIEW_HALF,
    x1: XC + VIEW_HALF,
    eMin: vmin - 0.08 * span,
    eMax: vmax + 0.05 * span,
    E,
    densityScale: peak * 1.08,
    absorb: ABSORB,
    length: LENGTH,
  }
}

function draw() {
  const c = ctx.value
  if (!c || size.width === 0) return
  drawWave(c, size.width, size.height, grid, pot.value, view(), colors.value, p.view)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function plotGeometry() {
  const sk = 1 / (2 * p.sigma)
  // Snap the energy range to a few fixed spans, so clicking the plot rarely rescales it.
  const need = Math.max(2.2 * p.V0, 1.15 * ((p.k0 + 3 * sk) ** 2) / 2)
  const eMax = [1.5, 3, 5, 7].find((e) => e >= need) ?? need
  return { padL: 40, padR: 10, padT: 22, padB: 22, eMax }
}

// T(E) for a plane wave, with the packet's energy distribution and the measured result.
function drawPlot() {
  const c = plot.ctx.value
  if (!c) return
  const { width: w, height: h } = plot.size
  const col = colors.value
  const { padL, padR, padT, padB, eMax } = plotGeometry()
  const pw = w - padL - padR
  const ph = h - padT - padB
  const sk = 1 / (2 * p.sigma)
  const X = (e: number) => padL + (e / eMax) * pw
  const Y = (t: number) => padT + (1 - t) * ph

  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  c.font = '11px ui-sans-serif, system-ui, sans-serif'
  c.strokeStyle = col.grid
  c.fillStyle = col.muted
  c.lineWidth = 1
  c.textBaseline = 'middle'
  c.textAlign = 'right'
  for (const t of [0, 0.5, 1]) {
    const y = Math.round(Y(t)) + 0.5
    c.beginPath()
    c.moveTo(padL, y)
    c.lineTo(w - padR, y)
    c.stroke()
    c.fillText(t.toFixed(1), padL - 6, y)
  }
  c.textAlign = 'center'
  c.textBaseline = 'top'
  const tick = eMax > 6 ? 2 : eMax > 3 ? 1 : 0.5
  for (let e = 0; e <= eMax + 1e-9; e += tick) c.fillText(e.toFixed(tick < 1 ? 1 : 0), X(e), h - padB + 5)

  // Packet energy distribution, E = k²/2 with k ~ N(k0, σk²), scaled to the plot height.
  c.fillStyle = col.accent
  c.globalAlpha = 0.14
  c.beginPath()
  c.moveTo(X(0), Y(0))
  let maxDens = 0
  const dens: [number, number][] = []
  for (let i = 0; i <= 300; i++) {
    const e = (eMax * i) / 300
    const k = Math.sqrt(2 * e)
    // |φ(k)|² dk/dE = |φ(k)|² / k
    const d = k > 0 ? Math.exp(-((k - p.k0) ** 2) / (2 * sk * sk)) / k : 0
    dens.push([e, d])
    if (d > maxDens) maxDens = d
  }
  for (const [e, d] of dens) c.lineTo(X(e), Y((0.9 * d) / maxDens))
  c.lineTo(X(eMax), Y(0))
  c.closePath()
  c.fill()
  c.globalAlpha = 1

  // Plane-wave transmission.
  c.strokeStyle = col.series[0]
  c.lineWidth = 1.8
  c.beginPath()
  for (let px = 0; px <= pw; px++) {
    const e = (eMax * px) / pw
    const y = Y(transmission(pot.value, Math.max(e, 1e-6)))
    if (px) c.lineTo(padL + px, y)
    else c.moveTo(padL + px, y)
  }
  c.stroke()

  // Predicted and measured packet transmission at the mean energy.
  const E0 = (p.k0 * p.k0) / 2
  c.setLineDash([4, 4])
  c.strokeStyle = col.muted
  c.beginPath()
  c.moveTo(X(E0), padT)
  c.lineTo(X(E0), h - padB)
  c.stroke()
  c.setLineDash([])
  const tp = predicted.value
  c.strokeStyle = col.series[1]
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(X(E0) - 9, Y(tp))
  c.lineTo(X(E0) + 9, Y(tp))
  c.stroke()
  if (stats.value.settled) {
    c.fillStyle = col.series[1]
    c.beginPath()
    c.arc(X(E0), Y(stats.value.T), 4, 0, 2 * Math.PI)
    c.fill()
  }

  // Legend.
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = col.fg
  const narrow = w < 560
  const title = narrow ? 'T(E)' : 'Transmission vs energy'
  c.fillText(title, padL, 10)
  let lx = padL + c.measureText(title).width + 14
  const legend: [string, string][] = [
    [col.series[0], narrow ? 'plane wave' : 'plane wave T(E)'],
    [col.series[1], narrow ? 'packet — / ●' : 'packet: predicted — / measured ●'],
  ]
  for (const [color, label] of legend) {
    c.fillStyle = color
    c.fillRect(lx, 8, 10, 3)
    lx += 14
    c.fillStyle = col.muted
    c.fillText(label, lx, 10)
    lx += c.measureText(label).width + 12
  }
}

const predicted = computed(() => {
  void pot.value
  return packetTransmission(pot.value, p.k0, p.sigma, 401)
})
const planeT = computed(() => {
  void pot.value
  return transmission(pot.value, (p.k0 * p.k0) / 2)
})

// Click or tap the field to launch the packet from there.
function onDown(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  const v = view()
  const x = v.x0 + ((e.clientX - r.left) / r.width) * (v.x1 - v.x0)
  const left = pot.value.edges[0]!
  x0 = Math.min(Math.max(x, ABSORB + 3 * p.sigma), left - 3 * p.sigma)
  launch()
  drawPlot()
}

// Click the T(E) plot to send a packet at that energy, e.g. onto a resonance peak.
function onPlotDown(e: PointerEvent) {
  const r = plotCanvas.value!.getBoundingClientRect()
  const { padL, padR, eMax } = plotGeometry()
  const E = ((e.clientX - r.left - padL) / (r.width - padL - padR)) * eMax
  const spec = quantumSpecs.k0
  const k = Math.round(Math.sqrt(2 * Math.max(E, 0)) / spec.step) * spec.step
  p.k0 = Math.min(Math.max(k, spec.min), spec.max)
}

watch(() => [p.potential, p.V0, p.a, p.gap, p.sigma], rebuild)
watch(
  () => p.k0,
  () => {
    launch()
    drawPlot()
  },
)
watch(() => p.view, () => invalidate())

function reset() {
  resetParams()
  rebuild()
}

rebuild()

const energyLabel = computed(() => {
  const E = (p.k0 * p.k0) / 2
  return `E = ${E.toFixed(2)}`
})
const kinds = { barrier: 'Rectangular barrier', double: 'Double barrier (resonant)', step: 'Potential step', well: 'Square well' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Quantum tunnelling"
    lede="A Gaussian wave packet meets a barrier it classically could not cross. Part of it tunnels through. The measured fraction is compared with the exact transmission probability."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main qm"
      role="img"
      :aria-label="`Wave packet with ${energyLabel} hitting a ${kinds[p.potential].toLowerCase()}; transmitted ${(stats.T * 100).toFixed(1)} per cent so far`"
      @pointerdown="onDown"
    />
    <canvas
      ref="plotCanvas"
      class="plot tplot"
      role="img"
      aria-label="Transmission probability against energy, with the packet's predicted and measured values. Click to choose the packet energy."
      @pointerdown="onPlotDown"
    />

    <template #readouts>
      <span>t = <b>{{ stats.t.toFixed(1) }}</b></span>
      <span>⟨E⟩ = <b>{{ stats.E.toFixed(4) }}</b></span>
      <span>transmitted = <b>{{ (stats.T * 100).toFixed(2) }}%</b></span>
      <span>reflected = <b>{{ (stats.R * 100).toFixed(2) }}%</b></span>
      <span>predicted = <b>{{ (predicted * 100).toFixed(2) }}%</b></span>
      <span>plane wave T(E₀) = <b>{{ (planeT * 100).toFixed(2) }}%</b></span>
      <span>probability accounted for: 1 − <b>{{ Math.abs(1 - stats.accounted).toExponential(1) }}</b></span>
      <span>{{ stats.settled ? 'done: next packet shortly' : 'click the field to launch from there, or the plot to pick an energy' }}</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.potential" label="Potential" :options="quantumSpecs.potential.options" :labels="kinds" />
      <RangeControl v-model="p.V0" :label="p.potential === 'well' ? 'Well depth V₀' : 'Height V₀'" :spec="quantumSpecs.V0" />
      <RangeControl v-if="p.potential !== 'step'" v-model="p.a" :label="p.potential === 'well' ? 'Well width a' : 'Barrier width a'" :spec="quantumSpecs.a" />
      <RangeControl v-if="p.potential === 'double'" v-model="p.gap" label="Gap between barriers" :spec="quantumSpecs.gap" />
      <RangeControl
        v-model="p.k0"
        label="Wavenumber k₀"
        :spec="quantumSpecs.k0"
        :format="(k: number) => `${k.toFixed(2)}  (E = ${(k * k / 2).toFixed(2)})`"
      />
      <RangeControl v-model="p.sigma" label="Packet width σ" :spec="quantumSpecs.sigma" hint="A wider packet has a narrower spread of energies, so it follows T(E) more closely." />
      <ChoiceControl v-model="p.view" label="Show" :options="quantumSpecs.view.options" :labels="{ phase: '|ψ|² coloured by phase', parts: 'Re ψ and Im ψ' }" />
      <RangeControl v-model="p.speed" label="Steps per frame" :spec="quantumSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        In units with <TexMath expr="\hbar = m = 1" /> the wave function obeys the time-dependent
        Schrödinger equation
      </p>
      <TexMath display expr="i\,\frac{\partial\psi}{\partial t} = -\frac12\frac{\partial^2\psi}{\partial x^2} + V(x)\,\psi ." />
      <p>
        The packet starts as a Gaussian of width <TexMath expr="\sigma" /> moving with mean wavenumber
        <TexMath expr="k_0" />, so its mean energy is about <TexMath expr="E_0 = k_0^2/2" />. A classical
        particle with <TexMath expr="E_0 < V_0" /> would always bounce back. The wave function instead
        decays like <TexMath expr="e^{-\kappa x}" /> inside the barrier, with
        <TexMath expr="\kappa = \sqrt{2(V_0 - E)}" />, and whatever reaches the far side keeps going. The
        colour shows the phase of <TexMath expr="\psi" />; its stripes are the de Broglie wavelength
        <TexMath expr="2\pi/k" />, and they stretch out where the kinetic energy is lower.
      </p>
      <h3>The exact answer</h3>
      <p>
        For a plane wave of energy <TexMath expr="E" /> hitting a rectangular barrier of height
        <TexMath expr="V_0" /> and width <TexMath expr="a" />, matching <TexMath expr="\psi" /> and
        <TexMath expr="\psi'" /> at both edges gives
      </p>
      <TexMath display expr="T(E) = \left[1 + \frac{V_0^2 \sinh^2(\kappa a)}{4E(V_0 - E)}\right]^{-1}, \qquad E < V_0 ." />
      <p>
        Above the barrier <TexMath expr="\sinh" /> becomes <TexMath expr="\sin" />, so
        <TexMath expr="T = 1" /> exactly when a whole number of half-wavelengths fit in the barrier. The
        plot computes <TexMath expr="T(E)" /> for every potential here with transfer matrices. A packet
        contains a spread of energies, so the prediction it is checked against is
        <TexMath expr="T(E)" /> averaged over its momentum distribution,
        <TexMath expr="\int T\!\left(k^2/2\right) |\phi(k)|^2\,dk" /> with
        <TexMath expr="\sigma_k = 1/(2\sigma)" />.
      </p>
      <p>
        Two barriers make a <em>resonant tunnelling diode</em>: at energies where a standing wave fits
        between them, waves bouncing inside interfere constructively and <TexMath expr="T" /> rises to 1,
        even though each barrier on its own reflects most of the wave. A wide packet resolves these narrow
        peaks; a narrow one averages over them.
      </p>
      <h3>The numerics</h3>
      <p>
        The line is a grid of 6144 points with <TexMath expr="\Delta x = 0.05" />. Each step solves the
        Crank–Nicolson scheme
        <TexMath expr="\left(1 + \tfrac{i\Delta t}{2}H\right)\psi^{n+1} = \left(1 - \tfrac{i\Delta t}{2}H\right)\psi^{n}" />,
        a tridiagonal system, in <TexMath expr="O(N)" /> operations. The scheme is unitary, so without the
        absorbing layers the total probability stays 1 to rounding error. The layers at both ends add an
        imaginary potential <TexMath expr="-iW(x)" /> that soaks up outgoing waves. The probability each
        one removes is counted exactly, which is the "accounted for" readout. The tests check norm and
        energy conservation, free spreading <TexMath expr="\sigma(t) = \sigma\sqrt{1 + (t/2\sigma^2)^2}" />,
        the closed-form <TexMath expr="T(E)" />, and that simulated packets transmit the predicted fraction
        to within 1 %.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.qm {
  aspect-ratio: 16 / 8;
  max-height: 520px;
  cursor: crosshair;
}
@media (max-width: 600px) {
  .qm {
    aspect-ratio: 4 / 3;
  }
}
.tplot {
  display: block;
  width: 100%;
  height: 170px;
  border-radius: 10px;
  border: 1px solid var(--border);
  cursor: pointer;
}
</style>
