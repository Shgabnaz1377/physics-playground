<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { averageFlow, createRoad, deterministicFlow, measure, occupancy, stepRoad, type Road } from '@/physics/traffic'
import { trafficSpecs } from './params'
import { experiments } from './experiments'

const HISTORY = 240
const CURVE = 45

const { values: p, resetParams } = useUrlParams(trafficSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let road: Road = makeRoad()
let occ = new Int8Array(p.length)
/** Space–time picture: one row per step, newest at the top. */
let spaceTime = document.createElement('canvas')
let stCtx = spaceTime.getContext('2d')!
let stRow: ImageData = new ImageData(p.length, 1)
let acc = 0
const stats = ref({ density: 0, meanSpeed: 0, flow: 0, stopped: 0, avgFlow: NaN })
let flowSum = 0
let flowN = 0
const curveP = new Float64Array(CURVE)
const curve0 = new Float64Array(CURVE)
const plotVersion = ref(0)

function makeRoad(): Road {
  const r = createRoad(p.length, Math.round(p.density * p.length), p.vmax, 1)
  if (p.truck && r.cap.length) r.cap[0] = Math.min(2, p.vmax)
  return r
}

function restart() {
  road = makeRoad()
  occ = new Int8Array(p.length)
  spaceTime = document.createElement('canvas')
  spaceTime.width = p.length
  spaceTime.height = HISTORY
  stCtx = spaceTime.getContext('2d')!
  stRow = new ImageData(p.length, 1)
  flowSum = 0
  flowN = 0
  acc = 0
  sync()
  invalidate()
}

/** The flow–density curve: exact for p = 0, simulated for the chosen p. */
let curveTimer: ReturnType<typeof setTimeout> | undefined
// Built in slices of about 12 ms, so it never holds up the page (it took over a second at once on a
// slow phone); the curve fills in from left to right.
function buildCurve() {
  clearTimeout(curveTimer)
  let i = 0
  // Points not yet worked out are left blank rather than showing the previous setting's.
  curveP.fill(NaN)
  const slice = () => {
    const t0 = performance.now()
    for (; i < CURVE && performance.now() - t0 < 12; i++) {
      const rho = (i + 1) / (CURVE + 1)
      curve0[i] = deterministicFlow(rho, p.vmax)
      curveP[i] = averageFlow(300, rho, p.vmax, p.p, 300, 300, 5)
    }
    plotVersion.value++
    if (i < CURVE) curveTimer = setTimeout(slice, 0)
  }
  curveTimer = setTimeout(slice, 120)
}
onBeforeUnmount(() => clearTimeout(curveTimer))

function speedColor(v: number, vmax: number): [number, number, number] {
  // Stopped red, through amber, to fast green.
  const t = vmax > 0 ? v / vmax : 0
  if (t < 0.5) return [220, 50 + 300 * t, 40]
  return [220 - 340 * (t - 0.5), 200, 40 + 80 * (t - 0.5)]
}

function pushRow() {
  occupancy(road, occ)
  const d = stRow.data
  const bg = colors.value.dark ? [18, 21, 28] : [244, 244, 240]
  for (let x = 0; x < occ.length; x++) {
    const v = occ[x]!
    const c = v < 0 ? bg : speedColor(v, p.vmax)
    d[4 * x] = c[0]!
    d[4 * x + 1] = c[1]!
    d[4 * x + 2] = c[2]!
    d[4 * x + 3] = 255
  }
  // Scroll down one row and write the newest at the top.
  stCtx.drawImage(spaceTime, 0, 1)
  stCtx.putImageData(stRow, 0, 0)
}

function sync() {
  const m = measure(road)
  stats.value = { ...m, avgFlow: flowN ? flowSum / flowN : NaN }
}

function step(dt: number) {
  acc += dt * p.speed
  let n = Math.floor(acc)
  acc -= n
  n = Math.min(n, 30)
  for (let k = 0; k < n; k++) {
    stepRoad(road, p.p)
    const m = measure(road)
    flowSum += m.flow
    flowN++
    pushRow()
  }
  if (n) sync()
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const wide = w > h * 1.3
  // Ring road on one side, space–time diagram on the other (or below on narrow screens).
  const ringBox = wide ? Math.min(h, w * 0.45) : Math.min(w, h * 0.5)
  const cx = ringBox / 2
  const cy = ringBox / 2
  const R = ringBox * 0.4
  c.strokeStyle = col.grid
  c.lineWidth = Math.max(10, ringBox * 0.07)
  c.beginPath()
  c.arc(cx, cy, R, 0, 2 * Math.PI)
  c.stroke()
  const L = road.L
  const carLen = Math.max(1.5, ((2 * Math.PI * R) / L) * 0.8)
  for (let i = 0; i < road.x.length; i++) {
    const a = ((road.x[i]! + 0.5) / L) * 2 * Math.PI - Math.PI / 2
    const [r, g, b] = speedColor(road.v[i]!, p.vmax)
    c.fillStyle = road.cap[i]! < p.vmax ? col.fg : `rgb(${r},${g},${b})`
    c.save()
    c.translate(cx + R * Math.cos(a), cy + R * Math.sin(a))
    c.rotate(a + Math.PI / 2)
    c.fillRect(-carLen / 2, -ringBox * 0.025, carLen, ringBox * 0.05)
    c.restore()
  }
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('clockwise', cx, cy - 8)
  c.fillText(`${road.x.length} cars`, cx, cy + 10)

  const sx = wide ? ringBox + 16 : 8
  const sy = wide ? 24 : ringBox + 24
  const sw = wide ? w - sx - 8 : w - 16
  const sh = wide ? h - sy - 8 : h - sy - 8
  if (sw > 40 && sh > 30) {
    c.imageSmoothingEnabled = false
    c.drawImage(spaceTime, sx, sy, sw, sh)
    c.strokeStyle = col.grid
    c.lineWidth = 1
    c.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1)
    c.fillStyle = col.muted
    c.textAlign = 'left'
    c.textBaseline = 'bottom'
    const long = 'position along the road → (time runs down: newest at the top)'
    c.fillText(c.measureText(long).width <= sw ? long : 'road → (newest at the top)', sx, sy - 4)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(() => [p.density, p.length, p.truck, p.vmax], restart)
watch(() => [p.p, p.vmax], buildCurve)
restart()
buildCurve()

function reset() {
  resetParams()
  restart()
  buildCurve()
}

const series = computed<PlotSeries[]>(() => [
  { label: `simulated, p = ${p.p.toFixed(2)}`, color: 0, length: CURVE, at: (i) => curveP[i]! },
  { label: 'no dawdling: min(ρ·vmax, 1 − ρ)', color: 1, length: CURVE, at: (i) => curve0[i]! },
])
const refLines = computed(() => (Number.isFinite(stats.value.avgFlow) ? [{ y: stats.value.avgFlow, label: 'this road now' }] : []))
const maxFlow = computed(() => deterministicFlow(1 / (p.vmax + 1), p.vmax))
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Traffic jams from nowhere"
    lede="Cars on a ring road follow four simple rules: speed up, don't hit the car in front, sometimes dawdle, move. That's enough for jams to appear with no cause at all, and to roll backwards through the traffic."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main traffic"
      role="img"
      :aria-label="`${road.x.length} cars on a ring road; ${(stats.stopped * 100).toFixed(0)} percent stopped.`"
    />
    <LinePlot :series="series" :version="plotVersion" title="Flow J (cars per step past a point) against density ρ, from 0 to 1" :y-min="0" :ref-lines="refLines" :height="120" />

    <template #readouts>
      <span>density ρ = <b>{{ stats.density.toFixed(3) }}</b></span>
      <span>mean speed <b>{{ stats.meanSpeed.toFixed(2) }}</b> of {{ p.vmax }}</span>
      <span>flow <b>{{ Number.isFinite(stats.avgFlow) ? stats.avgFlow.toFixed(3) : '…' }}</b> (best possible {{ maxFlow.toFixed(3) }})</span>
      <span>stopped <b>{{ (stats.stopped * 100).toFixed(0) }}%</b></span>
    </template>

    <template #controls>
      <RangeControl v-model="p.density" label="Density (cars per cell)" :spec="trafficSpecs.density" />
      <RangeControl v-model="p.p" label="Dawdling probability p" :spec="trafficSpecs.p" />
      <RangeControl v-model="p.vmax" label="Speed limit" unit="cells/step" :spec="trafficSpecs.vmax" />
      <RangeControl v-model="p.length" label="Road length" unit="cells" :spec="trafficSpecs.length" />
      <ToggleControl v-model="p.truck" label="One slow truck (top speed 2)" />
      <RangeControl v-model="p.speed" label="Steps per second" :spec="trafficSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        Nagel and Schreckenberg's cellular automaton (1992) cuts the road into cells about 7.5 m long, one car
        at most per cell, and time into steps of about a second. Each step, every driver at once:
      </p>
      <ol>
        <li>speeds up by one, up to the limit <TexMath expr="v_\text{max}" />;</li>
        <li>slows to the number of empty cells ahead, so as not to crash;</li>
        <li>with probability <TexMath expr="p" />, slows by one more for no reason;</li>
        <li>moves forward <TexMath expr="v" /> cells.</li>
      </ol>
      <p>
        With <TexMath expr="p = 0" /> everything is deterministic and settles into the flow
      </p>
      <TexMath display expr="J(\rho) = \min\big(\rho\, v_\text{max},\; 1 - \rho\big)," />
      <p>
        free flow below <TexMath expr="\rho = 1/(v_\text{max}+1)" /> and a solid jam above. Rule 3 is what makes
        it interesting: a random slowdown makes the next driver brake harder, and the next, until somebody
        stops. That jam then moves backwards, because cars leave its front while others join its back: the
        leaning stripes in the space–time picture. The same thing has been filmed on a real test track with
        22 cars on a circle (Sugiyama et al., 2008).
      </p>
      <p>
        Dawdling also lowers the best flow the road can carry and moves the peak to a lower density, as the
        plot shows. The tests check that no car is lost or overlaps, the exact flow at <TexMath expr="p = 0" />, the
        lower flow and earlier peak with dawdling, and that jams move backwards.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.traffic {
  aspect-ratio: 16 / 8;
  max-height: 520px;
}
@media (max-width: 600px) {
  .traffic {
    aspect-ratio: 3 / 4;
  }
}
</style>
