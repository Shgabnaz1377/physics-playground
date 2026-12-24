<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { RollingSeries } from '@/lib/series'
import {
  BOX_L,
  REVIVAL_TIME,
  Expansion,
  eigenfunctions,
  energy,
  firstLevel,
  gaussianPacket,
  grid,
  moments,
  project,
  type Well,
} from '@/physics/eigen'
import { lut } from '@/sims/quantum/draw'
import { eigenSpecs, type EigenState } from './params'
import { experiments } from './experiments'

const POINTS = 801
const STATES: Record<Well, number> = { harmonic: 60, box: 120 }
/** Visible x range for each well. */
const VIEW: Record<Well, [number, number]> = { harmonic: [-6.5, 6.5], box: [-0.25, BOX_L + 0.25] }

const { values: p, resetParams } = useUrlParams(eigenSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let xs = grid(p.well, POINTS)
let phi = eigenfunctions(p.well, xs, STATES[p.well])
let c0 = new Expansion(p.well, STATES[p.well])
let ct = new Expansion(p.well, STATES[p.well])
const re = new Float64Array(POINTS)
const im = new Float64Array(POINTS)
let t = 0
const series0 = new RollingSeries(600)
const series1 = new RollingSeries(600)
const plotVersion = ref(0)
const stats = ref({ t: 0, mean: 0, spread: 0, auto: 1 })
const captured = ref(1)
const meanE = ref(0)

const levelsShown = computed(() => Math.min(13, STATES[p.well]))

function restart() {
  const well = p.well
  if (c0.well !== well) {
    xs = grid(well, POINTS)
    phi = eigenfunctions(well, xs, STATES[well])
  }
  if (p.state === 'packet') {
    const centre = well === 'harmonic' ? p.x0 : p.pos * BOX_L
    const [r, i] = gaussianPacket(xs, centre, p.k0, p.sigma)
    if (well === 'box') xs.forEach((x, j) => { if (x <= 0 || x >= BOX_L) r[j] = i[j] = 0 })
    c0 = project(well, xs, phi, r, i)
    // A packet poking through a hard wall is cut off there; renormalise what is kept.
    captured.value = c0.norm()
    c0.normalize()
  } else {
    c0 = new Expansion(well, STATES[well])
    if (p.state === 'level') c0.re[p.m] = 1
    else if (p.m === p.n) c0.re[p.m] = 1
    else c0.re[p.m] = c0.re[p.n] = Math.SQRT1_2
    captured.value = 1
  }
  ct = new Expansion(well, STATES[well])
  meanE.value = c0.meanEnergy()
  t = 0
  series0.clear()
  series1.clear()
  sample()
  invalidate()
}

function sample() {
  c0.at(t, ct)
  ct.synthesize(phi, re, im)
  const m = moments(xs, re, im)
  const [a, b] = c0.overlap(ct)
  const auto = a * a + b * b
  stats.value = { t, mean: m.mean, spread: m.spread, auto }
  if (p.well === 'box') {
    series0.push(auto)
  } else {
    series0.push(m.mean)
    // Ehrenfest: a packet's centre follows the classical oscillator x(t) = x0 cos t + k0 sin t.
    if (p.state === 'packet') series1.push(p.x0 * Math.cos(t) + p.k0 * Math.sin(t))
  }
  plotVersion.value++
}

function step(dt: number) {
  t += dt * p.speed
  sample()
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const well = p.well
  const [vx0, vx1] = VIEW[well]
  const barW = Math.min(90, w * 0.14)
  const plotW = w - barW - 8
  const X = (x: number) => ((x - vx0) / (vx1 - vx0)) * plotW
  const first = firstLevel(well)
  const eTop = Math.max(energy(well, first + levelsShown.value - 1) * (well === 'box' ? 0.4 : 1), meanE.value * 1.6, energy(well, first + 2))
  const top = 10
  const bottom = h - 12
  const Y = (e: number) => bottom - (e / eTop) * (bottom - top)

  // Potential.
  c.fillStyle = col.grid
  c.globalAlpha = 0.5
  c.beginPath()
  if (well === 'harmonic') {
    c.moveTo(0, top)
    for (let px = 0; px <= plotW; px += 3) {
      const x = vx0 + (px / plotW) * (vx1 - vx0)
      c.lineTo(px, Math.max(top, Y(x * x / 2)))
    }
    c.lineTo(plotW, top)
  } else {
    c.rect(0, top, X(0), bottom - top)
    c.rect(X(BOX_L), top, plotW - X(BOX_L), bottom - top)
  }
  c.fill()
  c.globalAlpha = 1

  // Energy levels, with the weight |c_n|² as a bar on the right.
  c.font = '11px system-ui, sans-serif'
  c.textBaseline = 'middle'
  for (let k = 0; k < STATES[well]; k++) {
    const n = first + k
    const y = Y(energy(well, n))
    if (y < top) break
    const wgt = c0.re[k]! ** 2 + c0.im[k]! ** 2
    c.strokeStyle = col.grid
    c.lineWidth = 1
    c.beginPath()
    if (well === 'harmonic') {
      const xt = Math.sqrt(2 * energy(well, n))
      c.moveTo(X(-xt), y)
      c.lineTo(X(xt), y)
    } else {
      c.moveTo(X(0), y)
      c.lineTo(X(BOX_L), y)
    }
    c.stroke()
    c.fillStyle = col.series[1]
    c.fillRect(plotW + 8, y - 2, Math.max(wgt > 1e-4 ? 1 : 0, wgt * (barW - 22)), 4)
    c.fillStyle = col.muted
    if (k < 8 || wgt > 0.01) c.fillText(String(n), w - 14, y)
  }

  // ⟨E⟩ and |ψ|² coloured by phase, standing on the ⟨E⟩ line.
  const yE = Y(meanE.value)
  c.strokeStyle = col.muted
  c.setLineDash([4, 4])
  c.beginPath()
  c.moveTo(0, yE)
  c.lineTo(plotW, yE)
  c.stroke()
  c.setLineDash([])
  let peak = 0
  for (let j = 0; j < POINTS; j++) peak = Math.max(peak, re[j]! ** 2 + im[j]! ** 2)
  const scale = Math.min((yE - top) * 0.9, (bottom - top) * 0.45) / Math.max(peak, 0.4)
  const colorsLut = lut(col.dark)
  const colW = (plotW * (xs[1]! - xs[0]!)) / (vx1 - vx0) + 0.6
  for (let j = 0; j < POINTS; j++) {
    const d = re[j]! ** 2 + im[j]! ** 2
    if (d < 1e-5) continue
    const px = X(xs[j]!)
    if (px < 0 || px > plotW) continue
    const ph = Math.atan2(im[j]!, re[j]!)
    c.fillStyle = colorsLut[Math.floor(((ph + Math.PI) / (2 * Math.PI)) * 255)]!
    c.fillRect(px, yE - d * scale, colW, d * scale)
  }
  c.fillStyle = col.muted
  c.textBaseline = 'top'
  c.fillText('levels', plotW + 8, 2)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Click the well to put a wave packet there.
function onDown(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const barW = Math.min(90, rect.width * 0.14)
  const plotW = rect.width - barW - 8
  const [vx0, vx1] = VIEW[p.well]
  const x = vx0 + ((e.clientX - rect.left) / plotW) * (vx1 - vx0)
  p.state = 'packet'
  if (p.well === 'harmonic') p.x0 = Math.round(Math.min(4, Math.max(-4, x)) * 10) / 10
  else p.pos = Math.round(Math.min(0.9, Math.max(0.1, x / BOX_L)) * 100) / 100
}

watch(() => [p.well, p.state, p.x0, p.pos, p.k0, p.sigma, p.m, p.n], restart)

function reset() {
  resetParams()
  restart()
}

restart()

const series = computed<PlotSeries[]>(() =>
  p.well === 'box'
    ? [{ label: '|⟨ψ(0)|ψ(t)⟩|²', color: 0, get length() { return series0.length }, at: (i) => series0.at(i) }]
    : [
        { label: '⟨x⟩', color: 0, get length() { return series0.length }, at: (i) => series0.at(i) },
        ...(p.state === 'packet'
          ? [{ label: 'classical x(t)', color: 1, get length() { return series1.length }, at: (i: number) => series1.at(i) }]
          : []),
      ],
)

const wellLabels: Record<Well, string> = { harmonic: 'Harmonic oscillator', box: 'Infinite square well' }
const stateLabels: Record<EigenState, string> = { packet: 'Gaussian wave packet', pair: 'Two levels, equal mix', level: 'One energy level' }
const levelSpec = computed(() => eigenSpecs.m)
const fmtLevel = (k: number) => `n = ${firstLevel(p.well) + k}`
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Quantum states and revivals"
    :lede="`Exact time evolution in the ${p.well === 'harmonic' ? 'harmonic oscillator' : 'infinite square well'}, by summing energy eigenstates with their phases. |ψ|² is coloured by phase; the bars on the right show how much of each level the state contains. Click the well to put a wave packet there.`"
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main eigen"
      role="img"
      :aria-label="`Probability density of a quantum state in the ${wellLabels[p.well]}, with its energy levels`"
      @pointerdown="onDown"
    />
    <LinePlot
      :series="series"
      :version="plotVersion"
      :title="p.well === 'box' ? 'Return probability |⟨ψ(0)|ψ(t)⟩|²' : 'Centre of the packet'"
      :y-min="p.well === 'box' ? 0 : undefined"
      :y-max="p.well === 'box' ? 1 : undefined"
      :height="120"
    />

    <template #readouts>
      <span>t = <b>{{ stats.t.toFixed(2) }}</b><template v-if="p.well === 'box'"> ({{ (stats.t / REVIVAL_TIME).toFixed(3) }} of the revival time 4π)</template></span>
      <span>⟨E⟩ = <b>{{ meanE.toFixed(3) }}</b></span>
      <span>⟨x⟩ = <b>{{ stats.mean.toFixed(3) }}</b></span>
      <span>Δx = <b>{{ stats.spread.toFixed(3) }}</b></span>
      <span v-if="p.well === 'box'">return probability = <b>{{ stats.auto.toFixed(4) }}</b></span>
      <span v-if="captured < 0.999" class="warn">{{ (100 * (1 - captured)).toFixed(1) }} % of the packet was cut off by the walls or the levels kept</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.well" label="Potential" :options="eigenSpecs.well.options" :labels="wellLabels" />
      <ChoiceControl v-model="p.state" label="Start with" :options="eigenSpecs.state.options" :labels="stateLabels" />
      <template v-if="p.state === 'packet'">
        <RangeControl v-if="p.well === 'harmonic'" v-model="p.x0" label="Starting position x₀" :spec="eigenSpecs.x0" />
        <RangeControl v-else v-model="p.pos" label="Starting position (fraction of the box)" :spec="eigenSpecs.pos" />
        <RangeControl v-model="p.k0" label="Starting momentum k₀" :spec="eigenSpecs.k0" />
        <RangeControl v-model="p.sigma" label="Width σ" :spec="eigenSpecs.sigma" />
      </template>
      <template v-else>
        <RangeControl v-model="p.m" label="Level" :spec="levelSpec" :format="fmtLevel" />
        <RangeControl v-if="p.state === 'pair'" v-model="p.n" label="Second level" :spec="eigenSpecs.n" :format="fmtLevel" />
      </template>
      <RangeControl v-model="p.speed" label="Speed" :spec="eigenSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        An energy eigenstate <TexMath expr="\varphi_n" /> only picks up a phase as time passes,
        <TexMath expr="\varphi_n e^{-iE_n t}" />, so its <TexMath expr="|\psi|^2" /> never moves. Every
        other state is a sum of eigenstates, and the page evolves it exactly (units
        <TexMath expr="\hbar = m = 1" />):
      </p>
      <TexMath display expr="\psi(x,t) = \sum_n c_n\, \varphi_n(x)\, e^{-iE_n t},\qquad c_n = \int \varphi_n(x)\,\psi(x,0)\,dx" />
      <p>
        The bars show <TexMath expr="|c_n|^2" />, the probability of measuring energy
        <TexMath expr="E_n" />. They never change, which is why <TexMath expr="\langle E\rangle" /> is
        constant. Motion comes only from interference between levels, at the frequencies
        <TexMath expr="E_n - E_m" />: an equal mix of two levels sloshes back and forth at exactly that
        frequency.
      </p>
      <h3>Harmonic oscillator</h3>
      <p>
        For <TexMath expr="V = x^2/2" /> the levels are evenly spaced, <TexMath expr="E_n = n + \tfrac12" />,
        so every state repeats with period <TexMath expr="2\pi" /> and the centre of any packet follows
        the classical motion <TexMath expr="x_0\cos t + k_0\sin t" /> (Ehrenfest's theorem, exact here).
        A ground state shifted by <TexMath expr="x_0" /> (width <TexMath expr="\sigma = 1/\sqrt2" />) is a
        <em>coherent state</em>: it swings without spreading, the closest quantum mechanics gets to a
        classical particle. A narrower packet is <em>squeezed</em> and breathes at twice the frequency,
        <TexMath expr="\Delta x^2 = \sigma^2\cos^2 t + \sin^2 t/(4\sigma^2)" />.
      </p>
      <h3>Infinite square well and revivals</h3>
      <p>
        In a box of width <TexMath expr="\pi" /> the levels are <TexMath expr="E_n = n^2/2" />. A
        localised packet bounces off the walls but also spreads, and soon fills the box with an
        interference pattern. Because every <TexMath expr="E_n" /> is a multiple of <TexMath expr="1/2" />
        with <TexMath expr="n^2" /> integer, all the phases line up again at
        <TexMath expr="T_{\rm rev} = 4\pi" />: the packet reassembles exactly. At
        <TexMath expr="T_{\rm rev}/2" /> it reappears mirrored, and at simple fractions of
        <TexMath expr="T_{\rm rev}" /> as several smaller copies (fractional revivals). The plot shows the
        return probability <TexMath expr="|\langle\psi(0)|\psi(t)\rangle|^2" />, which climbs back to 1.
        Revivals like these have been observed in Rydberg atoms and trapped ions.
      </p>
      <p>
        The tests check that the eigenfunctions are orthonormal, that a coherent state follows
        <TexMath expr="x_0\cos t" /> with constant width <TexMath expr="1/\sqrt2" />, the breathing of a
        squeezed state, the two-level frequency, the exact revival at <TexMath expr="4\pi" /> and the
        mirror image at <TexMath expr="2\pi" />.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.eigen {
  aspect-ratio: 16 / 10;
  max-height: 600px;
  cursor: crosshair;
}
@media (max-width: 600px) {
  .eigen {
    aspect-ratio: 1 / 1;
  }
}
.warn {
  color: var(--danger);
}
</style>
