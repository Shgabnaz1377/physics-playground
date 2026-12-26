<script setup lang="ts">
import { fillTextCentredInside } from '@/lib/canvasText'
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { directions, EARTH, height, MOON, spin, SUN, SYNODIC_MONTH, tidalAccel, townTide } from '@/physics/tides'
import { tidesSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(tidesSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const plot = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: pctx, size: psize } = useCanvas2D(plot, () => invalidate())

const hours = ref(0)
/** Show this many hours of the town's tide. */
const WINDOW = 24 * 16

function step(dt: number) {
  hours.value += dt * p.speed
}

function draw() {
  drawEarth()
  drawPlot()
}

function drawEarth() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const t = hours.value
  const { moon, sun } = directions(t)
  const cx = w * 0.45
  const cy = h / 2
  const R = Math.min(w, h) * 0.22
  const useMoon = p.source !== 'sun'
  const useSun = p.source !== 'moon'
  const H = (a: number) =>
    (useMoon ? height(MOON.mass, MOON.distance, a - moon) : 0) + (useSun ? height(SUN.mass, SUN.distance, a - sun) : 0)
  // The ocean, its bulges exaggerated about forty thousand times.
  const ex = (0.2 * R) / 0.4
  c.fillStyle = col.dark ? 'rgba(70, 140, 230, 0.5)' : 'rgba(60, 130, 220, 0.4)'
  c.beginPath()
  for (let i = 0; i <= 180; i++) {
    const a = (i / 180) * 2 * Math.PI
    const r = R * 1.06 + ex * H(a)
    const x = cx + r * Math.cos(a)
    const y = cy - r * Math.sin(a)
    if (i) c.lineTo(x, y)
    else c.moveTo(x, y)
  }
  c.closePath()
  c.fill()
  // Earth, with the town fixed to it.
  c.fillStyle = col.dark ? '#36603d' : '#5d9162'
  c.beginPath()
  c.arc(cx, cy, R, 0, 2 * Math.PI)
  c.fill()
  const town = spin(t)
  c.strokeStyle = col.dark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.2)'
  c.beginPath()
  c.moveTo(cx, cy)
  c.lineTo(cx + R * Math.cos(town), cy - R * Math.sin(town))
  c.stroke()
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(cx + R * Math.cos(town), cy - R * Math.sin(town), 5, 0, 2 * Math.PI)
  c.fill()
  // The tidal pull on a ring round the Earth.
  const arrows: [number, number][] = []
  let maxA = 0
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 2 * Math.PI
    let ax = 0
    let ay = 0
    for (const [on, M, d, dir] of [
      [useMoon, MOON.mass, MOON.distance, moon],
      [useSun, SUN.mass, SUN.distance, sun],
    ] as const) {
      if (!on) continue
      // Work in the body's frame, then turn back.
      const rel = a - dir
      const [fx, fy] = tidalAccel(M, d, EARTH.radius * Math.cos(rel), EARTH.radius * Math.sin(rel))
      ax += fx * Math.cos(dir) - fy * Math.sin(dir)
      ay += fx * Math.sin(dir) + fy * Math.cos(dir)
    }
    arrows.push([ax, ay])
    maxA = Math.max(maxA, Math.hypot(ax, ay))
  }
  c.strokeStyle = col.series[1]!
  c.lineWidth = 1.5
  arrows.forEach(([ax, ay], i) => {
    const a = (i / 24) * 2 * Math.PI
    const x = cx + R * 1.5 * Math.cos(a)
    const y = cy - R * 1.5 * Math.sin(a)
    const L = (R * 0.32) / maxA
    const ex2 = x + ax * L
    const ey2 = y - ay * L
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(ex2, ey2)
    const ang = Math.atan2(ey2 - y, ex2 - x)
    c.lineTo(ex2 - 5 * Math.cos(ang - 0.5), ey2 - 5 * Math.sin(ang - 0.5))
    c.moveTo(ex2, ey2)
    c.lineTo(ex2 - 5 * Math.cos(ang + 0.5), ey2 - 5 * Math.sin(ang + 0.5))
    c.stroke()
  })
  // The Moon (not to scale) and the direction of the Sun.
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  {
    const mr = Math.min(w * 0.5, h * 0.5) - 18
    const mx = cx + mr * Math.cos(moon)
    const my = cy - mr * Math.sin(moon)
    c.globalAlpha = useMoon ? 1 : 0.35
    c.fillStyle = '#cfcfcf'
    c.beginPath()
    c.arc(mx, my, 11, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = col.muted
    c.globalAlpha = useMoon ? 1 : 0.85
    c.fillText('Moon', mx, my - 16)
    c.globalAlpha = 1
  }
  // The Sun is far off the canvas: mark its direction at the edge.
  const cs = Math.cos(sun)
  const sn = Math.sin(sun)
  const reach = Math.min(Math.abs(cs) > 1e-6 ? (cs > 0 ? w - cx - 40 : cx - 40) / Math.abs(cs) : Infinity, Math.abs(sn) > 1e-6 ? (h / 2 - 24) / Math.abs(sn) : Infinity)
  const sx = cx + reach * cs
  const sy = cy - reach * sn
  c.globalAlpha = useSun ? 1 : 0.35
  c.fillStyle = '#f5c542'
  c.beginPath()
  c.arc(sx, sy, 7, 0, 2 * Math.PI)
  c.fill()
  // Gold for the disc; the label in a darker gold on the light theme, where pale gold is hard to read.
  if (!col.dark) c.fillStyle = '#9a6a00'
  // A body left out of the tides is drawn faint, but its name stays readable.
  c.globalAlpha = useSun ? 1 : 0.85
  c.fillText('Sun', sx, sy + 22)
  c.globalAlpha = 1
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.fillText('ocean bulges exaggerated; arrows show the tidal pull', 10, h - 10)
}

