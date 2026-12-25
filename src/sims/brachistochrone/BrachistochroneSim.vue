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
  arcPoints,
  bezierPoints,
  cycloidPoints,
  cycloidThrough,
  cycloidTime,
  dropPoints,
  makeTrack,
  pendulumQuarter,
  pendulumStep,
  positionAt,
  straightPoints,
  tautochroneAt,
  travelTime,
  type Pt,
  type Track,
} from '@/physics/brachistochrone'
import { brachSpecs } from './params'
import { experiments } from './experiments'

const G = 9.81
/** Tautochrone bowl: rolling radius r, and the round bowl with the same small-swing period. */
const R_CYC = 0.5
const R_CIRCLE = 4 * R_CYC
const RELEASE = [0.35, 1.1, 1.9, 2.7]

const { values: p, resetParams } = useUrlParams(brachSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

interface Racer {
  key: string
  label: string
  track: Track
  time: number
  color: () => string
  width: number
}

const B = computed<Pt>(() => ({ x: p.bx, y: 1 }))
const racers = computed<Racer[]>(() => {
  const b = B.value
  const c = colors.value
  const make = (key: string, label: string, pts: Pt[], color: () => string, width = 2): Racer => {
    const track = makeTrack(pts, G)
    return { key, label, track, time: travelTime(track), color, width }
  }
  return [
    make('straight', 'straight ramp', straightPoints(b), () => c.series[1]),
    make('arc', 'circular arc', arcPoints(b, 600), () => c.series[2]),
    make('drop', 'drop then run', dropPoints(b), () => c.series[3]),
    make('custom', 'your curve', bezierPoints(b, { x: p.h1x, y: p.h1y }, { x: p.h2x, y: p.h2y }, 600), () => c.fg),
    make('cycloid', 'cycloid', cycloidPoints(b, 600), () => c.accent, 3.5),
  ]
})
const best = computed(() => cycloidTime(B.value, G))
const standings = computed(() => [...racers.value].sort((a, b) => a.time - b.time))

/** Seconds since the start of this race (or swing). */
let t = 0
let hold = 0
const clock = ref(0)
/** Round-bowl beads: angle from the bottom and angular speed. */
let circle: [number, number][] = []
const circleArrive = RELEASE.map((th) => pendulumQuarter(R_CIRCLE, circleAngle(th), G))
const cycloidArrive = Math.PI * Math.sqrt(R_CYC / G)
const arrivedCircle = ref<boolean[]>([])

/** The round bowl's bead starts at the same height above the bottom as the cycloid's: 2r − r(1 − cos θ₀). */
function circleAngle(theta0: number) {
  const rise = 2 * R_CYC - R_CYC * (1 - Math.cos(theta0))
  return Math.acos(1 - rise / R_CIRCLE)
}
/** How far up the round bowl is drawn: a little past the highest bead. */
const CIRCLE_REACH = Math.max(...RELEASE.map(circleAngle)) + 0.08
const CIRCLE_HALF = R_CIRCLE * Math.sin(CIRCLE_REACH)

function restart() {
  t = 0
  hold = 0
  clock.value = 0
  circle = RELEASE.map((th) => [-circleAngle(th), 0])
  arrivedCircle.value = RELEASE.map(() => false)
  invalidate()
}

function step(dt: number) {
  const h = dt * p.slow
  if (p.mode === 'race') {
    const finite = racers.value.map((r) => r.time).filter(Number.isFinite)
    const last = Math.max(...finite, 0.5)
    if (t >= last + 0.6) {
      hold += dt
      if (hold > 1.2) restart()
      return
    }
    t += h
  } else {
    t += h
    const sub = 8
    for (let i = 0; i < circle.length; i++) {
      let [phi, w] = circle[i]!
      for (let k = 0; k < sub; k++) [phi, w] = pendulumStep(R_CIRCLE, phi, w, h / sub, G)
      circle[i] = [phi, w]
    }
    arrivedCircle.value = circleArrive.map((a) => t >= a)
  }
  clock.value = t
}

// ---- World-to-screen transform ----
let scale = 1
let ox = 0
let oy = 0
function fitRace() {
  const pts = racers.value.flatMap((r) => r.track.pts)
  const xs = [-0.1, p.bx + 0.1, p.h1x, p.h2x, ...pts.map((q) => q.x)]
  const ys = [-0.15, 1.1, p.h1y, p.h2y, ...pts.map((q) => q.y)]
  const x0 = Math.min(...xs) - 0.1
  const x1 = Math.max(...xs) + 0.1
  const y0 = Math.min(...ys) - 0.1
  const y1 = Math.max(...ys) + 0.1
  // Keep the finish-time list (top left) clear: beside the tracks or above them, whichever leaves them larger.
  const listW = 165
  const listH = 16 * racers.value.length + 12
  const beside = Math.min((size.width - listW) / (x1 - x0), size.height / (y1 - y0))
  const above = Math.min(size.width / (x1 - x0), (size.height - listH) / (y1 - y0))
  const [left, top] = beside >= above ? [listW, 0] : [0, listH]
  const w = size.width - left
  const hgt = size.height - top
  scale = Math.max(1e-3, Math.max(beside, above))
  ox = left + (w - scale * (x1 - x0)) / 2 - scale * x0
  oy = top + (hgt - scale * (y1 - y0)) / 2 - scale * y0
}
const sx = (x: number) => ox + x * scale
const sy = (y: number) => oy + y * scale

function drawRace(c: CanvasRenderingContext2D) {
  fitRace()
  const col = colors.value
  // Custom curve's handles.
  c.strokeStyle = col.muted
  c.setLineDash([4, 4])
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(sx(0), sy(0))
  c.lineTo(sx(p.h1x), sy(p.h1y))
  c.moveTo(sx(p.bx), sy(1))
  c.lineTo(sx(p.h2x), sy(p.h2y))
  c.stroke()
  c.setLineDash([])
  for (const r of racers.value) {
    c.strokeStyle = r.color()
    c.lineWidth = r.width
    c.beginPath()
    r.track.pts.forEach((q, i) => (i ? c.lineTo(sx(q.x), sy(q.y)) : c.moveTo(sx(q.x), sy(q.y))))
    c.stroke()
  }
  for (const r of racers.value) {
    const b = positionAt(r.track, t)
    c.fillStyle = r.color()
    c.strokeStyle = col.bg
    c.lineWidth = 2
    c.beginPath()
    c.arc(sx(b.x), sy(b.y), r.key === 'cycloid' ? 8 : 6.5, 0, 2 * Math.PI)
    c.fill()
    c.stroke()
  }
  for (const [hx, hy] of [
    [p.h1x, p.h1y],
    [p.h2x, p.h2y],
  ] as const) {
    c.fillStyle = col.bg
    c.strokeStyle = col.fg
    c.lineWidth = 2
    c.beginPath()
    c.rect(sx(hx) - 6, sy(hy) - 6, 12, 12)
    c.fill()
    c.stroke()
  }
  c.fillStyle = col.fg
  c.font = '600 13px system-ui, sans-serif'
  c.textAlign = 'right'
  c.fillText('A', sx(0) - 8, sy(0) + 4)
  c.textAlign = 'left'
  c.fillText('B', sx(p.bx) + 10, sy(1) + 4)
  c.beginPath()
  c.arc(sx(p.bx), sy(1), 4, 0, 2 * Math.PI)
  c.fill()
  // Finish times beside B as beads arrive.
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  let row = 0
  for (const r of standings.value)
    if (t >= r.time) {
      c.fillStyle = r.color()
      c.fillText(`${r.label} ${r.time.toFixed(3)} s`, 10, 18 + 16 * row++)
    }
}

function drawTautochrone(c: CanvasRenderingContext2D) {
  const col = colors.value
  const w = size.width
  const hgt = size.height
  const bowlW = 2 * Math.PI * R_CYC
  const gap = 0.4
  const total = bowlW + gap + 2 * CIRCLE_HALF
  scale = Math.min((w - 30) / total, (hgt - 50) / (2 * R_CYC + 0.15))
  ox = (w - scale * total) / 2
  oy = Math.max(32, (hgt - scale * 2 * R_CYC) / 2 + 8)
  // Cycloid bowl (left).
  c.strokeStyle = col.accent
  c.lineWidth = 3
  c.beginPath()
  for (let i = 0; i <= 200; i++) {
    const th = (2 * Math.PI * i) / 200
    const x = sx(R_CYC * (th - Math.sin(th)))
    const y = sy(R_CYC * (1 - Math.cos(th)))
    if (i) c.lineTo(x, y)
    else c.moveTo(x, y)
  }
  c.stroke()
  // Round bowl (right): an arc of radius 4r centred above its lowest point.
  const cx = bowlW + gap + CIRCLE_HALF
  const bottom = 2 * R_CYC
  const reach = CIRCLE_REACH
  c.strokeStyle = col.series[1]
  c.lineWidth = 3
  c.beginPath()
  for (let i = 0; i <= 120; i++) {
    const a = -reach + (2 * reach * i) / 120
    const x = sx(cx + R_CIRCLE * Math.sin(a))
    const y = sy(bottom - R_CIRCLE + R_CIRCLE * Math.cos(a))
    if (i) c.lineTo(x, y)
    else c.moveTo(x, y)
  }
  c.stroke()
  const bead = (x: number, y: number, j: number) => {
    c.fillStyle = col.series[j % 4]
    c.strokeStyle = col.bg
    c.lineWidth = 2
    c.beginPath()
    c.arc(sx(x), sy(y), 7, 0, 2 * Math.PI)
    c.fill()
    c.stroke()
  }
  RELEASE.forEach((th0, j) => {
    const th = tautochroneAt(R_CYC, th0, t, G)
    bead(R_CYC * (th - Math.sin(th)), R_CYC * (1 - Math.cos(th)) - 0.001, j)
    const phi = circle[j]?.[0] ?? 0
    bead(cx + R_CIRCLE * Math.sin(phi), bottom - R_CIRCLE + R_CIRCLE * Math.cos(phi), j)
  })
  c.fillStyle = col.fg
  c.font = '600 13px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('cycloid bowl', sx(bowlW / 2), oy - 14)
  c.fillText('round bowl', sx(cx), oy - 14)
  // Bottom marks.
  c.strokeStyle = col.muted
  c.lineWidth = 1
  c.setLineDash([3, 4])
  for (const x of [bowlW / 2, cx]) {
    c.beginPath()
    c.moveTo(sx(x), sy(bottom) - 40)
    c.lineTo(sx(x), sy(bottom) + 10)
    c.stroke()
  }
  c.setLineDash([])
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  c.fillStyle = colors.value.bg
  c.fillRect(0, 0, size.width, size.height)
  if (p.mode === 'race') drawRace(c)
  else drawTautochrone(c)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// ---- Dragging the handles and B ----
type Grab = 'h1' | 'h2' | 'B' | null
let grab: Grab = null
function world(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale }
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
function onDown(e: PointerEvent) {
  if (p.mode !== 'race') return
  const w = world(e)
  const near = (x: number, y: number) => Math.hypot(x - w.x, y - w.y) * scale < 16
  grab = near(p.h1x, p.h1y) ? 'h1' : near(p.h2x, p.h2y) ? 'h2' : near(p.bx, 1) ? 'B' : null
  if (grab) canvas.value!.setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (!grab) return
  const w = world(e)
  const r2 = (v: number) => Math.round(v * 100) / 100
  if (grab === 'B') p.bx = r2(clamp(w.x, brachSpecs.bx.min, brachSpecs.bx.max))
  else if (grab === 'h1') {
    p.h1x = r2(clamp(w.x, brachSpecs.h1x.min, brachSpecs.h1x.max))
    p.h1y = r2(clamp(w.y, brachSpecs.h1y.min, brachSpecs.h1y.max))
  } else {
    p.h2x = r2(clamp(w.x, brachSpecs.h2x.min, brachSpecs.h2x.max))
    p.h2y = r2(clamp(w.y, brachSpecs.h2y.min, brachSpecs.h2y.max))
  }
  restart()
}
function onUp() {
  grab = null
}

watch(() => [p.mode, p.bx, p.h1x, p.h1y, p.h2x, p.h2y], restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const custom = computed(() => racers.value.find((r) => r.key === 'custom')!)
const cyc = computed(() => cycloidThrough(B.value))
const dips = computed(() => cyc.value.theta > Math.PI)
const modeLabels = { race: 'Race from A to B', tautochrone: 'Tautochrone: same time from any height' }
const fmt = (x: number) => (Number.isFinite(x) ? `${x.toFixed(3)} s` : 'never arrives')
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="The brachistochrone: fastest way down"
    lede="Which slide gets a bead from A to B quickest? Not the straight line. Race five curves, draw your own, and see why the cycloid always wins, and why it also keeps perfect time."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      :class="{ short: p.mode === 'tautochrone' }"
      role="img"
      :aria-label="
        p.mode === 'race'
          ? `Beads racing from A to B ${p.bx} m across and 1 m down. Cycloid ${fmt(best)}, straight ${fmt(racers[0]!.time)}, your curve ${fmt(custom.time)}. Drag the square handles or B.`
          : 'Four beads released at different heights in a cycloid bowl and in a round bowl.'
      "
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />

    <template #readouts>
      <template v-if="p.mode === 'race'">
        <span v-for="(r, i) in standings" :key="r.key">
          {{ i + 1 }}. {{ r.label }} <b>{{ fmt(r.time) }}</b><template v-if="r.key !== 'cycloid' && Number.isFinite(r.time)"> (+{{ ((r.time / best - 1) * 100).toFixed(1) }}%)</template>
        </span>
        <span>exact cycloid time θ√(r/g) = <b>{{ best.toFixed(4) }} s</b><template v-if="dips">, dipping {{ ((2 * cyc.r - 1) * 100).toFixed(0) }} cm below B</template></span>
      </template>
      <template v-else>
        <span>time <b>{{ clock.toFixed(2) }} s</b></span>
        <span>cycloid bowl: all four reach the bottom at <b>{{ cycloidArrive.toFixed(3) }} s</b></span>
        <span>round bowl: <b>{{ circleArrive.map((a) => a.toFixed(3)).join(', ') }} s</b></span>
      </template>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.mode" label="Experiment" :options="brachSpecs.mode.options" :labels="modeLabels" />
      <template v-if="p.mode === 'race'">
        <RangeControl v-model="p.bx" label="B is this far across" unit="m" :spec="brachSpecs.bx" hint="and always 1 m below A; you can also drag B" />
        <p class="hint">Drag the two square handles to shape your own curve.</p>
      </template>
      <RangeControl v-model="p.slow" label="Playback speed" unit="× real time" :spec="brachSpecs.slow" />
      <button type="button" class="btn" @click="restart">{{ p.mode === 'race' ? 'Race again' : 'Let go again' }}</button>
    </template>

    <template #explainer>
      <p>
        Johann Bernoulli set the puzzle in 1696: along which curve does a bead, sliding without friction from rest, get from A to a
        lower point B in the least time? Newton, Leibniz, l'Hôpital and both Bernoullis solved it. Speed depends only on how far the
        bead has dropped, <TexMath expr="v = \sqrt{2 g y}" />, so the time along a curve <TexMath expr="y(x)" /> is
      </p>
      <TexMath display expr="T = \int_A^B \frac{ds}{v} = \int_0^{x_B} \sqrt{\frac{1 + y'^2}{2 g y}}\, dx ." />
      <p>
        Minimising it is the first problem of the calculus of variations. The answer is a <b>cycloid</b>, the curve traced by a point
        on a rolling wheel, <TexMath expr="x = r(\theta - \sin\theta),\ y = r(1 - \cos\theta)" />. It starts vertical, trading
        distance for early speed, and the time to B is exactly <TexMath expr="T = \theta_B \sqrt{r/g}" />. Johann Bernoulli's own
        solution used Fermat's principle: treat the bead like light passing through layers where it travels at speed
        <TexMath expr="\sqrt{2gy}" />; Snell's law then says <TexMath expr="\sin\alpha / v" /> is constant along the path, and that
        gives the cycloid.
      </p>
      <h3>The tautochrone</h3>
      <p>
        Huygens found in 1659 that the same curve, turned into a bowl, has another gift: a bead let go anywhere on it reaches the
        bottom after <TexMath expr="\pi\sqrt{r/g}" />, whatever the height. Measured along the curve from the bottom, the restoring
        force is exactly proportional to the distance, so the motion is simple harmonic at every amplitude. A round bowl, like an
        ordinary pendulum, is only harmonic for small swings: from higher up it takes longer. Huygens used this to design pendulum
        clocks whose bob swings between cycloidal cheeks.
      </p>
      <p>
        Each curve here is a chain of 600 short straight pieces, on each of which the acceleration is constant, so the times are
        exact for the chain. The tests check a straight ramp against <TexMath expr="\sqrt{2L/(g\sin\alpha)}" />, that the cycloid
        passes through B and matches <TexMath expr="\theta_B\sqrt{r/g}" />, that it beats the straight ramp, the arc, the drop and
        sample curves, that five release heights in the cycloid bowl all take <TexMath expr="\pi\sqrt{r/g}" /> while a round bowl
        from 90° takes 18 % longer, and that a bead can't climb above its start.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(300px, 52vw, 520px);
  display: block;
  border-radius: 8px;
  touch-action: none;
}
.stage.short {
  height: clamp(220px, 30vw, 360px);
}
.hint {
  margin: -0.2rem 0 0;
  font-size: 0.8rem;
  color: var(--fg-muted);
}
</style>
