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
import { Chain, groupVelocity, modeEnergies, modeFrequency, modeMatrix, setMode, setPacket, setPluck } from '@/physics/chain'
import { chainSpecs, type ChainStart } from './params'
import { drawChain, drawModeBars, type Box } from './draw'
import { experiments } from './experiments'

const MAX_STEPS_PER_FRAME = 4000

const { values: p, resetParams } = useUrlParams(chainSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const kk = computed(() => Math.min(p.k, p.n))
let chain = new Chain(p.n)
let shapes = modeMatrix(p.n)
let energies = new Float64Array(p.n)
let shares = new Float64Array(p.n)
let e0 = 0
let dt = 0.1
let sinceSample = 0
let dropped = false
const tracked = ref<number[]>([1, 2, 3, 4])
const history = [0, 1, 2, 3].map(() => new RollingSeries(600))
const plotVersion = ref(0)
const stats = ref({ t: 0, share: 1, energy: 0, best: 0, bestT: 0 })
const broken = ref(false)

/** Modes whose share is plotted: k, 2k, 3k, 4k when one mode is excited (the α-term feeds harmonics), else 1–4. */
function trackedModes(): number[] {
  const base = p.start === 'mode' ? kk.value : 1
  const step = p.start === 'mode' ? kk.value : 1
  return [0, 1, 2, 3].map((i) => base + i * step).filter((m) => m <= p.n)
}

function restart() {
  const n = p.n
  if (chain.n !== n) {
    chain = new Chain(n)
    shapes = modeMatrix(n)
    energies = new Float64Array(n)
    shares = new Float64Array(n)
  }
  chain.params = { alpha: p.alpha, beta: p.beta, damping: p.damping }
  const k = kk.value
  if (p.start === 'mode') {
    const peak = Math.max(...shapes[k - 1]!.map(Math.abs))
    setMode(chain, k, p.amp / peak)
  } else if (p.start === 'pluck') {
    setPluck(chain, k, p.amp)
  } else {
    setPacket(chain, (k * Math.PI) / (n + 1), Math.max(2, n / 8), n / 4, p.amp)
  }
  // A stable step for the stiffest bond the start can produce (|d| ≲ 2·amp).
  const d = 2 * p.amp
  dt = 0.1 / Math.sqrt(1 + 2 * p.alpha * d + 3 * p.beta * d * d)
  e0 = chain.energy()
  broken.value = false
  dropped = false
  sinceSample = 0
  tracked.value = trackedModes()
  for (const h of history) h.clear()
  stats.value = { t: 0, share: 1, energy: e0, best: 0, bestT: 0 }
  sample()
  invalidate()
}

function sample() {
  modeEnergies(chain, shapes, energies)
  let tot = 0
  for (let i = 0; i < chain.n; i++) tot += energies[i]!
  for (let i = 0; i < chain.n; i++) shares[i] = tot > 0 ? energies[i]! / tot : 0
  tracked.value.forEach((m, i) => history[i]!.push(100 * shares[m - 1]!))
  const share = p.start === 'mode' ? shares[kk.value - 1]! : shares[0]!
  const s = stats.value
  let { best, bestT } = s
  // Recurrence: after the starting mode has given away most of its energy, record how much comes back.
  if (p.start === 'mode') {
    if (share < 0.3) dropped = true
    if (dropped && share > best) {
      best = share
      bestT = chain.time
    }
  }
  stats.value = { t: chain.time, share, energy: chain.energy(), best, bestT }
  plotVersion.value++
}

function step(frameDt: number) {
  if (broken.value) return
  const speed = 10 ** p.logSpeed
  const n = Math.min(MAX_STEPS_PER_FRAME, Math.max(1, Math.round((frameDt * speed) / dt)))
  for (let i = 0; i < n; i++) chain.step(dt)
  if (!Number.isFinite(chain.energy()) || chain.x.some((x) => Math.abs(x) > 100)) {
    // The α-potential has no floor: a bond squeezed past −1/α keeps collapsing.
    broken.value = true
    running.value = false
    return
  }
  // About 15 samples per second of wall time, so the plot covers ~40 s at any speed.
  sinceSample += frameDt
  if (sinceSample >= 1 / 15) {
    sinceSample = 0
    sample()
  }
}

function layout(): { chainBox: Box; barBox: Box } {
  const { width: w, height: h } = size
  const pad = Math.max(12, w * 0.04)
  return {
    chainBox: { x: pad, y: h * 0.03, w: w - 2 * pad, h: h * 0.5 },
    barBox: { x: pad, y: h * 0.6, w: w - 2 * pad, h: h * 0.32 },
  }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const { chainBox, barBox } = layout()
  drawChain(c, chainBox, chain, (chainBox.h / 2) * 0.7 / p.amp, col, p.start === 'pluck' ? kk.value : -1)
  drawModeBars(c, barBox, shares, col)
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'bottom'
  c.fillText('share of the energy in each normal mode', barBox.x, barBox.y - 4)
  c.textBaseline = 'top'
  c.fillText('k = 1', barBox.x, barBox.y + barBox.h + 4)
  c.textAlign = 'right'
  c.fillText(`k = ${p.n}`, barBox.x + barBox.w, barBox.y + barBox.h + 4)
  c.textAlign = 'left'
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Click the chain to pluck the nearest mass; higher clicks pluck harder.
function onDown(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const { chainBox } = layout()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top
  if (y > chainBox.y + chainBox.h) return
  let j = Math.round(((x - chainBox.x) / chainBox.w) * (p.n + 1))
  j = Math.min(p.n, Math.max(1, j))
  const frac = Math.abs(chainBox.y + chainBox.h / 2 - y) / ((chainBox.h / 2) * 0.7)
  const step = chainSpecs.amp.step
  p.amp = Math.min(chainSpecs.amp.max, Math.max(chainSpecs.amp.min, Math.round((frac * 2) / step) * step))
  p.start = 'pluck'
  p.k = j
  running.value = true
}

watch(() => [p.start, p.n, p.k, p.amp, p.alpha, p.beta, p.damping], restart)

function reset() {
  resetParams()
  restart()
}

restart()

const series = computed<PlotSeries[]>(() =>
  tracked.value.map((m, i) => ({
    label: `mode ${m}`,
    color: i,
    get length() {
      return history[i]!.length
    },
    at: (j: number) => history[i]!.at(j),
  })),
)

const startLabels: Record<ChainStart, string> = {
  mode: 'One normal mode',
  pluck: 'Pluck one mass',
  packet: 'Travelling wave packet',
}
const kLabel = computed(() => ({ mode: 'Mode number k', pluck: 'Mass plucked', packet: 'Wavenumber (as mode k)' })[p.start])
const kSpec = computed(() => ({ ...chainSpecs.k, max: p.n }))
const period1 = computed(() => (2 * Math.PI) / modeFrequency(p.n, 1))
const drift = computed(() => (e0 > 0 ? stats.value.energy / e0 - 1 : 0))
const vGroup = computed(() => groupVelocity((kk.value * Math.PI) / (p.n + 1)))
const fmtPct = (x: number) => `${(100 * x).toFixed(1)} %`
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Coupled oscillators and the FPUT paradox"
    :lede="`A chain of ${p.n} masses joined by springs, with the displacements drawn sideways. With slightly nonlinear springs, energy that starts in one normal mode spreads out, and then, against every expectation of 1955, comes back. Click the chain to pluck a mass.`"
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main chain"
      role="img"
      :aria-label="`Chain of ${p.n} masses, alpha ${p.alpha}, beta ${p.beta}, with a bar chart of the energy in each normal mode`"
      @pointerdown="onDown"
    />
    <LinePlot :series="series" :version="plotVersion" title="Share of the energy (%)" :y-min="0" :y-max="100" :height="130" />
    <p v-if="broken" class="broken" role="alert">
      The chain broke apart: with α = {{ p.alpha }} a bond squeezed past −1/α has no restoring force, so
      it keeps collapsing. Lower the amplitude or α, then press Reset.
    </p>

    <template #readouts>
      <span>t = <b>{{ stats.t.toFixed(0) }}</b> ({{ (stats.t / period1).toFixed(1) }} periods of mode 1)</span>
      <span v-if="p.start === 'mode'">energy in mode {{ kk }}: <b>{{ fmtPct(stats.share) }}</b></span>
      <span v-if="p.start === 'mode' && stats.best > 0.5">
        best return so far: <b>{{ fmtPct(stats.best) }}</b> at t = {{ stats.bestT.toFixed(0) }}
      </span>
      <span v-if="p.start === 'packet'">group velocity cos(q/2) = <b>{{ vGroup.toFixed(2) }}</b> masses per unit time</span>
      <span>energy change since start: <b>{{ drift.toExponential(1) }}</b></span>
      <span v-if="p.alpha === 0 && p.beta === 0">harmonic springs: the modes never exchange energy</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.start" label="Start with" :options="chainSpecs.start.options" :labels="startLabels" />
      <RangeControl v-model="p.k" :label="kLabel" :spec="kSpec" />
      <RangeControl v-model="p.amp" label="Largest starting displacement" :spec="chainSpecs.amp" />
      <RangeControl v-model="p.n" label="Masses N" :spec="chainSpecs.n" />
      <RangeControl v-model="p.alpha" label="Quadratic nonlinearity α" :spec="chainSpecs.alpha" />
      <RangeControl v-model="p.beta" label="Cubic nonlinearity β" :spec="chainSpecs.beta" />
      <RangeControl v-model="p.damping" label="Damping γ" :spec="chainSpecs.damping" />
      <RangeControl
        v-model="p.logSpeed"
        label="Speed"
        :spec="chainSpecs.logSpeed"
        :format="(v: number) => `${Math.round(10 ** v)} time units/s`"
      />
    </template>

    <template #explainer>
      <p>
        Each mass feels only its two neighbours. Writing <TexMath expr="d" /> for how far a spring is
        stretched beyond its rest length, it stores
      </p>
      <TexMath display expr="V(d) = \tfrac12 d^2 + \tfrac{\alpha}{3} d^3 + \tfrac{\beta}{4} d^4" />
      <p>
        and the masses obey <TexMath expr="\ddot x_j = V'(x_{j+1} - x_j) - V'(x_j - x_{j-1})" /> with the
        two walls held still. The equations are integrated with velocity Verlet, which keeps the energy
        error bounded (the readout shows it).
      </p>
      <h3>Normal modes</h3>
      <p>
        With <TexMath expr="\alpha = \beta = 0" /> the chain is linear and splits into <TexMath expr="N" />
        independent standing waves, the normal modes
        <TexMath expr="x_j \propto \sin\!\left(\frac{jk\pi}{N+1}\right)" />, each with its own frequency
      </p>
      <TexMath display expr="\omega_k = 2\sin\!\left(\frac{k\pi}{2(N+1)}\right),\qquad k = 1, \dots, N." />
      <p>
        The bars show the energy <TexMath expr="E_k = \tfrac12(\dot Q_k^2 + \omega_k^2 Q_k^2)" /> in each
        mode, where <TexMath expr="Q_k" /> is the chain's projection onto mode <TexMath expr="k" />. For
        linear springs every <TexMath expr="E_k" /> is constant: start in one mode and you stay there.
        Because <TexMath expr="\omega_k" /> bends over at large <TexMath expr="k" />, short waves travel
        more slowly, with group velocity <TexMath expr="d\omega/dq = \cos(q/2)" /> for wavenumber
        <TexMath expr="q = k\pi/(N+1)" />. That is the chain's dispersion.
      </p>
      <h3>The FPUT paradox</h3>
      <p>
        In 1953 Enrico Fermi, John Pasta, Stanislaw Ulam and Mary Tsingou ran one of the first numerical
        experiments, on the MANIAC computer at Los Alamos. They put all the energy into mode 1 of a chain
        with a small <TexMath expr="\alpha" />, expecting the nonlinearity to share it out evenly among all
        modes (equipartition), the way statistical mechanics says a solid reaches thermal equilibrium.
        Energy did flow into modes 2, 3 and 4, but then it flowed back: after about 150 periods of mode 1
        almost all of it was in mode 1 again. With the default settings here (32 masses,
        <TexMath expr="\alpha = 0.25" />, peak displacement 1, the parameters of their report) the
        return reaches about 98 % near <TexMath expr="t \approx 10{,}000" />.
      </p>
      <p>
        The explanation took decades. Zabusky and Kruskal showed in 1965 that the long-wave limit of
        the chain is the Korteweg–de Vries equation, whose solitons pass through each other and
        reassemble; later work tied the recurrence to the chain being close to an integrable system
        (the Toda lattice). At larger amplitudes or many more masses the chain does slowly approach
        equipartition, which is how the paradox is reconciled with thermodynamics.
      </p>
      <p>
        The tests check the mode frequencies against simulated periods, that each mode keeps its
        energy when <TexMath expr="\alpha = 0" />, energy conservation with nonlinear springs, the
        recurrence (more than 95 % back in mode 1 between <TexMath expr="t = 9{,}500" /> and
        <TexMath expr="10{,}800" />), and that a packet's centre moves at <TexMath expr="\cos(q/2)" />.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.chain {
  aspect-ratio: 16 / 9;
  max-height: 560px;
  cursor: crosshair;
}
@media (max-width: 600px) {
  .chain {
    aspect-ratio: 4 / 3;
  }
}
.broken {
  margin: 0.5rem 0 0;
  color: var(--danger);
}
</style>
