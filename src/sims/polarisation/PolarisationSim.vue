<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries, type RefLine } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import {
  describe as describeState,
  ellipse,
  fieldAt,
  intensity,
  polariser,
  throughChain,
  wavePlate,
  type Jones,
  type JonesMatrix,
} from '@/physics/polarisation'
import { polSpecs } from './params'
import { experiments } from './experiments'

const DEG = Math.PI / 180

const { values: p, resetParams } = useUrlParams(polSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

interface Element {
  kind: 'polariser' | 'quarter' | 'half'
  angle: number
  label: string
}

/** The chain for a setup, given the turned angle a1, the analyser a2 and the count n. */
function chainFor(setup: typeof p.setup, a1: number, a2: number, n: number): Element[] {
  const P = (angle: number, label: string): Element => ({ kind: 'polariser', angle, label })
  switch (setup) {
    case 'malus':
      return [P(0, 'polariser'), P(a1, 'analyser')]
    case 'three':
      return [P(0, 'polariser'), P(a1, 'middle'), P(90, 'analyser')]
    case 'many':
      return [P(0, 'polariser'), ...Array.from({ length: n }, (_, k) => P(((k + 1) * 90) / n, k === n - 1 ? 'last' : ''))]
    case 'quarter':
      return [P(0, 'polariser'), { kind: 'quarter', angle: a1, label: 'λ/4 plate' }, P(a2, 'analyser')]
    case 'half':
      return [P(0, 'polariser'), { kind: 'half', angle: a1, label: 'λ/2 plate' }, P(a2, 'analyser')]
  }
}
const matrixOf = (e: Element): JonesMatrix =>
  e.kind === 'polariser' ? polariser(e.angle * DEG) : wavePlate(e.kind === 'quarter' ? Math.PI / 2 : Math.PI, e.angle * DEG)

function run(els: Element[]): Jones[] {
  return throughChain(els[0]!.angle * DEG, els.slice(1).map(matrixOf))
}

const elements = computed(() => chainFor(p.setup, p.a1, p.a2, p.n))
/** Beam state after each element (index 0 is after the first polariser). */
const states = computed(() => run(elements.value))
const finalI = computed(() => intensity(states.value.at(-1)!))

// ---- Sweep plot ----
const SWEEP = 181
const sweep = computed(() => {
  const out = new Float64Array(p.setup === 'many' ? 40 : SWEEP)
  if (p.setup === 'many') for (let k = 0; k < 40; k++) out[k] = intensity(run(chainFor('many', 0, 0, k + 1)).at(-1)!)
  else
    for (let a = 0; a < SWEEP; a++) {
      const els = p.setup === 'quarter' || p.setup === 'half' ? chainFor(p.setup, p.a1, a, p.n) : chainFor(p.setup, a, p.a2, p.n)
      out[a] = intensity(run(els).at(-1)!)
    }
  return out
})
const plotVersion = computed(() => sweep.value.length + sweep.value[7]! + finalI.value)
const series = computed<PlotSeries[]>(() => [{ label: 'light through', color: 0, length: sweep.value.length, at: (i) => sweep.value[i]! }])
const refLines = computed<RefLine[]>(() => [{ y: finalI.value, label: 'now' }])
const plotTitle = computed(() =>
  p.setup === 'many'
    ? 'Fraction of the source getting through, against the number of polarisers after the first (1 to 40)'
    : p.setup === 'quarter' || p.setup === 'half'
      ? 'Fraction of the source getting through, against the analyser angle from 0° to 180°'
      : `Fraction of the source getting through, against the ${p.setup === 'three' ? 'middle polariser' : 'analyser'} angle from 0° to 180°`,
)

// ---- Drawing ----
let phase = 0
function step(dt: number) {
  phase += dt * 4
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const col = colors.value
  const w = size.width
  const h = size.height
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const els = elements.value
  const sts = states.value
  const insetR = Math.min(34, h * 0.12)
  const yc = h * 0.42
  const A = Math.min(h * 0.2, 70)
  const z0 = 24
  const z1 = w - 24
  // Element positions: the source segment is a bit longer.
  const gapCount = els.length + 0.6
  const zAt = (i: number) => z0 + ((i + 1.2) / gapCount) * (z1 - z0)
  const proj = (z: number, ex: number, ey: number): [number, number] => [z + ex * A * 0.45, yc - ey * A + ex * A * 0.28]

  // Beam axis.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(z0, yc)
  c.lineTo(z1, yc)
  c.stroke()

  const k = 0.11
  // Unpolarised source: the direction wanders at random from one stretch to the next.
  c.strokeStyle = col.muted
  c.lineWidth = 1.5
  const zFirst = zAt(0)
  for (let z = z0; z < zFirst - 6; z += 7) {
    const cell = Math.floor((z + phase * 22) / 30)
    const ang = ((Math.sin(cell * 12.9898) * 43758.5453) % 1) * Math.PI
    const amp = Math.cos(phase * 1.0 - z * k) / Math.SQRT2
    const [x, y] = proj(z, amp * Math.cos(ang), amp * Math.sin(ang))
    c.beginPath()
    c.moveTo(z, yc)
    c.lineTo(x, y)
    c.stroke()
  }

  // Polarised segments.
  for (let i = 0; i < els.length; i++) {
    const from = zAt(i)
    const to = i + 1 < els.length ? zAt(i + 1) : z1
    const v = sts[i]!
    if (intensity(v) < 1e-6) continue
    c.strokeStyle = col.accent
    c.globalAlpha = 0.5
    c.lineWidth = 1
    for (let z = from + 4; z < to - 2; z += 7) {
      const [ex, ey] = fieldAt(v, phase - z * k)
      const [x, y] = proj(z, Math.SQRT2 * ex, Math.SQRT2 * ey)
      c.beginPath()
      c.moveTo(z, yc)
      c.lineTo(x, y)
      c.stroke()
    }
    c.globalAlpha = 1
    c.lineWidth = 2.2
    c.beginPath()
    for (let z = from + 2; z <= to - 2; z += 2) {
      const [ex, ey] = fieldAt(v, phase - z * k)
      const [x, y] = proj(z, Math.SQRT2 * ex, Math.SQRT2 * ey)
      if (z === from + 2) c.moveTo(x, y)
      else c.lineTo(x, y)
    }
    c.stroke()
  }

  // Elements: discs seen at an angle, with their axis.
  const showLabels = els.length <= 6
  els.forEach((e, i) => {
    const z = zAt(i)
    const R = 1.35
    c.fillStyle = e.kind === 'polariser' ? col.fg : col.series[1]
    c.globalAlpha = 0.1
    c.beginPath()
    for (let u = 0; u <= 48; u++) {
      const a = (u / 48) * 2 * Math.PI
      const [x, y] = proj(z, R * Math.cos(a), R * Math.sin(a))
      if (u) c.lineTo(x, y)
      else c.moveTo(x, y)
    }
    c.fill()
    c.globalAlpha = 1
    c.strokeStyle = e.kind === 'polariser' ? col.fg : col.series[1]
    c.lineWidth = els.length > 12 ? 1 : 1.6
    c.stroke()
    const th = e.angle * DEG
    const [ax, ay] = proj(z, R * Math.cos(th), R * Math.sin(th))
    const [bx, by] = proj(z, -R * Math.cos(th), -R * Math.sin(th))
    c.setLineDash(e.kind === 'polariser' ? [] : [5, 4])
    c.lineWidth = e.kind === 'polariser' ? 3 : 2
    c.beginPath()
    c.moveTo(ax, ay)
    c.lineTo(bx, by)
    c.stroke()
    c.setLineDash([])
    if (showLabels) {
      c.fillStyle = col.fg
      c.font = '12px system-ui, sans-serif'
      c.textAlign = 'center'
      c.fillText(`${e.label} ${Math.round(e.angle)}°`, z, yc - A * 1.55)
    }
  })

  // End-on views of the light after each element, with x right and y up.
  const insetY = h - insetR - 22
  const insets = els.length <= 8 ? els.map((_, i) => i) : [0, Math.floor(els.length / 2), els.length - 1]
  for (const i of insets) {
    const from = zAt(i)
    const to = i + 1 < els.length ? zAt(i + 1) : z1
    const cx = (from + to) / 2
    const v = sts[i]!
    c.strokeStyle = col.grid
    c.lineWidth = 1
    c.beginPath()
    c.arc(cx, insetY, insetR, 0, 2 * Math.PI)
    c.stroke()
    const I = intensity(v)
    if (I > 1e-6) {
      const sc = insetR * Math.SQRT2 * 0.95
      c.strokeStyle = col.accent
      c.lineWidth = 1.5
      c.beginPath()
      for (let u = 0; u <= 60; u++) {
        const [ex, ey] = fieldAt(v, (u / 60) * 2 * Math.PI)
        if (u) c.lineTo(cx + ex * sc, insetY - ey * sc)
        else c.moveTo(cx + ex * sc, insetY - ey * sc)
      }
      c.stroke()
      const [ex, ey] = fieldAt(v, phase - cx * k)
      c.lineWidth = 2.5
      c.beginPath()
      c.moveTo(cx, insetY)
      c.lineTo(cx + ex * sc, insetY - ey * sc)
      c.stroke()
    }
    c.fillStyle = col.muted
    c.font = '11px system-ui, sans-serif'
    c.textAlign = 'center'
    c.fillText(`${(I * 100).toFixed(I < 0.01 && I > 0 ? 2 : 1)}%`, cx, insetY + insetR + 14)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(states, () => invalidate())

function reset() {
  resetParams()
  invalidate()
}

const setupLabels = {
  malus: "Two polarisers (Malus's law)",
  three: 'Three polarisers',
  many: 'Many polarisers in small steps',
  quarter: 'Quarter-wave plate',
  half: 'Half-wave plate',
}
const a1Label = computed(() =>
  p.setup === 'malus' ? 'Analyser angle' : p.setup === 'three' ? 'Middle polariser angle' : 'Wave plate fast axis',
)
const final = computed(() => describeState(states.value.at(-1)!))
const beforeAnalyser = computed(() => (states.value.length >= 2 ? describeState(states.value.at(-2)!) : ''))
const chi = computed(() => ellipse(states.value.at(-2) ?? states.value[0]!).chi)
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Polarised light: polarisers and wave plates"
    lede="Light is a wave whose electric field points across the beam. Polarisers pick out one direction, wave plates delay one direction against the other. Line them up and watch the field: linear, circular, elliptical, or gone."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A beam passing ${elements.length} elements; ${(finalI * 100).toFixed(1)} % of the source gets through, ${final}.`"
    />
    <LinePlot :series="series" :version="plotVersion" :title="plotTitle" :y-min="0" :y-max="0.5" :ref-lines="refLines" :height="110" />

    <template #readouts>
      <span>through the first polariser <b>50%</b> (unpolarised light)</span>
      <span>at the end <b>{{ (finalI * 100).toFixed(finalI < 0.01 && finalI > 0 ? 3 : 1) }}%</b> of the source, {{ final }}</span>
      <span v-if="p.setup === 'quarter' || p.setup === 'half'">after the plate: <b>{{ beforeAnalyser }}</b><template v-if="p.setup === 'quarter'"> (ellipticity angle {{ (chi / DEG).toFixed(1) }}°)</template></span>
      <span v-if="p.setup === 'many'">formula ½ cos<sup>2N</sup>(90°/N) = <b>{{ (50 * Math.cos((Math.PI / 2) / p.n) ** (2 * p.n)).toFixed(2) }}%</b></span>
      <span v-if="p.setup === 'malus'">formula ½ cos²θ = <b>{{ (50 * Math.cos(p.a1 * DEG) ** 2).toFixed(1) }}%</b></span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.setup" label="Setup" :options="polSpecs.setup.options" :labels="setupLabels" />
      <RangeControl v-if="p.setup !== 'many'" v-model="p.a1" :label="a1Label" unit="°" :spec="polSpecs.a1" />
      <RangeControl v-if="p.setup === 'quarter' || p.setup === 'half'" v-model="p.a2" label="Analyser angle" unit="°" :spec="polSpecs.a2" />
      <RangeControl v-if="p.setup === 'many'" v-model="p.n" label="Polarisers after the first" :spec="polSpecs.n" />
      <p class="hint">Circles below the beam show the field end-on (x right, y up), with the percentage of the source still there.</p>
    </template>

    <template #explainer>
      <p>
        In a light wave travelling along <TexMath expr="z" />, the electric field points across the beam. Write it as two
        components with complex amplitudes, the <b>Jones vector</b> <TexMath expr="(E_x, E_y)" />, so that
        <TexMath expr="\mathbf E(t) = \operatorname{Re}\,[(E_x, E_y)\, e^{-i\omega t}]" />. In phase, the tip of the field moves on
        a line: <b>linear</b> polarisation. A quarter cycle apart with equal sizes, it goes round a circle: <b>circular</b>. Anything
        else is an ellipse. Intensity is <TexMath expr="|E_x|^2 + |E_y|^2" />.
      </p>
      <p>
        Each element is a 2 × 2 matrix. An ideal polariser along <TexMath expr="\theta" /> keeps only the component along
        <TexMath expr="(\cos\theta, \sin\theta)" />, so linear light at angle <TexMath expr="\alpha" /> to it keeps
      </p>
      <TexMath display expr="I = I_0 \cos^2(\theta - \alpha) \qquad \text{(Malus, 1809)} ." />
      <p>
        That is why a third polariser between two crossed ones lets light through: it doesn't only remove light, it leaves what it
        passes pointing its way, and the last polariser is then only 45° off. With <TexMath expr="N" /> small steps the losses
        shrink as <TexMath expr="\cos^{2N}(\pi/2N) \to 1" />: a slow enough turn costs nothing.
      </p>
      <h3>Wave plates</h3>
      <p>
        A wave plate is a crystal in which light polarised along its fast axis travels a little faster than along the slow axis.
        After the plate one component lags by <TexMath expr="\delta" />: a quarter cycle for a <b>quarter-wave plate</b>, half a cycle
        for a <b>half-wave plate</b>. Linear light at 45° to a quarter-wave plate has equal parts on the two axes, now a quarter
        cycle apart: circular light, which any polariser halves. A half-wave plate mirrors linear light in its fast axis, turning
        it by <TexMath expr="2\theta" />, with no loss.
      </p>
      <p>
        The tests check Malus's law, crossed polarisers, the three-polariser eighth and the <TexMath expr="N" />-step formula, that a
        quarter-wave plate at 45° makes circular light and two of them make a half-wave plate, that a half-wave plate turns linear
        light by <TexMath expr="2\theta" />, the turning direction of circular light, that a polariser passes half of circular light
        at any angle, and that passive elements never add energy.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(300px, 40vw, 440px);
  display: block;
  border-radius: 8px;
}
.hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--fg-muted);
}
</style>
