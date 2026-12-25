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
import { RollingSeries } from '@/lib/series'
import { axisStability, bodyL, energy, labL, rotate, step as rk4, type State, type Vec3 } from '@/physics/rigid'
import { drawBody, toCamera, type View } from './render'
import { initialState, shapeBody } from './shapes'
import { spinningSpecs } from './params'
import { experiments } from './experiments'

const DT = 0.002
const AXIS = { smallest: 0, intermediate: 1, largest: 2 } as const
const AXIS_NAMES = ['1 (smallest I)', '2 (intermediate)', '3 (largest I)']

const { values: p, resetParams } = useUrlParams(spinningSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const body = computed(() => shapeBody(p.shape))
const k = computed(() => AXIS[p.axis])

let s: State = initialState(body.value, k.value, p.spin, (p.tilt * Math.PI) / 180)
let E0 = 0
let L0: Vec3 = [0, 0, 1]
const t = ref(0)
const flips = ref(0)
let lastSign = 1
let firstFlip = NaN
let lastFlip = NaN
const drift = ref({ e: 0, dir: 0 })
const trail: Vec3[] = []
const TRAIL = 1400

const SERIES = 600
const w1 = new RollingSeries(SERIES)
const w2 = new RollingSeries(SERIES)
const w3 = new RollingSeries(SERIES)
const plotVersion = ref(0)

function restart() {
  s = initialState(body.value, k.value, p.spin, (p.tilt * Math.PI) / 180)
  E0 = energy(body.value.I, s.w)
  L0 = labL(body.value.I, s)
  t.value = 0
  flips.value = 0
  lastSign = Math.sign(s.w[k.value]) || 1
  firstFlip = NaN
  lastFlip = NaN
  drift.value = { e: 0, dir: 0 }
  trail.length = 0
  w1.clear()
  w2.clear()
  w3.clear()
  plotVersion.value++
  invalidate()
}
watch(() => [p.shape, p.axis, p.spin, p.tilt], restart)

let sampleClock = 0
function step(dt: number) {
  const I = body.value.I
  const target = dt * p.speed
  const n = Math.max(1, Math.ceil(target / DT))
  const h = target / n
  for (let i = 0; i < n; i++) {
    s = rk4(I, s, h)
    t.value += h
    const sign = Math.sign(s.w[k.value])
    if (sign !== 0 && sign !== lastSign) {
      lastSign = sign
      flips.value++
      if (Number.isNaN(firstFlip)) firstFlip = t.value
      lastFlip = t.value
    }
  }
  const L = bodyL(I, s.w)
  const ln = Math.hypot(...L)
  trail.push([L[0] / ln, L[1] / ln, L[2] / ln])
  if (trail.length > TRAIL) trail.shift()
  sampleClock += target
  if (sampleClock > 0.03) {
    sampleClock = 0
    w1.push(s.w[0])
    w2.push(s.w[1])
    w3.push(s.w[2])
    plotVersion.value++
    const Ll = labL(I, s)
    const cos = (Ll[0] * L0[0] + Ll[1] * L0[1] + Ll[2] * L0[2]) / (Math.hypot(...Ll) * Math.hypot(...L0))
    drift.value = { e: Math.abs(energy(I, s.w) - E0) / E0, dir: (Math.acos(Math.min(1, cos)) * 180) / Math.PI }
  }
}

function layout() {
  const { width: w, height: h } = size
  if (w < 560) return { obj: { x: 0, y: 0, w, h: h * 0.62 }, sph: { x: 0, y: h * 0.62, w, h: h * 0.38 } }
  return { obj: { x: 0, y: 0, w: w * 0.62, h }, sph: { x: w * 0.62, y: 0, w: w * 0.38, h } }
}

const VIEW: View = { az: 0.55, el: 0.32 }
/** Fixed view of the body frame for the angular-momentum sphere. */
const SPHERE_VIEW: View = { az: 0.7, el: 0.45 }

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  const L = layout()
  const b = body.value

  // ---- The object, seen in the lab, with L fixed and ω moving.
  const O = L.obj
  const scale = Math.min(O.w, O.h) * 0.2
  const cx = O.x + O.w / 2
  const cy = O.y + O.h / 2 + O.h * 0.04
  const arrow = (v: Vec3, len: number, color: string, label: string) => {
    const cvec = toCamera(v, VIEW)
    const n = Math.hypot(...v) || 1
    const ex = cx + (cvec[0] / n) * len
    const ey = cy - (cvec[1] / n) * len
    c.strokeStyle = color
    c.fillStyle = color
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(cx, cy)
    c.lineTo(ex, ey)
    c.stroke()
    const a = Math.atan2(ey - cy, ex - cx)
    c.beginPath()
    c.moveTo(ex, ey)
    c.lineTo(ex - 10 * Math.cos(a - 0.4), ey - 10 * Math.sin(a - 0.4))
    c.lineTo(ex - 10 * Math.cos(a + 0.4), ey - 10 * Math.sin(a + 0.4))
    c.closePath()
    c.fill()
    c.font = '12px system-ui, sans-serif'
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillText(label, ex + 6, ey)
  }
  const wl = rotate(s.q, s.w)
  drawBody(c, b, s.q, VIEW, scale, cx, cy, k.value, {
    plus: col.accent,
    minus: col.series[1],
    side: col.dark ? '#8a93a6' : '#b8c0cc',
    edge: col.bg,
  })
  arrow([0, 0, 1], Math.min(O.w, O.h) * 0.44, col.fg, 'L (fixed)')
  arrow(wl, Math.min(O.w, O.h) * 0.36, col.series[2], 'ω')
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.textBaseline = 'top'
  c.fillText(`coloured faces: the two ends of axis ${AXIS_NAMES[k.value]}`, O.x + 10, O.y + 10)

  // ---- The angular momentum seen from the body: it moves on a sphere (|L| fixed) along the
  // energy ellipsoid. These paths are polhodes.
  const S = L.sph
  // Below the title, with room for the axis numbers.
  const R = Math.min(S.w, S.h - 28) * 0.36
  const sx = S.x + S.w / 2
  const sy = S.y + S.h / 2 + 10
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.arc(sx, sy, R, 0, 2 * Math.PI)
  c.stroke()
  const P = (v: Vec3) => {
    const q = toCamera(v, SPHERE_VIEW)
    return [sx + q[0] * R, sy - q[1] * R, q[2]] as const
  }
  // Principal axes.
  c.font = '11px system-ui, sans-serif'
  c.textBaseline = 'middle'
  for (let a = 0; a < 3; a++) {
    const e: Vec3 = [0, 0, 0]
    e[a] = 1.18
    const [x1, y1] = P(e)
    e[a] = -1.18
    const [x0, y0] = P(e)
    c.strokeStyle = a === k.value ? col.accent : col.grid
    c.setLineDash([3, 4])
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
    c.setLineDash([])
    c.fillStyle = col.muted
    c.textAlign = 'center'
    c.fillText(String(a + 1), x1 + (x1 - sx) * 0.08, y1 + (y1 - sy) * 0.08)
  }
  // The trail: solid on the near side of the sphere, faint behind it.
  c.lineWidth = 2
  for (let i = 1; i < trail.length; i++) {
    const [x0, y0] = P(trail[i - 1]!)
    const [x1, y1, z] = P(trail[i]!)
    c.strokeStyle = col.series[0]
    c.globalAlpha = (z >= 0 ? 0.9 : 0.25) * (0.25 + (0.75 * i) / trail.length)
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
  }
  c.globalAlpha = 1
  if (trail.length) {
    const [x, y] = P(trail[trail.length - 1]!)
    c.fillStyle = col.fg
    c.beginPath()
    c.arc(x, y, 4, 0, 2 * Math.PI)
    c.fill()
  }
  c.fillStyle = col.muted
  c.textAlign = 'center'
  c.textBaseline = 'top'
  c.fillText('L seen from the body', sx, S.y + 8)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
restart()

function reset() {
  resetParams()
  restart()
}

const ratios = computed(() => {
  const I = body.value.I
  return I.map((x) => (x / I[0]).toFixed(2)).join(' : ')
})
const stability = computed(() => axisStability(body.value.I, k.value, p.spin))
const flipInterval = computed(() => (flips.value >= 2 ? (lastFlip - firstFlip) / (flips.value - 1) : NaN))

const series = computed<PlotSeries[]>(() => [
  { label: 'ω₁', color: 0, get length() { return w1.length }, at: (i) => w1.at(i) },
  { label: 'ω₂', color: 1, get length() { return w2.length }, at: (i) => w2.at(i) },
  { label: 'ω₃', color: 2, get length() { return w3.length }, at: (i) => w3.at(i) },
])
const yLim = computed(() => p.spin * 1.15 * Math.max(1, body.value.I[2] / body.value.I[0]) ** 0.5)
const shapeLabels = { tbar: 'T-handle (wing nut)', book: 'Book', racket: 'Tennis racket' }
const axisLabels = { intermediate: 'Intermediate axis (unstable)', smallest: 'Smallest moment', largest: 'Largest moment' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Spinning objects: the tennis racket theorem"
    lede="Spin a T-handle, a book or a racket in empty space. About two of its axes it spins steadily; about the third it keeps turning itself over, with no torque at all. Euler's equations, integrated exactly enough that energy and angular momentum stay fixed."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main spinning"
      role="img"
      :aria-label="`${shapeLabels[p.shape]} spinning about its ${axisLabels[p.axis].toLowerCase()} at ${p.spin} rad/s; ${flips} flips so far.`"
    />
    <LinePlot :series="series" :version="plotVersion" title="Angular velocity in the body frame (rad/s)" :y-min="-yLim" :y-max="yLim" :height="110" />

    <template #readouts>
      <span>I₁ : I₂ : I₃ = <b>{{ ratios }}</b></span>
      <span v-if="stability.growth > 0">unstable: wobbles grow as e<sup>λt</sup>, λ = <b>{{ stability.growth.toFixed(2) }}/s</b></span>
      <span v-else>stable: wobble period 2π/Ω = <b>{{ (2 * Math.PI / stability.freq).toFixed(2) }} s</b></span>
      <span>flips: <b>{{ flips }}</b><template v-if="Number.isFinite(flipInterval)">, every <b>{{ flipInterval.toFixed(2) }} s</b></template></span>
      <span>energy drift {{ drift.e.toExponential(1) }}, L direction drift {{ drift.dir.toFixed(4) }}°</span>
      <span>t = {{ t.toFixed(1) }} s</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.shape" label="Object" :options="spinningSpecs.shape.options" :labels="shapeLabels" />
      <ChoiceControl v-model="p.axis" label="Spin about" :options="spinningSpecs.axis.options" :labels="axisLabels" />
      <RangeControl v-model="p.spin" label="Spin rate ω" unit="rad/s" :spec="spinningSpecs.spin" />
      <RangeControl v-model="p.tilt" label="Initial tilt off the axis" unit="°" :spec="spinningSpecs.tilt" />
      <RangeControl v-model="p.speed" label="Playback speed" :spec="spinningSpecs.speed" />
      <button class="btn" type="button" @click="restart">Throw again</button>
    </template>

    <template #explainer>
      <p>
        With no torque, a body's angular momentum <TexMath expr="\mathbf L" /> is fixed in space and its
        kinetic energy is fixed too. In the frame of the body, along its principal axes with moments
        <TexMath expr="I_1 < I_2 < I_3" />, the angular velocity obeys Euler's equations
      </p>
      <TexMath display expr="I_1\dot\omega_1 = (I_2 - I_3)\,\omega_2\omega_3,\quad I_2\dot\omega_2 = (I_3 - I_1)\,\omega_3\omega_1,\quad I_3\dot\omega_3 = (I_1 - I_2)\,\omega_1\omega_2." />
      <p>
        Linearise about a steady spin <TexMath expr="\omega" /> around axis 2 and the small components grow
        as <TexMath expr="e^{\lambda t}" /> with
        <TexMath expr="\lambda = \omega\sqrt{(I_2 - I_1)(I_3 - I_2)/(I_1 I_3)}" />. About axes 1 and 3 the
        same calculation gives a real frequency instead, so they only wobble. That is the tennis racket (or
        Dzhanibekov) theorem.
      </p>
      <p>
        Seen from the body, <TexMath expr="\mathbf L" /> must stay on the sphere
        <TexMath expr="|\mathbf L| = \text{const}" /> and on the energy ellipsoid
        <TexMath expr="\sum L_i^2 / 2I_i = E" />. Their intersections are closed loops round axes 1 and 3; the
        loop through axis 2 is a separatrix, and a body started near it runs along it to the far side: the
        flip.
      </p>
      <h3>How it is computed</h3>
      <p>
        The angular velocity and a unit quaternion for the orientation are advanced together with fourth-order
        Runge–Kutta, in steps of 2 ms. The readouts show how well energy and the direction of
        <TexMath expr="\mathbf L" /> are kept. The tests check the moments of inertia of the shapes, the
        conservation laws to 1e-8 over 100 s, the predicted growth rate and the full flip about axis 2, and the
        wobble frequency about axes 1 and 3.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.spinning {
  aspect-ratio: 16 / 9;
  max-height: 560px;
}
@media (max-width: 600px) {
  .spinning {
    aspect-ratio: 4 / 5;
  }
}
</style>
