<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { effectivePotential, floquet, kapitzaThreshold, rk4, type KapitzaParams, type KState } from '@/physics/kapitza'
import { kapitzaSpecs } from './params'
import { experiments } from './experiments'

const G = 9.81
const DEG = Math.PI / 180
const { values: p, resetParams } = useUrlParams(kapitzaSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const P = computed<KapitzaParams>(() => ({ g: G, l: p.len / 100, a: p.amp / 100, w: 2 * Math.PI * p.freq, gamma: p.damp }))
const threshold = computed(() => (p.amp > 0 ? kapitzaThreshold(P.value) / (2 * Math.PI) : Infinity))
const upStable = computed(() => (p.freq > 0 && p.amp > 0 ? floquet(P.value, 'up', 600).stable : false))
const downStable = computed(() => (p.freq > 0 && p.amp > 0 ? floquet(P.value, 'down', 600).stable : true))

const s: KState = { theta: 0, omega: 0, t: 0 }
/** Recent angles for the trace: [time, angle wrapped to (−π, π] about the top]. */
let trace: [number, number][] = []
const angle = ref(0)

function restart() {
  s.theta = p.start * DEG
  s.omega = 0
  s.t = 0
  trace = []
  angle.value = s.theta
  invalidate()
}

function step(dt: number) {
  const run = Math.min(dt, 1 / 30) * p.slow
  const pv = P.value
  // Keep at least 40 steps per shake, and steps no longer than 2 ms.
  const h = Math.min(0.002, p.freq > 0 ? 1 / (40 * p.freq) : 0.002)
  const n = Math.max(1, Math.ceil(run / h))
  for (let i = 0; i < n; i++) {
    rk4(s, run / n, pv)
    if (i % Math.max(1, Math.floor(n / 8)) === 0) trace.push([s.t, s.theta])
  }
  const tMin = s.t - 10 * p.slow
  while (trace.length && trace[0]![0] < tMin) trace.shift()
  angle.value = s.theta
}

/** Angle wrapped into (−π, π]. */
const wrap = (q: number) => q - 2 * Math.PI * Math.round(q / (2 * Math.PI))

function drawPendulum(c: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
  const col = colors.value
  const l = p.len / 100
  const a = p.amp / 100
  const sc = (Math.min(w, h) * 0.4) / (l + a)
  const cx = ox + w / 2
  const cy = oy + h / 2
  const shake = a * Math.cos(2 * Math.PI * p.freq * s.t)
  // The range the pivot covers: at high frequency the eye sees a blur.
  c.fillStyle = col.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'
  c.fillRect(cx - 30, cy - a * sc - 4, 60, 2 * a * sc + 8)
  c.strokeStyle = col.muted
  c.lineWidth = 1
  c.setLineDash([4, 4])
  c.beginPath()
  c.arc(cx, cy, l * sc, 0, 2 * Math.PI)
  c.stroke()
  c.setLineDash([])
  const py = cy - shake * sc
  // The shaker.
  c.fillStyle = col.muted
  c.fillRect(cx - 4, py, 8, h - (py - oy) - 8)
  c.fillRect(cx - 26, py - 3, 52, 6)
  const bx = cx + Math.sin(s.theta) * l * sc
  const by = py + Math.cos(s.theta) * l * sc
  c.strokeStyle = col.fg
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(cx, py)
  c.lineTo(bx, by)
  c.stroke()
  c.fillStyle = col.accent
  c.beginPath()
  c.arc(bx, by, 11, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(cx, py, 4, 0, 2 * Math.PI)
  c.fill()
  c.font = '12px system-ui, sans-serif'
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.fillText(p.slow < 1 ? `${(1 / p.slow).toFixed(0)}× slow motion` : 'real time', ox + 10, oy + 18)
  c.fillText(`pivot shakes ±${p.amp} cm at ${p.freq} Hz`, ox + 10, oy + h - 10)
}

function drawPotential(c: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
  const col = colors.value
  const L = 40
  const R = 12
  const T = 26
  const B = 26
  const pv = P.value
  const N = 160
  const U: number[] = []
  // Plotted against the angle from upright, so the upside-down position sits in the middle.
  for (let i = 0; i <= N; i++) U.push(effectivePotential(-Math.PI + (2 * Math.PI * i) / N + Math.PI, pv))
  const uMin = Math.min(...U)
  const uMax = Math.max(...U)
  const span = Math.max(1e-9, uMax - uMin)
  const X = (q: number) => ox + L + ((q + Math.PI) / (2 * Math.PI)) * (w - L - R)
  const Y = (u: number) => oy + T + (1 - (u - uMin) / span) * (h - T - B)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  for (const q of [-Math.PI, -Math.PI / 2, 0, Math.PI / 2, Math.PI]) {
    c.beginPath()
    c.moveTo(X(q), oy + T)
    c.lineTo(X(q), oy + h - B)
    c.stroke()
  }
  c.strokeStyle = col.accent
  c.lineWidth = 2
  c.beginPath()
  U.forEach((u, i) => {
    const q = -Math.PI + (2 * Math.PI * i) / N
    if (i) c.lineTo(X(q), Y(u))
    else c.moveTo(X(q), Y(u))
  })
  c.stroke()
  const q = wrap(s.theta - Math.PI)
  c.fillStyle = col.series[1]
  c.beginPath()
  c.arc(X(q), Y(effectivePotential(q + Math.PI, pv)) - 7, 6, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('upright', X(0), oy + h - 10)
  c.fillText('down', X(-Math.PI) + 12, oy + h - 10)
  c.fillText('down', X(Math.PI) - 12, oy + h - 10)
  c.fillStyle = col.fg
  c.font = '600 12px system-ui, sans-serif'
  c.fillText('effective potential the slow swing feels', ox + w / 2, oy + 14)
}

function drawTrace(c: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
  const col = colors.value
  const L = 40
  const R = 12
  const T = 24
  const B = 22
  const span = 10 * p.slow
  const X = (t: number) => ox + L + (1 - (s.t - t) / span) * (w - L - R)
  // Angle from upright, so a balanced pendulum draws a flat line through the middle.
  const Y = (q: number) => oy + T + ((Math.PI - q) / (2 * Math.PI)) * (h - T - B)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'right'
  for (const [q, lab] of [
    [Math.PI, 'down'],
    [0, 'up'],
    [-Math.PI, 'down'],
  ] as const) {
    c.beginPath()
    c.moveTo(ox + L, Y(q))
    c.lineTo(ox + w - R, Y(q))
    c.stroke()
    c.fillText(lab, ox + L - 5, Y(q) + 4)
  }
  c.strokeStyle = col.series[0]
  c.lineWidth = 1.6
  c.beginPath()
  let prev = NaN
  for (const [t, th] of trace) {
    // Swinging all the way round the bottom breaks the line.
    const q = wrap(th - Math.PI)
    if (!Number.isNaN(prev) && Math.abs(q - prev) < Math.PI) c.lineTo(X(t), Y(q))
    else c.moveTo(X(t), Y(q))
    prev = q
  }
  c.stroke()
  c.fillStyle = col.fg
  c.font = '600 12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText(`angle from upright, the last ${+(10 * p.slow).toPrecision(2)} s`, ox + w / 2, oy + 14)
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  c.fillStyle = colors.value.bg
  c.fillRect(0, 0, w, h)
  if (w > 640) {
    const lw = Math.round(w * 0.46)
    drawPendulum(c, 0, 0, lw, h)
    drawPotential(c, lw, 0, w - lw, h * 0.5)
    drawTrace(c, lw, h * 0.5, w - lw, h * 0.5)
  } else {
    const th = Math.round(h * 0.5)
    drawPendulum(c, 0, 0, w, th)
    drawPotential(c, 0, th, w, (h - th) / 2)
    drawTrace(c, 0, th + (h - th) / 2, w, (h - th) / 2)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.start, p.len], restart, { immediate: true })
watch(() => [p.freq, p.amp, p.damp, p.slow], () => invalidate())

function reset() {
  resetParams()
  restart()
}

const fromUp = computed(() => Math.abs(wrap(angle.value - Math.PI)) / DEG)
const peakG = computed(() => ((p.amp / 100) * (2 * Math.PI * p.freq) ** 2) / G)
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Kapitza's pendulum: balanced upside down"
    lede="Shake a pendulum's pivot up and down fast enough and it will stand on its head. Find the threshold, watch the trick in slow motion, and see the effective potential that holds it up."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A ${p.len} cm pendulum whose pivot shakes ±${p.amp} cm at ${p.freq} Hz; it is now ${fromUp.toFixed(0)}° from upright.`"
    />

    <template #readouts>
      <span>now <b>{{ fromUp.toFixed(0) }}°</b> from upright</span>
      <span>upside down is <b>{{ upStable ? 'stable' : 'unstable' }}</b></span>
      <span>needs at least <b>{{ Number.isFinite(threshold) ? threshold.toFixed(1) + ' Hz' : '–' }}</b> (a ω &gt; √(2 g l))</span>
      <span>pivot's peak acceleration <b>{{ peakG.toFixed(0) }} g</b></span>
      <span v-if="!downStable">hanging down is <b>unstable</b>: parametric resonance</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.freq" label="Shaking frequency" unit="Hz" :spec="kapitzaSpecs.freq" />
      <RangeControl v-model="p.amp" label="Shaking amplitude" unit="cm" :spec="kapitzaSpecs.amp" />
      <RangeControl v-model="p.len" label="Pendulum length" unit="cm" :spec="kapitzaSpecs.len" />
      <RangeControl v-model="p.damp" label="Friction" unit="1/s" :spec="kapitzaSpecs.damp" />
      <RangeControl v-model="p.start" label="Release angle" unit="°" :spec="kapitzaSpecs.start" hint="from hanging down; 180 is upside down" />
      <RangeControl v-model="p.slow" label="Playback speed" :spec="kapitzaSpecs.slow" hint="1 is real time" />
    </template>

    <template #explainer>
      <p>
        In the frame of a pivot moving as <TexMath expr="a\cos\omega t" />, gravity is joined by the pivot's own acceleration, so
        with <TexMath expr="\theta" /> measured from hanging straight down,
      </p>
      <TexMath display expr="\ddot\theta = -\frac{g - a\omega^2\cos\omega t}{l}\,\sin\theta - \gamma\dot\theta ." />
      <p>
        When the shaking is fast, the pendulum's motion splits into a slow swing and a small fast jiggle. Averaging over one shake,
        as Kapitza did in 1951, the jiggle adds a term to the potential the slow swing feels:
      </p>
      <TexMath display expr="U_\text{eff}(\theta) = -\frac{g}{l}\cos\theta + \Big(\frac{a\omega}{2l}\Big)^2 \sin^2\theta ." />
      <p>
        The new term is smallest straight up and straight down, so it can turn the top from a hill into a valley. It wins when
      </p>
      <TexMath display expr="a^2\omega^2 > 2 g l ." />
      <p>
        The page checks stability exactly too, from the Floquet multipliers of small oscillations over one shaking period, the
        theory of Mathieu's equation. The same theory predicts parametric resonance: shaken at twice its natural frequency, a
        hanging pendulum swings up by itself, as a child pumps a swing. Paul traps hold single ions in place with the same trick,
        using a rapidly alternating electric field instead of a shaking pivot.
      </p>
      <p>
        The tests check that the hanging position is stable and the inverted one unstable without shaking, that the Floquet
        multipliers switch at the Kapitza threshold within a few percent, that the effective potential's top turns into a minimum
        there, that a full simulation stays upright above the threshold and falls below, and the first Mathieu resonance tongue.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(380px, 42vw, 520px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 640px) {
  .stage {
    height: 640px;
  }
}
</style>