function drawPlot() {
  const c = pctx.value
  if (!c || psize.width < 10) return
  const w = psize.width
  const h = psize.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const ml = 44
  const mr = 10
  const mt = 22
  const mb = 22
  const t1 = hours.value
  const t0 = t1 - WINDOW
  const X = (t: number) => ml + ((t - t0) / WINDOW) * (w - ml - mr)
  const span = 0.45
  const Y = (z: number) => mt + (h - mt - mb) / 2 - (z / span) * ((h - mt - mb) / 2)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  for (const z of [-0.4, 0, 0.4]) {
    c.moveTo(ml, Y(z))
    c.lineTo(w - mr, Y(z))
  }
  c.stroke()
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'right'
  for (const z of [-0.4, 0, 0.4]) c.fillText(`${(z * 100).toFixed(0)} cm`, ml - 4, Y(z) + 4)
  // Day ticks.
  c.textAlign = 'center'
  for (let d = Math.ceil(t0 / 24); d * 24 <= t1; d++) {
    if (d < 0) continue
    if (d % 2 === 0) fillTextCentredInside(c, `day ${d}`, X(d * 24), h - 6, w)
    c.beginPath()
    c.moveTo(X(d * 24), h - mb)
    c.lineTo(X(d * 24), h - mb + 4)
    c.stroke()
  }
  c.strokeStyle = col.accent
  c.lineWidth = 1.5
  c.beginPath()
  let started = false
  const n = Math.min(1600, Math.max(400, Math.floor(w * 2)))
  for (let i = 0; i <= n; i++) {
    const t = t0 + (i / n) * WINDOW
    if (t < 0) continue
    const z = townTide(t, p.source)
    if (started) c.lineTo(X(t), Y(z))
    else c.moveTo(X(t), Y(z))
    started = true
  }
  c.stroke()
  c.fillStyle = col.fg
  c.textAlign = 'left'
  c.fillText('the town’s tide (equilibrium theory)', ml, 14)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => p.source, () => invalidate())

