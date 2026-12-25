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
import { useCanvasColors } from '@/composables/useTheme'
import { BALLS, bestAngle, dragK, fly, terminalSpeed, type BallName, type Flight } from '@/physics/projectile'
import { projectileSpecs } from './params'
import { experiments } from './experiments'

/** Angles sampled for the range-against-angle plot: 1°, 3°, … 89°. */
const ANGLES = Array.from({ length: 45 }, (_, i) => 1 + 2 * i)
/** Seconds to pause on the landed ball before throwing again. */
const PAUSE = 1.2
const KEEP = 4

const { values: p, resetParams } = useUrlParams(projectileSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const k = computed(() => dragK(BALLS[p.ball as BallName]))
const drag = computed<Flight>(() => fly(p.v0, p.angle, k.value, { h0: p.h0, dt: 0.004 }))
const vac = computed<Flight>(() => fly(p.v0, p.angle, 0, { h0: p.h0, dt: 0.004 }))
const best = computed(() => bestAngle(p.v0, k.value, p.h0))
/** Earlier throws, faded. */
const history: Float64Array[] = []
let t = 0

watch(drag, (_, old) => {
  if (old) {
    history.push(old.path)
    if (history.length > KEEP) history.shift()
  }
  t = 0
  invalidate()
})
watch(() => p.ball, () => (history.length = 0))

function step(dt: number) {
  const end = Math.max(drag.value.time, p.vacuum ? vac.value.time : 0)
  t += dt * p.slow
  if (t > end + PAUSE * p.slow) t = 0
}

function at(f: Flight, time: number): [number, number, number, number] {
  const n = f.path.length / 2
  const i = Math.min(n - 1, Math.floor(time / f.dt))
  const j = Math.min(n - 1, i + 1)
  const x = f.path[2 * i]!
  const y = f.path[2 * i + 1]!
  const vx = (f.path[2 * j]! - x) / f.dt
  const vy = (f.path[2 * j + 1]! - y) / f.dt
  return [x, y, vx, vy]
}

/** A round tick step: about six ticks over the span, and never closer than `min`. */
function niceStep(span: number, min = 0): number {
  const raw = span / 6
  const mag = 10 ** Math.floor(Math.log10(raw))
  const m = raw / mag
  let step = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * mag
  // Up the 1, 2, 5 ladder until the ticks are far enough apart.
  for (let i = 0; step < min && i < 30; i++) {
    const d = step / 10 ** Math.floor(Math.log10(step) + 1e-9)
    step *= d < 1.5 ? 2 : d < 3.5 ? 2.5 : 2
  }
  return step
}

function drawPath(c: CanvasRenderingContext2D, path: Float64Array, X: (x: number) => number, Y: (y: number) => number) {
  c.beginPath()
  for (let i = 0; i < path.length; i += 2) {
    if (i === 0) c.moveTo(X(path[0]!), Y(path[1]!))
    else c.lineTo(X(path[i]!), Y(path[i + 1]!))
  }
  c.stroke()
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const d = drag.value
  const v = vac.value
  const showVac = p.vacuum
  const xMax = Math.max(d.range, showVac ? v.range : 0, 1) * 1.06
  const yMax = Math.max(d.maxHeight, showVac ? v.maxHeight : 0, 1) * 1.12
  const left = 44
  const bottom = 26
  const s = Math.min((w - left - 12) / xMax, (h - bottom - 14) / yMax)
  const X = (x: number) => left + x * s
  const Y = (y: number) => h - bottom - y * s
  // Ground and distance ticks.
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(left, Y(0))
  c.lineTo(w - 6, Y(0))
  c.stroke()
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'top'
  // Ticks far enough apart for their labels, which matters on a phone.
  const step = niceStep(xMax, (c.measureText(`${Math.round(xMax)} m`).width + 12) / s)
  for (let i = 0, x = 0; X(x) < w - 10; x = ++i * step) {
    c.fillRect(X(x), Y(0), 1, 4)
    c.fillText(`${+x.toFixed(2)} m`, X(x), Y(0) + 6)
  }
  c.textAlign = 'right'
  c.textBaseline = 'middle'
  const ystep = niceStep(yMax, 18 / s)
  for (let i = 1, y = ystep; y <= yMax && Y(y) > 10; y = ++i * ystep) {
    c.fillText(`${+y.toFixed(2)} m`, left - 6, Y(y))
    c.fillRect(left - 3, Y(y), 3, 1)
  }
  if (p.h0 > 0) {
    c.fillStyle = col.grid
    c.fillRect(X(0) - 6, Y(p.h0), 6, Y(0) - Y(p.h0))
  }
  // Earlier throws.
  c.lineWidth = 1.2
  history.forEach((path, i) => {
    c.strokeStyle = col.muted
    c.globalAlpha = 0.2 + (0.35 * (i + 1)) / KEEP
    drawPath(c, path, X, Y)
  })
  c.globalAlpha = 1
  if (showVac) {
    c.strokeStyle = col.muted
    c.lineWidth = 1.5
    c.setLineDash([6, 5])
    drawPath(c, v.path, X, Y)
    c.setLineDash([])
  }
  c.strokeStyle = col.accent
  c.lineWidth = 2.5
  drawPath(c, d.path, X, Y)
  // The balls in flight, with the drag one's velocity arrow.
  const balls: [Flight, string][] = showVac ? [[v, col.muted], [d, col.accent]] : [[d, col.accent]]
  for (const [f, colr] of balls) {
    const [x, y, vx, vy] = at(f, t)
    c.fillStyle = colr
    c.beginPath()
    c.arc(X(x), Y(y), 6, 0, 2 * Math.PI)
    c.fill()
    if (f === d && t < f.time) {
      const sp = Math.hypot(vx, vy)
      const L = Math.min(70, 8 + sp)
      const ux = vx / (sp || 1)
      const uy = -vy / (sp || 1)
      const x1 = X(x) + ux * L
      const y1 = Y(y) + uy * L
      c.strokeStyle = col.fg
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(X(x), Y(y))
      c.lineTo(x1, y1)
      c.stroke()
      c.fillStyle = col.fg
      c.beginPath()
      c.moveTo(x1, y1)
      c.lineTo(x1 - 8 * ux + 4 * uy, y1 - 8 * uy - 4 * ux)
      c.lineTo(x1 - 8 * ux - 4 * uy, y1 - 8 * uy + 4 * ux)
      c.fill()
      c.textAlign = 'left'
      c.textBaseline = 'bottom'
      c.font = '12px system-ui, sans-serif'
      c.fillText(`${sp.toFixed(1)} m/s`, X(x) + 10, Y(y) - 8)
    }
  }
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.textBaseline = 'top'
  c.font = '12px system-ui, sans-serif'
  c.fillText(showVac ? `${BALLS[p.ball as BallName].name} in air (solid) and in a vacuum (dashed)` : `${BALLS[p.ball as BallName].name} in air`, left + 6, 6)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function reset() {
  resetParams()
  history.length = 0
  t = 0
}

// --- Range against launch angle.
const rangeCurve = computed(() => {
  const kk = k.value
  return {
    air: Float64Array.from(ANGLES, (a) => fly(p.v0, a, kk, { h0: p.h0, dt: 0.01 }).range),
    vac: Float64Array.from(ANGLES, (a) => fly(p.v0, a, 0, { h0: p.h0, dt: 0.01 }).range),
  }
})
const plotVersion = ref(0)
watch(rangeCurve, () => plotVersion.value++)
const plotSeries = computed<PlotSeries[]>(() => [
  { label: 'in air', color: 0, length: ANGLES.length, at: (i) => rangeCurve.value.air[i]! },
  ...(p.vacuum ? [{ label: 'in a vacuum', color: 1, length: ANGLES.length, at: (i: number) => rangeCurve.value.vac[i]! }] : []),
])
const plotRefs = computed(() => [{ y: best.value.range, label: `best in air: ${best.value.angle.toFixed(1)}°` }])

const ball = computed(() => BALLS[p.ball as BallName])
const ballLabels = Object.fromEntries(Object.entries(BALLS).map(([key, b]) => [key, b.name[0]!.toUpperCase() + b.name.slice(1)])) as Record<BallName, string>
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : '–')
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Projectiles and air drag"
    lede="In a vacuum every throw is a parabola and 45° goes furthest. In air, drag grows with the square of speed: a baseball loses a third of its range, comes down steeply, and goes furthest at a lower angle."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main projectile"
      role="img"
      :aria-label="`A ${ball.name} launched at ${p.v0} m/s and ${p.angle} degrees travels ${f1(drag.range)} m in air.`"
    />
    <LinePlot :series="plotSeries" :version="plotVersion" title="Range (m) against launch angle, from 1° to 89°" :y-min="0" :ref-lines="plotRefs" :height="120" />

    <template #readouts>
      <span>range <b>{{ f1(drag.range) }} m</b><template v-if="p.vacuum"> (vacuum {{ f1(vac.range) }} m)</template></span>
      <span>height <b>{{ f1(drag.maxHeight) }} m</b>, flight <b>{{ f1(drag.time) }} s</b></span>
      <span>lands at <b>{{ f1(drag.landingSpeed) }} m/s</b>, {{ f1(drag.landingAngle) }}° below horizontal</span>
      <span>terminal speed √(g/k) = <b>{{ f1(terminalSpeed(k)) }} m/s</b></span>
      <span>best angle in air <b>{{ f1(best.angle) }}°</b> ({{ f1(best.range) }} m)</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.ball" label="Ball" :options="projectileSpecs.ball.options" :labels="ballLabels" />
      <RangeControl v-model="p.v0" label="Launch speed" unit="m/s" :spec="projectileSpecs.v0" />
      <RangeControl v-model="p.angle" label="Launch angle" unit="°" :spec="projectileSpecs.angle" />
      <RangeControl v-model="p.h0" label="Launch height" unit="m" :spec="projectileSpecs.h0" />
      <ToggleControl v-model="p.vacuum" label="Same throw in a vacuum" />
      <RangeControl v-model="p.slow" label="Playback speed (1 = real time)" :spec="projectileSpecs.slow" />
    </template>

    <template #explainer>
      <p>
        A ball moving through air at speed <TexMath expr="v" /> pushes air out of its way, and feels a drag force
        <TexMath expr="F = \tfrac12 \rho C_d A v^2" /> against its motion (air density <TexMath expr="\rho" />, cross-section
        <TexMath expr="A" />, drag coefficient <TexMath expr="C_d" />). Its motion is
      </p>
      <TexMath display expr="\dot{\mathbf v} = -g\,\hat{\mathbf y} - k\,|\mathbf v|\,\mathbf v, \qquad k = \frac{\rho C_d A}{2m}," />
      <p>
        which has no closed-form solution; it is integrated here with fourth-order Runge–Kutta. Dropped from high enough,
        a ball stops speeding up at the terminal speed <TexMath expr="v_t = \sqrt{g/k}" />, where drag balances weight:
        about 40 m/s for a baseball, 8 m/s for a ping-pong ball and 6 m/s for a shuttlecock.
      </p>
      <p>
        Without drag the range on level ground is <TexMath expr="v^2 \sin 2\theta / g" />, longest at 45°. With drag the
        climb is fast and shallow, the descent slow and steep, and the best angle drops: about 40° for a well-hit baseball,
        lower still for light balls. (Real baseballs and golf balls also spin, and the Magnus lift from backspin, not
        modelled here, carries them further.) Drag coefficients are typical values for each ball at playing speeds.
      </p>
      <p>
        The tests check the vacuum range, flight time, height and landing speed, the approach to terminal speed,
        the shorter range and lower best angle with drag, fourth-order convergence of the integrator, and that the
        kinetic energy lost equals the work done by drag.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.projectile {
  aspect-ratio: 16 / 8;
  max-height: 520px;
}
@media (max-width: 600px) {
  .projectile {
    aspect-ratio: 4 / 3;
  }
}
</style>
