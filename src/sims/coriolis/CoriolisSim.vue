<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import {
  EARTH_OMEGA,
  aimToHit,
  carouselThrow,
  exitTime,
  foucaultPeriodHours,
  landingAngle,
  rotate,
  straightInRotatingFrame,
} from '@/physics/rotating'
import { coriolisSpecs } from './params'
import { experiments } from './experiments'

const R = 2
const DEG = Math.PI / 180

const { values: p, resetParams } = useUrlParams(coriolisSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const omega = computed(() => (p.rpm * 2 * Math.PI) / 60)
const start = computed(() => carouselThrow(R, omega.value, p.speed, p.aim * DEG, p.from))
const flight = computed(() => exitTime(start.value, R))
const landing = computed(() => landingAngle(R, omega.value, p.speed, p.aim * DEG, p.from))
const needed = computed(() => aimToHit(R, omega.value, p.speed, p.from))

/** Seconds on screen since the throw (carousel) or since release (Foucault). */
let t = 0
let hold = 0
/** The carousel's angle: it keeps turning between throws. */
let spin = 0
let spinAtThrow = 0

function restart() {
  t = 0
  hold = 0
  spinAtThrow = spin
  trail = []
  invalidate()
}

// ---- Foucault ----
/** Swing period on screen, seconds, and the bob's trail as (x, y) in floor coordinates. */
const SWING = 2.4
let trail: [number, number][] = []
const precessRate = computed(() => -EARTH_OMEGA * Math.sin(p.lat * DEG))
const degPerHour = computed(() => (precessRate.value * 3600) / DEG)

function step(dt: number) {
  if (p.mode === 'carousel') {
    spin += omega.value * dt
    const T = Math.min(flight.value, 6)
    if (t >= T) {
      hold += dt
      if (hold > 1.2) restart()
      return
    }
    t = Math.min(T, t + dt)
  } else {
    t += dt
    // The plane's angle after t·hours of Earth time; the bob swings at its own pace on screen.
    const plane = precessRate.value * t * p.hours * 3600
    const amp = Math.cos((2 * Math.PI * t) / SWING)
    trail.push(rotate(amp, 0, plane))
    if (trail.length > 900) trail.shift()
  }
}

function drawDisc(c: CanvasRenderingContext2D, cx: number, cy: number, s: number, angle: number, label: string) {
  const col = colors.value
  c.fillStyle = col.dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'
  c.strokeStyle = col.muted
  c.lineWidth = 1.5
  c.beginPath()
  c.arc(cx, cy, R * s, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  // Spokes so the turning shows.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  for (let k = 0; k < 8; k++) {
    const [x, y] = rotate(R, 0, angle + (k * Math.PI) / 4)
    c.beginPath()
    c.moveTo(cx, cy)
    c.lineTo(cx + x * s, cy - y * s)
    c.stroke()
  }
  c.fillStyle = col.fg
  c.font = '600 13px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText(label, cx, cy - R * s - 12)
}

function person(c: CanvasRenderingContext2D, x: number, y: number, colour: string) {
  c.fillStyle = colour
  c.strokeStyle = colors.value.bg
  c.lineWidth = 2
  c.beginPath()
  c.arc(x, y, 7, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
}

function drawCarousel(c: CanvasRenderingContext2D, w: number, h: number) {
  const col = colors.value
  const wide = w > 560
  const s = wide ? Math.min(w / 4.9, h / 2.8) / R : Math.min(w / 2.3, h / 5.4) / R
  const centres = wide
    ? [
        [w * 0.26, h * 0.54],
        [w * 0.74, h * 0.54],
      ]
    : [
        [w * 0.5, h * 0.27],
        [w * 0.5, h * 0.75],
      ]
  const s0 = start.value
  const T = Math.min(t, flight.value)
  const samples = Math.max(2, Math.ceil(T * 60))
  // Ground view: the disc turns; the ball's path is straight.
  {
    const [cx, cy] = centres[0]!
    const turn = spinAtThrow + omega.value * T
    drawDisc(c, cx, cy, s, turn, 'seen from the ground')
    c.strokeStyle = col.accent
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(cx + s0.x * s, cy - s0.y * s)
    c.lineTo(cx + (s0.x + s0.vx * T) * s, cy - (s0.y + s0.vy * T) * s)
    c.stroke()
    const [tx, ty] = rotate(p.from === 'edge' ? -R : 0, 0, omega.value * T)
    const [fx, fy] = rotate(R, 0, omega.value * T)
    person(c, cx + tx * s, cy - ty * s, col.series[2])
    person(c, cx + fx * s, cy - fy * s, col.series[3])
    person(c, cx + (s0.x + s0.vx * T) * s, cy - (s0.y + s0.vy * T) * s, col.series[1])
  }
  // Carousel view: fixed disc; the ball's path curves.
  {
    const [cx, cy] = centres[1]!
    drawDisc(c, cx, cy, s, 0, 'seen from the carousel')
    c.strokeStyle = col.accent
    c.lineWidth = 2.5
    c.beginPath()
    for (let k = 0; k <= samples; k++) {
      const tt = (T * k) / samples
      const [x, y] = straightInRotatingFrame(s0.x, s0.y, s0.vx, s0.vy, omega.value, tt)
      if (k) c.lineTo(cx + x * s, cy - y * s)
      else c.moveTo(cx + x * s, cy - y * s)
    }
    c.stroke()
    // Where the ball was aimed.
    const a = p.aim * DEG
    const x0 = p.from === 'edge' ? -R : 0
    c.strokeStyle = col.muted
    c.setLineDash([5, 5])
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(cx + x0 * s, cy)
    c.lineTo(cx + (x0 + Math.cos(a) * 4 * R) * s, cy - Math.sin(a) * 4 * R * s)
    c.stroke()
    c.setLineDash([])
    person(c, cx + x0 * s, cy, col.series[2])
    person(c, cx + R * s, cy, col.series[3])
    const [bx, by] = straightInRotatingFrame(s0.x, s0.y, s0.vx, s0.vy, omega.value, T)
    person(c, cx + bx * s, cy - by * s, col.series[1])
  }
}

function drawFoucault(c: CanvasRenderingContext2D, w: number, h: number) {
  const col = colors.value
  const cx = w / 2
  const cy = h / 2 + 6
  // Narrow enough on a phone for the hour labels and the E outside the circle.
  const s = Math.min(w * 0.34, h * 0.37)
  c.fillStyle = col.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.035)'
  c.strokeStyle = col.muted
  c.lineWidth = 1.5
  c.beginPath()
  c.arc(cx, cy, s * 1.08, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  // Hour marks: where the plane points after each hour.
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillStyle = col.muted
  const rate = precessRate.value * 3600
  if (Math.abs(rate) > 1e-9) {
    const marks = Math.min(48, Math.ceil(Math.PI / Math.abs(rate)))
    for (let hr = 0; hr <= marks; hr += marks > 24 ? 2 : 1) {
      const [x, y] = rotate(1.08, 0, rate * hr)
      c.beginPath()
      c.arc(cx + x * s, cy - y * s, 1.8, 0, 2 * Math.PI)
      c.fill()
      if (hr % (marks > 24 ? 4 : 2) === 0) {
        const [lx, ly] = rotate(1.2, 0, rate * hr)
        c.fillText(`${hr} h`, cx + lx * s, cy - ly * s + 4)
      }
    }
  }
  c.fillText('N', cx, cy - s * 1.2)
  c.fillText('E', cx + s * 1.36, cy + 4)
  // The bob's trail and the current swing plane.
  c.strokeStyle = col.accent
  c.lineWidth = 1.4
  for (let k = 1; k < trail.length; k++) {
    c.globalAlpha = (k / trail.length) ** 2
    c.beginPath()
    c.moveTo(cx + trail[k - 1]![0] * s, cy - trail[k - 1]![1] * s)
    c.lineTo(cx + trail[k]![0] * s, cy - trail[k]![1] * s)
    c.stroke()
  }
  c.globalAlpha = 1
  const bob = trail.at(-1)
  if (bob) {
    c.strokeStyle = col.muted
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(cx, cy)
    c.lineTo(cx + bob[0] * s, cy - bob[1] * s)
    c.stroke()
    person(c, cx + bob[0] * s, cy - bob[1] * s, col.series[1])
  }
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(cx, cy, 3, 0, 2 * Math.PI)
  c.fill()
  c.textAlign = 'left'
  c.font = '12px system-ui, sans-serif'
  c.fillText(`${(t * p.hours).toFixed(1)} h of Earth time`, 10, 18)
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  c.fillStyle = colors.value.bg
  c.fillRect(0, 0, size.width, size.height)
  if (p.mode === 'carousel') drawCarousel(c, size.width, size.height)
  else drawFoucault(c, size.width, size.height)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.mode, p.rpm, p.speed, p.aim, p.from, p.lat, p.hours], restart)

function reset() {
  resetParams()
  restart()
}

const modeLabels = { carousel: 'Throwing on a carousel', foucault: "Foucault's pendulum" }
const missBy = computed(() => {
  const L = landing.value
  return Number.isFinite(L) ? Math.abs(L) * R : NaN
})
const period = computed(() => foucaultPeriodHours(p.lat))
const fmtHours = (h: number) => (Number.isFinite(h) ? `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min` : 'never')
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Rotating frames: Coriolis and Foucault"
    lede="Throw a ball across a turning carousel and it curves, though nothing pushes it. Watch the same throw from the ground and from the carousel, then see the same effect turn Foucault's pendulum with the Earth."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="
        p.mode === 'carousel'
          ? `A ball thrown at ${p.speed} m/s across a carousel turning at ${p.rpm} rpm, from the ground and from the carousel.`
          : `Foucault's pendulum at latitude ${p.lat}°, its swing turning ${Math.abs(degPerHour).toFixed(1)}° an hour.`
      "
    />

    <template #readouts>
      <template v-if="p.mode === 'carousel'">
        <span>carousel turns <b>{{ p.rpm }} rpm</b> ({{ (omega * R).toFixed(2) }} m/s at the edge)</span>
        <span>flight <b>{{ Number.isFinite(flight) ? flight.toFixed(2) : '–' }} s</b></span>
        <span v-if="p.from === 'edge' && !Number.isFinite(flight)">thrown along the rim, the ball leaves the carousel at once</span>
        <span v-else-if="p.from === 'edge'">lands <b>{{ Math.abs(landing / DEG).toFixed(0) }}°</b> round the rim from the catcher ({{ missBy.toFixed(2) }} m along the rim) {{ landing < -1e-6 ? 'to their right' : landing > 1e-6 ? 'to their left' : '' }}</span>
        <span v-if="p.from === 'edge'">aim <b>{{ Number.isFinite(needed) ? (needed / DEG).toFixed(1) : '–' }}°</b> to hit them</span>
      </template>
      <template v-else>
        <span>latitude <b>{{ Math.abs(p.lat).toFixed(2) }}° {{ p.lat >= 0 ? 'N' : 'S' }}</b></span>
        <span>the swing turns <b>{{ Math.abs(degPerHour).toFixed(2) }}° an hour</b>, {{ p.lat > 0 ? 'clockwise' : p.lat < 0 ? 'anticlockwise' : 'not at all' }} seen from above</span>
        <span>full turn in <b>{{ fmtHours(period) }}</b></span>
      </template>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.mode" label="Experiment" :options="coriolisSpecs.mode.options" :labels="modeLabels" />
      <template v-if="p.mode === 'carousel'">
        <RangeControl v-model="p.rpm" label="Carousel speed" unit="rpm" :spec="coriolisSpecs.rpm" hint="positive turns anticlockwise seen from above" />
        <RangeControl v-model="p.speed" label="Throw speed" unit="m/s" :spec="coriolisSpecs.speed" />
        <RangeControl v-model="p.aim" label="Aim" unit="°" :spec="coriolisSpecs.aim" hint="0 is straight across at the catcher; positive is to their left" />
        <ChoiceControl v-model="p.from" label="Throw from" :options="coriolisSpecs.from.options" :labels="{ edge: 'The edge', centre: 'The centre' }" />
      </template>
      <template v-else>
        <RangeControl v-model="p.lat" label="Latitude" unit="°" :spec="coriolisSpecs.lat" hint="Paris 48.85, London 51.5, Tehran 35.7, the pole 90" />
        <RangeControl v-model="p.hours" label="Earth hours per second" unit="h/s" :spec="coriolisSpecs.hours" />
      </template>
    </template>

    <template #explainer>
      <p>
        Newton's laws hold in a frame that isn't accelerating or turning. On a carousel turning at <TexMath expr="\Omega" />, a ball
        that moves in a straight line for someone on the ground traces a curve for the people riding. Writing Newton's law in
        their coordinates adds two forces that nobody exerts, per unit mass:
      </p>
      <TexMath display expr="\mathbf a' = -2\,\boldsymbol\Omega \times \mathbf v' + \Omega^2 \mathbf r' ." />
      <p>
        The first is the <b>Coriolis force</b>: sideways to the motion, to the right when the frame turns anticlockwise, and
        doing no work. The second is the centrifugal force, outwards. The left picture is the ground's view; the right is the
        same throw drawn in carousel coordinates, simply the straight path rotated back by <TexMath expr="\Omega t" />.
      </p>
      <h3>Foucault's pendulum</h3>
      <p>
        The Earth is a carousel too. A pendulum swinging freely keeps its plane fixed in space while the floor turns beneath it;
        at latitude <TexMath expr="\varphi" /> only the vertical part of the Earth's spin, <TexMath expr="\Omega \sin\varphi" />,
        turns the floor, so the swing appears to turn at
      </p>
      <TexMath display expr="\omega_{\text{plane}} = -\Omega_\oplus \sin\varphi, \qquad T = \frac{23\text{ h }56\text{ min}}{\sin\varphi}." />
      <p>
        Clockwise in the north, anticlockwise in the south, not at all at the equator. Foucault showed this in Paris in 1851, the
        first demonstration of the Earth's rotation that needs no look at the sky. The same Coriolis force sets cyclones spinning
        and bends trade winds and ocean currents.
      </p>
      <p>
        The tests integrate the rotating-frame equations and check they reproduce the rotated straight line, that the deflection
        is to the right and the Jacobi energy is conserved, that a numerical Foucault pendulum matches the exact solution, that the
        plane turns at <TexMath expr="\Omega\sin\varphi" /> with a 23.93 h period at the pole and 31.8 h in Paris, and that you must
        aim ahead of a friend on a turning carousel, by equal and opposite angles for the two directions of spin.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(340px, 42vw, 480px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 560px) {
  .stage {
    height: 620px;
  }
}
</style>