function reset() {
  resetParams()
  hours.value = 0
  invalidate()
}

const phaseName = computed(() => {
  const f = ((hours.value % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH / SYNODIC_MONTH
  const names = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent']
  return names[Math.round(f * 8) % 8]!
})
const now = computed(() => townTide(hours.value, p.source) * 100)
const todayRange = computed(() => {
  let lo = Infinity
  let hi = -Infinity
  for (let t = hours.value - 25; t <= hours.value; t += 0.1) {
    const z = townTide(Math.max(0, t), p.source)
    lo = Math.min(lo, z)
    hi = Math.max(hi, z)
  }
  return (hi - lo) * 100
})
const kind = computed(() => {
  if (p.source !== 'both') return ''
  // How well the Sun and Moon line up: 1 at new and full moon, 0 at the quarters.
  const q = Math.abs(Math.cos((2 * Math.PI * hours.value) / SYNODIC_MONTH))
  return q > 0.7 ? 'spring tides' : q < 0.3 ? 'neap tides' : ''
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Tides: why two bulges"
    lede="The Moon pulls the near side of the Earth harder than the far side, stretching the oceans into two bulges. Watch a town turn through them, and the Sun turn spring tides into neaps."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`The Earth with its ocean stretched into two bulges by ${p.source === 'both' ? 'the Moon and Sun' : 'the ' + (p.source === 'moon' ? 'Moon' : 'Sun')}, at ${phaseName}.`"
    />
    <canvas
      ref="plot"
      class="plot"
      role="img"
      :aria-label="`The town's tide over the last sixteen days.`"
    />

    <template #readouts>
      <span>day <b>{{ (hours / 24).toFixed(1) }}</b>, <b>{{ phaseName }}</b></span>
      <span>tide now <b>{{ now.toFixed(0) }} cm</b></span>
      <span>range over the last day <b>{{ todayRange.toFixed(0) }} cm</b></span>
      <span v-if="kind"><b>{{ kind }}</b></span>
    </template>

    <template #controls>
      <ChoiceControl
        v-model="p.source"
        label="Tides from"
        :options="tidesSpecs.source.options"
        :labels="{ both: 'Moon and Sun', moon: 'Moon only', sun: 'Sun only' }"
      />
      <RangeControl v-model="p.speed" label="Speed" unit="h/s" :spec="tidesSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        The Earth and the Moon fall around each other. Every part of the Earth falls towards the Moon, but the near side,
        being closer, is pulled a little harder than the centre and the far side a little less. Take away the average pull
        and what is left stretches the Earth along the line to the Moon and squeezes it across: the tidal force.
      </p>
      <TexMath display expr="\Delta a \approx \frac{2GMr}{d^3} \text{ along the line}, \qquad -\frac{GMr}{d^3} \text{ across it} ." />
      <p>
        The oceans settle into a shape with a bulge facing the Moon and another facing away, about half a metre from trough
        to crest in this equilibrium picture. The Earth turns under them once a day while the Moon moves on in its orbit,
        so a town meets high water about every 12 hours 25 minutes.
      </p>
      <p>
        The Sun pulls on the Earth about 180 times harder than the Moon, but its tidal stretch depends on how fast the pull
        changes across the Earth, which goes as 1/d³: the Sun's tide is only 46% of the Moon's. At new and full moon the two
        line up and their tides add, giving spring tides; at the quarter moons they work at right angles and the range
        falls by more than half, the neap tides.
      </p>
      <p>
        Real tides are far from equilibrium: the oceans cannot keep up with the turning Earth, coastlines and basins
        resonate, and some bays see ranges of over ten metres. This model shows only the forcing behind them. The tests
        check the 2 : −1 stretch, the Moon's 53 cm range and the Sun's 46% share, the 12.42 hour rhythm, and the spring to
        neap ratio.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(340px, 38vw, 480px);
  display: block;
  border-radius: 8px;
}
.plot {
  width: 100%;
  height: 180px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
</style>
