<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import {
  addVelocities,
  boost,
  gamma,
  interval,
  properTime,
  properTimeAt,
  separation,
  signals,
  specialFrame,
  twinPaths,
  type Event,
} from '@/physics/relativity'
import { relativitySpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(relativitySpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

/** Proper lengths: the train and the pole, and the barn. */
const L = 4
const BARN = 3
const T_TWINS = 10

type Color = number | 'light' | 'muted'
interface Seg {
  a: Event
  b: Event
  color: Color
  width?: number
  dash?: boolean
}
interface Mark {
  e: Event
  label: string
  color: Color
}
interface Clock {
  path: Event[]
  label: string
  color: number
}
interface Scene {
  segs: Seg[]
  marks: Mark[]
  clocks: Clock[]
  tMin: number
  tMax: number
}

function polyline(path: Event[], color: number, width = 2.5): Seg[] {
  return path.slice(1).map((b, i) => ({ a: path[i]!, b, color, width }))
}

/** A light ray from e going in direction dir (±1) until time tEnd. */
function ray(e: Event, dir: number, tEnd: number): Seg {
  return { a: e, b: [tEnd, e[1] + dir * (tEnd - e[0])], color: 'light', width: 1 }
}

const scene = computed<Scene>(() => {
  const v = p.v
  const g = gamma(v)
  if (p.scene === 'twins') {
    const { home, traveller } = twinPaths(v, T_TWINS)
    const segs: Seg[] = [...polyline(home, 0), ...polyline(traveller, 1)]
    if (p.light) {
      for (const [e, r] of signals(traveller, home)) segs.push({ a: e, b: r, color: 1, width: 0.8 })
      for (const [e, r] of signals(home, traveller)) segs.push({ a: e, b: r, color: 0, width: 0.8 })
    }
    return {
      segs,
      marks: [
        { e: traveller[1]!, label: 'turnaround', color: 1 },
        { e: traveller[2]!, label: 'reunion', color: 'muted' },
      ],
      clocks: [
        { path: home, label: 'home', color: 0 },
        { path: traveller, label: 'traveller', color: 1 },
      ],
      tMin: -0.5,
      tMax: T_TWINS + 0.5,
    }
  }
  if (p.scene === 'simultaneity') {
    const tEnd = 7
    const half = L / (2 * g)
    const back = (t: number): Event => [t, v * t - half]
    const front = (t: number): Event => [t, v * t + half]
    const sb: Event = [2, 2 * v - half]
    const sf: Event = [2, 2 * v + half]
    const platform: Event[] = [
      [0, 2 * v],
      [tEnd, 2 * v],
    ]
    const rider: Event[] = [
      [0, 0],
      [tEnd, v * tEnd],
    ]
    const segs: Seg[] = [
      { a: back(0), b: back(tEnd), color: 1, width: 2 },
      { a: front(0), b: front(tEnd), color: 1, width: 2 },
      ...polyline(rider, 1, 1.2).map((s) => ({ ...s, dash: true })),
      ...polyline(platform, 0),
    ]
    if (p.light) segs.push(ray(sb, 1, tEnd), ray(sf, -1, tEnd))
    return {
      segs,
      marks: [
        { e: sb, label: 'strike at back', color: 3 },
        { e: sf, label: 'strike at front', color: 3 },
      ],
      clocks: [
        { path: platform, label: 'platform', color: 0 },
        { path: rider, label: 'train', color: 1 },
      ],
      tMin: -0.5,
      tMax: tEnd,
    }
  }
  if (p.scene === 'ladder') {
    // The pole's front passes the entrance (x = 0) at t = 0.
    const len = L / g
    const tIn = len / v
    const tOut = BARN / v
    const t0 = -1
    const t1 = Math.max(tIn, tOut) + 1.5
    const segs: Seg[] = [
      { a: [t0, 0], b: [t1, 0], color: 0, width: 2 },
      { a: [t0, BARN], b: [t1, BARN], color: 0, width: 2 },
      { a: [t0, v * t0], b: [t1, v * t1], color: 1, width: 2 },
      { a: [t0, v * t0 - len], b: [t1, v * t1 - len], color: 1, width: 2 },
    ]
    return {
      segs,
      marks: [
        { e: [tIn, 0], label: 'back enters', color: 3 },
        { e: [tOut, BARN], label: 'front leaves', color: 3 },
      ],
      clocks: [],
      tMin: t0,
      tMax: t1,
    }
  }
  return {
    segs: [],
    marks: [],
    clocks: [],
    tMin: -4,
    tMax: 4,
  }
})

// Events the reader adds by clicking, stored in the scene's own frame.
const picks = ref<Event[]>(p.scene === 'free' ? [[1, -1.5], [2, 1.5]] : [])

// Displayed frame velocity eases towards the chosen one; "now" sweeps up the diagram.
let shown = p.frame
let now = 0
let view = { cx: 0, cy: 5, s: 30 }
let fitted = false

function step(dt: number) {
  shown += (p.frame - shown) * Math.min(1, dt * 6)
  if (Math.abs(p.frame - shown) < 1e-4) shown = p.frame
  const sc = scene.value
  const [lo, hi] = timeRange(sc)
  now += dt * p.speed * 0.8
  if (now > hi) now = lo
  if (now < lo) now = lo
}

/** Time range of the scene in the displayed frame. */
function timeRange(sc: Scene): [number, number] {
  let lo = Infinity
  let hi = -Infinity
  for (const s of sc.segs) {
    for (const e of [s.a, s.b]) {
      const t = boost(e, shown)[0]
      lo = Math.min(lo, t)
      hi = Math.max(hi, t)
    }
  }
  if (!Number.isFinite(lo)) return [-4, 4]
  return [lo, hi]
}

function fit(sc: Scene, w: number, h: number) {
  let tl = Infinity
  let th = -Infinity
  let xl = Infinity
  let xh = -Infinity
  const pts: Event[] = sc.segs.flatMap((s) => [s.a, s.b])
  for (const e of [...sc.marks.map((m) => m.e), ...picks.value]) pts.push(e)
  if (!pts.length) pts.push([-4, -4], [4, 4])
  for (const e of pts) {
    const [t, x] = boost(e, shown)
    tl = Math.min(tl, t)
    th = Math.max(th, t)
    xl = Math.min(xl, x)
    xh = Math.max(xh, x)
  }
  // Room above and below for the axis titles and the labels of events at the edges.
  const s = Math.min((h - 64) / (th - tl + 1e-9), (w - 80) / (xh - xl + 1e-9), 90)
  const target = { cx: (xl + xh) / 2, cy: (tl + th) / 2, s }
  // Ease the view so that a change of frame glides rather than jumps; the first view is placed at once.
  const k = fitted ? 0.2 : 1
  fitted = true
  view = {
    cx: view.cx + (target.cx - view.cx) * k,
    cy: view.cy + (target.cy - view.cy) * k,
    s: view.s + (target.s - view.s) * k,
  }
  if (Math.abs(target.s - view.s) > 1e-3 || Math.abs(target.cx - view.cx) > 1e-3) invalidate()
}

function toScreen(e: Event): [number, number] {
  const [t, x] = boost(e, shown)
  const { width: w, height: h } = size
  return [w / 2 + (x - view.cx) * view.s, h / 2 - (t - view.cy) * view.s]
}
function fromScreen(px: number, py: number): Event {
  const { width: w, height: h } = size
  const x = view.cx + (px - w / 2) / view.s
  const t = view.cy - (py - h / 2) / view.s
  // Back to the scene's frame: undo the boost.
  return boost([t, x], -shown)
}

function color(c: Color): string {
  const col = colors.value
  if (c === 'light') return col.accent
  if (c === 'muted') return col.muted
  return col.series[c]!
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  const sc = scene.value
  fit(sc, w, h)
  const line = (a: Event, b: Event) => {
    const [x0, y0] = toScreen(a)
    const [x1, y1] = toScreen(b)
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
  }

  // The observer's grid: straight lines of constant t' and x'.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  const span = Math.ceil(Math.max(w, h) / view.s / 2) + 2
  for (let k = Math.floor(view.cx - span); k <= view.cx + span; k++) {
    const X = w / 2 + (k - view.cx) * view.s
    c.beginPath()
    c.moveTo(X, 0)
    c.lineTo(X, h)
    c.stroke()
  }
  for (let k = Math.floor(view.cy - span); k <= view.cy + span; k++) {
    const Y = h / 2 - (k - view.cy) * view.s
    c.beginPath()
    c.moveTo(0, Y)
    c.lineTo(w, Y)
    c.stroke()
  }

  // Invariant hyperbolas t² − x² = k² and the light cone of the origin: the same in every frame.
  if (p.hyperbolas) {
    c.strokeStyle = col.muted
    c.globalAlpha = 0.45
    for (let k = 1; k <= 12; k++) {
      c.beginPath()
      for (let i = 0; i <= 80; i++) {
        const eta = -3 + (6 * i) / 80
        const [X, Y] = toScreen([k * Math.cosh(eta), k * Math.sinh(eta)])
        if (i) c.lineTo(X, Y)
        else c.moveTo(X, Y)
      }
      c.stroke()
    }
    c.globalAlpha = 1
  }
  c.strokeStyle = col.accent
  c.globalAlpha = 0.5
  c.setLineDash([5, 5])
  const far = 200
  line([-far, -far], [far, far])
  line([-far, far], [far, -far])
  c.setLineDash([])
  c.globalAlpha = 1

  // The scene's own axes (t = 0 and x = 0 in its rest frame), skewed by the boost.
  if (Math.abs(shown) > 0.005) {
    c.strokeStyle = col.muted
    c.lineWidth = 1.2
    c.setLineDash([2, 4])
    line([-far, 0], [far, 0])
    line([0, -far], [0, far])
    c.setLineDash([])
  }
  // The observer's axes.
  c.strokeStyle = col.fg
  c.globalAlpha = 0.6
  c.lineWidth = 1
  // The observer's origin is the boosted image of the scene's origin, which stays put.
  const oy = toScreen([0, 0])[1]
  c.beginPath()
  c.moveTo(0, oy)
  c.lineTo(w, oy)
  c.stroke()
  const axisX = w / 2 - view.cx * view.s
  c.beginPath()
  c.moveTo(axisX, 0)
  c.lineTo(axisX, h)
  c.stroke()
  c.globalAlpha = 1
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  c.fillText('t′ (years)', axisX + 4, 4)
  c.textAlign = 'right'
  c.fillText('x′ (light-years)', w - 6, oy + 4)
  // Boxes taken by labels, which the clock readings below keep clear of.
  const markBoxes: [number, number, number, number][] = [[w - 6 - c.measureText('x′ (light-years)').width, oy + 2, w, oy + 18]]
  c.textAlign = 'left'

  // Worldlines and signals.
  for (const s of sc.segs) {
    c.strokeStyle = color(s.color)
    c.lineWidth = s.width ?? 2
    c.globalAlpha = s.color === 'light' || (s.width ?? 2) < 1 ? 0.75 : 1
    if (s.dash) c.setLineDash([6, 4])
    line(s.a, s.b)
    c.setLineDash([])
  }
  c.globalAlpha = 1

  // Labelled events.
  c.font = '12px system-ui, sans-serif'
  for (const m of sc.marks) {
    const [X, Y] = toScreen(m.e)
    c.fillStyle = color(m.color)
    c.beginPath()
    c.arc(X, Y, 4.5, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = col.fg
    c.textBaseline = 'middle'
    c.fillText(m.label, X + 8, Y)
    markBoxes.push([X + 8, Y - 8, X + 8 + c.measureText(m.label).width, Y + 8])
  }

  // Events picked by the reader, with the interval between the last two.
  picks.value.forEach((e, i) => {
    const [X, Y] = toScreen(e)
    c.strokeStyle = col.fg
    c.lineWidth = 2
    c.beginPath()
    c.arc(X, Y, 5, 0, 2 * Math.PI)
    c.stroke()
    c.fillStyle = col.fg
    c.textBaseline = 'middle'
    c.fillText(i === 0 ? 'A' : 'B', X + 8, Y - 8)
  })
  if (picks.value.length === 2) {
    c.strokeStyle = col.fg
    c.globalAlpha = 0.5
    c.setLineDash([3, 3])
    line(picks.value[0]!, picks.value[1]!)
    c.setLineDash([])
    c.globalAlpha = 1
  }

  // "Now" in the observer's frame, and each clock's reading where it crosses it.
  if (sc.clocks.length) {
    const Y = h / 2 - (now - view.cy) * view.s
    c.strokeStyle = col.fg
    c.globalAlpha = 0.35
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(0, Y)
    c.lineTo(w, Y)
    c.stroke()
    c.globalAlpha = 1
    sc.clocks.forEach((k, idx) => {
      const e = crossing(k.path, now)
      if (!e) return
      const [X, Yc] = toScreen(e)
      c.fillStyle = col.series[k.color]!
      c.beginPath()
      c.arc(X, Yc, 6, 0, 2 * Math.PI)
      c.fill()
      c.textBaseline = 'bottom'
      // Readings at the two ends of the "now" line, in each clock's colour, so they never sit on the
      // worldlines or the labelled events in the middle.
      c.textAlign = idx === 0 ? 'left' : 'right'
      c.font = '600 12px system-ui, sans-serif'
      const text = `${k.label} ${properTimeAt(k.path, e[0]).toFixed(1)} y`
      const tw = c.measureText(text).width
      const x0 = idx === 0 ? 6 : w - 6 - tw
      const hits = (y: number) => markBoxes.some(([l, t, r, b]) => x0 < r && x0 + tw > l && y - 13 < b && y > t)
      // Just above the line, or the nearest free line when an event's label is in the way.
      const ty = [Y - 3, Y + 17, Y - 19, Y + 33, Y - 35].find((y) => !hits(y)) ?? Y - 3
      c.fillText(text, idx === 0 ? 6 : w - 6, ty)
      c.font = '12px system-ui, sans-serif'
      c.textAlign = 'left'
    })
  }
}

/** Where a worldline crosses t′ = tNow in the displayed frame (null if it doesn't). */
function crossing(path: Event[], tNow: number): Event | null {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!
    const b = path[i]!
    const ta = boost(a, shown)[0]
    const tb = boost(b, shown)[0]
    if ((ta - tNow) * (tb - tNow) <= 0 && ta !== tb) {
      const f = (tNow - ta) / (tb - ta)
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
    }
  }
  return null
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function onClick(e: MouseEvent) {
  const r = canvas.value!.getBoundingClientRect()
  const ev = fromScreen(e.clientX - r.left, e.clientY - r.top)
  const rounded: Event = [Math.round(ev[0] * 10) / 10, Math.round(ev[1] * 10) / 10]
  picks.value = [...picks.value, rounded].slice(-2)
  invalidate()
}
function onKey(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const d = e.key === 'ArrowLeft' ? -0.05 : e.key === 'ArrowRight' ? 0.05 : 0
  if (!d) return
  e.preventDefault()
  p.frame = Math.max(-0.9, Math.min(0.9, Math.round((p.frame + d) * 100) / 100))
}

watch(
  () => [p.scene, p.v, p.light, p.hyperbolas, p.frame],
  () => invalidate(),
)
watch(
  () => p.scene,
  (s) => {
    picks.value = s === 'free' ? [[1, -1.5], [2, 1.5]] : []
    now = scene.value.tMin
  },
)

function reset() {
  resetParams()
  picks.value = []
  shown = p.frame
  now = 0
}

// Readouts.
const g = computed(() => gamma(p.frame))
const twinAges = computed(() => {
  const { home, traveller } = twinPaths(p.v, T_TWINS)
  return [properTime(home), properTime(traveller)] as const
})
const strikeGap = computed(() => {
  const half = L / (2 * gamma(p.v))
  const a = boost([2, 2 * p.v - half], p.frame)
  const b = boost([2, 2 * p.v + half], p.frame)
  return b[0] - a[0]
})
const ladder = computed(() => {
  const poleSpeed = addVelocities(p.v, -p.frame)
  const pole = L / gamma(poleSpeed)
  const barn = BARN / gamma(p.frame)
  const len = L / gamma(p.v)
  const tin = boost([len / p.v, 0], p.frame)[0]
  const tout = boost([BARN / p.v, BARN], p.frame)[0]
  return { pole, barn, fits: tin < tout }
})
const pair = computed(() => {
  if (picks.value.length < 2) return null
  const [a, b] = picks.value as [Event, Event]
  const ap = boost(a, p.frame)
  const bp = boost(b, p.frame)
  const kind = separation(a, b, 1e-6)
  return {
    s2: interval(a, b),
    kind,
    dt: bp[0] - ap[0],
    dx: bp[1] - ap[1],
    special: kind === 'lightlike' ? NaN : specialFrame(a, b),
  }
})
function f(x: number, d = 2): string {
  return Number.isFinite(x) ? x.toFixed(d).replace('-', '−') : '—'
}
const sceneLabels = { twins: 'Twin paradox', simultaneity: 'Train and lightning', ladder: 'Pole in a barn', free: 'Pick your own events' }
const ariaScene = computed(() => sceneLabels[p.scene].toLowerCase())
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Special relativity: spacetime diagrams"
    lede="Time runs up the page and space across it, with light at 45°. Slide the observer's velocity and watch the whole diagram shear: clocks, lengths and even the order of events change, but the speed of light and the hyperbolas of constant interval do not."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main relativity"
      role="img"
      tabindex="0"
      :aria-label="`Spacetime diagram of the ${ariaScene}, seen from a frame moving at ${p.frame} c. Click to place events; focus and use the left and right arrow keys to change the observer's velocity.`"
      @click="onClick"
      @keydown="onKey"
    />

    <template #readouts>
      <span>observer β = <b>{{ f(p.frame) }}</b>, γ = <b>{{ f(g, 3) }}</b></span>
      <template v-if="p.scene === 'twins'">
        <span>at the reunion: home aged <b>{{ f(twinAges[0], 2) }} y</b>, traveller <b>{{ f(twinAges[1], 2) }} y</b> (= 10/γ at v = {{ p.v.toFixed(2) }})</span>
      </template>
      <template v-else-if="p.scene === 'simultaneity'">
        <span>in this frame the front strike comes <b>{{ Math.abs(strikeGap) < 0.005 ? 'at the same time as' : `${f(Math.abs(strikeGap))} y ${strikeGap < 0 ? 'before' : 'after'}` }}</b> the back one</span>
      </template>
      <template v-else-if="p.scene === 'ladder'">
        <span>in this frame: pole <b>{{ f(ladder.pole) }}</b>, barn <b>{{ f(ladder.barn) }}</b>; the pole <b>{{ ladder.fits ? 'is entirely inside for a moment' : 'never fits' }}</b></span>
      </template>
      <span v-if="pair">A→B: s² = Δt² − Δx² = <b>{{ f(pair.s2) }}</b> ({{ pair.kind }}); here Δt′ = {{ f(pair.dt) }}, Δx′ = {{ f(pair.dx) }}<template v-if="Number.isFinite(pair.special) && Math.abs(pair.special) < 1">; {{ pair.kind === 'spacelike' ? 'simultaneous' : 'at the same place' }} for β = {{ f(pair.special) }}</template></span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.scene" label="Scene" :options="relativitySpecs.scene.options" :labels="sceneLabels" />
      <RangeControl v-model="p.frame" label="Observer velocity β (in c)" :spec="relativitySpecs.frame" />
      <RangeControl v-if="p.scene !== 'free'" v-model="p.v" :label="p.scene === 'twins' ? 'Traveller speed' : p.scene === 'ladder' ? 'Pole speed' : 'Train speed'" :spec="relativitySpecs.v" />
      <ToggleControl v-if="p.scene === 'twins' || p.scene === 'simultaneity'" v-model="p.light" label="Light signals" />
      <ToggleControl v-model="p.hyperbolas" label="Hyperbolas of constant interval" />
      <RangeControl v-model="p.speed" label="Speed" :spec="relativitySpecs.speed" />
    </template>

    <template #explainer>
      <p>
        In units where the speed of light is 1 (years and light-years), an observer moving at velocity
        <TexMath expr="\beta" /> labels an event <TexMath expr="(t, x)" /> with the coordinates
      </p>
      <TexMath display expr="t' = \gamma\,(t - \beta x), \qquad x' = \gamma\,(x - \beta t), \qquad \gamma = \frac{1}{\sqrt{1 - \beta^2}}." />
      <p>
        This Lorentz boost squeezes the diagram along one light ray and stretches it along the other,
        so lines at 45° stay at 45°: everyone measures the same speed of light. What all observers
        agree on is the interval <TexMath expr="s^2 = \Delta t^2 - \Delta x^2" />, which is why the
        hyperbolas <TexMath expr="t^2 - x^2 = k^2" /> do not move. For events joined by a clock
        (<TexMath expr="s^2 > 0" />, timelike) <TexMath expr="s" /> is the time that clock shows, and
        the order of the events is the same in every frame. For spacelike events
        (<TexMath expr="s^2 < 0" />) there is a frame in which they are simultaneous, and frames in
        which either comes first.
      </p>
      <h3>The scenes</h3>
      <p>
        <strong>Twins.</strong> The traveller's bent worldline is shorter in proper time:
        <TexMath expr="T/\gamma" /> against <TexMath expr="T" />. The situation is not symmetric, because
        only the traveller changes frame. The yearly flashes show it: each twin receives the other's at the
        Doppler rate <TexMath expr="\sqrt{(1-\beta)/(1+\beta)}" /> while they separate and its inverse
        while they approach, but the stay-at-home twin only sees the turnaround late.
        <strong>Train.</strong> Strikes simultaneous on the platform are
        <TexMath expr="\gamma\beta\,\Delta x" /> apart on the train. <strong>Barn.</strong> A pole longer
        than the barn fits inside it in the barn's frame, and the barn is too short in the pole's frame;
        the two door events are spacelike, so their order depends on the frame.
      </p>
      <p>
        The tests check that the interval is invariant, that two boosts compose by adding rapidities, time
        dilation and length contraction, the frame that makes events simultaneous, that timelike order never
        flips, and the twin paradox: proper times 10 and 8 at β = 0.6, eight flashes received at the
        Doppler-shifted rates, and two of the home twin's flashes reaching the traveller before the turnaround.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.relativity {
  aspect-ratio: 4 / 3;
  max-height: 640px;
  cursor: crosshair;
}
</style>
