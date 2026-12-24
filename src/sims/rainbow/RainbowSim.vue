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
import { deviation, fractionAfter, rainbowAngle, rainbowImpact, rayPath, skyAngle } from '@/physics/rainbow'
import { rainbowSpecs } from './params'
import { experiments } from './experiments'
import { bowTable, indexOf, spectrumColour } from './sky'

const DEG = 180 / Math.PI
const RED = 680
const VIOLET = 405

const { values: p, resetParams } = useUrlParams(rainbowSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const dropCanvas = ref<HTMLCanvasElement | null>(null)
const skyCanvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const drop = useCanvas2D(dropCanvas, () => invalidate())
const sky = useCanvas2D(skyCanvas, () => {
  skyKey = ''
  invalidate()
})
/** The sky only needs redrawing when something it shows changes. */
let skyKey = ''
/** Moving dashes along the highlighted ray show the light travelling. */
let flow = 0

const ks = computed(() => (p.bow === 'primary' ? [1] : p.bow === 'secondary' ? [2] : [1, 2]))
const n550 = computed(() => indexOf(p.medium, 555))
let table: Float32Array | null = null
let tableKey = ''
function bowColours() {
  const key = `${p.medium}|${ks.value.join(',')}`
  if (key !== tableKey) {
    table = bowTable(p.medium, ks.value)
    tableKey = key
  }
  return table!
}

// ---- The drop ----
function drawDrop() {
  const c = drop.ctx.value
  const { width: w, height: h } = drop.size
  if (!c || w < 10) return
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const R = Math.min(w * 0.3, h * 0.36)
  const cx = w * 0.62
  const cy = h * 0.5
  const X = (x: number) => cx + x * R
  const Y = (y: number) => cy - y * R
  c.fillStyle = col.dark ? 'rgba(90, 150, 220, 0.12)' : 'rgba(60, 120, 200, 0.1)'
  c.strokeStyle = col.muted
  c.lineWidth = 1.5
  c.beginPath()
  c.arc(cx, cy, R, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  const lead = (cx - 8) / R
  // A fan of white rays, brighter where more light leaves (Fresnel), for each bow shown.
  for (const k of ks.value) {
    for (let j = 1; j < 24; j++) {
      const b = j / 24
      const pts = rayPath(b, n550.value, k, lead)
      c.strokeStyle = col.fg
      c.globalAlpha = 0.05 + 1.5 * fractionAfter(b, n550.value, k)
      c.lineWidth = 1
      c.beginPath()
      pts.forEach((q, i) => (i ? c.lineTo(X(q.x), Y(q.y)) : c.moveTo(X(q.x), Y(q.y))))
      c.stroke()
    }
  }
  c.globalAlpha = 1
  // The highlighted ray, split into colours (the spread exaggerated 8 times so it shows), with dashes moving along it.
  c.setLineDash([14, 6])
  c.lineDashOffset = -flow
  for (const k of ks.value)
    for (const l of [VIOLET, 470, 530, 580, RED]) {
      const n = n550.value + 8 * (indexOf(p.medium, l) - n550.value)
      const pts = rayPath(p.b, n, k, lead)
      c.strokeStyle = spectrumColour(l)
      c.lineWidth = 2
      c.beginPath()
      pts.forEach((q, i) => (i ? c.lineTo(X(q.x), Y(q.y)) : c.moveTo(X(q.x), Y(q.y))))
      c.stroke()
    }
  c.setLineDash([])
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText('sunlight →', 10, 18)
  c.fillText('drop', cx + R * 0.72, cy - R * 0.86)
  c.fillText('colour spread × 8', 10, h - 10)
}

// ---- The sky, as you'd see it with your back to the Sun ----
let skyImage: ImageData | null = null
let skyOff: HTMLCanvasElement | null = null
function drawSky() {
  const c = sky.ctx.value
  const { width: w, height: h } = sky.size
  if (!c || w < 10) return
  const col = colors.value
  const key = `${w}x${h}|${col.dark}|${p.sun}|${p.medium}|${p.bow}`
  if (key === skyKey) return
  skyKey = key
  const tbl = bowColours()
  const SW = Math.min(360, Math.round(w))
  const SH = Math.max(40, Math.round((SW * h) / w))
  if (!skyImage || skyImage.width !== SW || skyImage.height !== SH) {
    skyImage = new ImageData(SW, SH)
    skyOff = document.createElement('canvas')
    skyOff.width = SW
    skyOff.height = SH
  }
  const img = skyImage.data
  /** Degrees per pixel across, and the horizon's row. */
  const s = 130 / SW
  const horizon = Math.round(SH * 0.78)
  const el0 = (-p.sun * Math.PI) / 180
  const ce0 = Math.cos(el0)
  const se0 = Math.sin(el0)
  const dark = col.dark
  for (let v = 0; v < SH; v++) {
    const el = ((horizon - v) * s * Math.PI) / 180
    const ce = Math.cos(el)
    const se = Math.sin(el)
    const ground = v >= horizon
    const t = Math.max(0, Math.min(1, (horizon - v) / horizon))
    // Background: a stormy sky (lighter low down) or the ground.
    const bg = ground
      ? dark
        ? [0.03, 0.05, 0.04]
        : [0.18, 0.24, 0.16]
      : dark
        ? [0.06 + 0.06 * (1 - t), 0.07 + 0.07 * (1 - t), 0.1 + 0.08 * (1 - t)]
        : [0.32 + 0.2 * (1 - t), 0.36 + 0.2 * (1 - t), 0.44 + 0.18 * (1 - t)]
    for (let u = 0; u < SW; u++) {
      const az = ((u - SW / 2) * s * Math.PI) / 180
      const cosTh = ce * ce0 * Math.cos(az) + se * se0
      const th = Math.acos(Math.max(-1, Math.min(1, cosTh))) * DEG
      const bin = Math.min(1799, Math.floor(th * 10))
      const k = ground ? 0.35 : 1
      const o = 4 * (v * SW + u)
      for (let ch = 0; ch < 3; ch++) {
        const lin = bg[ch]! + k * tbl[3 * bin + ch]! * (dark ? 0.9 : 1.1)
        img[o + ch] = Math.round(255 * Math.min(1, lin) ** (1 / 2.2))
      }
      img[o + 3] = 255
    }
  }
  skyOff!.getContext('2d')!.putImageData(skyImage, 0, 0)
  c.imageSmoothingEnabled = true
  c.drawImage(skyOff!, 0, 0, w, h)
  // The antisolar point (your head's shadow), if above the bottom edge.
  const ay = (horizon + p.sun / s) * (h / SH)
  c.strokeStyle = col.dark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.5)'
  c.lineWidth = 1
  if (ay < h - 4) {
    c.beginPath()
    c.arc(w / 2, ay, 4, 0, 2 * Math.PI)
    c.stroke()
  }
  c.fillStyle = col.dark ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.9)'
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText(`Sun ${p.sun}° up, behind you`, 10, 18)
}

function step(dt: number) {
  flow += dt * 40
}

function draw() {
  drawDrop()
  drawSky()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(
  () => [p.b, p.bow, p.sun, p.medium],
  () => invalidate(),
)

function reset() {
  resetParams()
  invalidate()
}

// ---- Readouts and the deviation plot ----
const bows = computed(() =>
  [1, 2].map((k) => ({
    k,
    mid: rainbowAngle(n550.value, k) * DEG,
    red: rainbowAngle(indexOf(p.medium, RED), k) * DEG,
    violet: rainbowAngle(indexOf(p.medium, VIOLET), k) * DEG,
    b: rainbowImpact(n550.value, k),
  })),
)
const ray = computed(() => {
  const k = ks.value[0]!
  const D = deviation(p.b, n550.value, k)
  return { k, D: D * DEG, seen: skyAngle(D) * DEG, frac: fractionAfter(p.b, n550.value, k) }
})
const PLOT_N = 100
const series = computed<PlotSeries[]>(() =>
  ks.value.map((k, j) => ({
    label: k === 1 ? 'one reflection' : 'two reflections',
    color: j,
    length: PLOT_N,
    at: (i: number) => skyAngle(deviation((i + 0.5) / PLOT_N, n550.value, k)) * DEG,
  })),
)
const refLines = computed<RefLine[]>(() =>
  ks.value.map((k) => ({ y: bows.value[k - 1]!.mid, label: `${k === 1 ? 'primary' : 'secondary'} ${bows.value[k - 1]!.mid.toFixed(1)}°` })),
)
const plotVersion = computed(() => ks.value.length * 10 + n550.value)
const bowLabels = { primary: 'Primary (one reflection)', secondary: 'Secondary (two reflections)', both: 'Both' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Rainbows: light in a raindrop"
    lede="Sunlight enters a drop, reflects once or twice inside and comes back out. Rays at every height leave at different angles, except near one special ray where they bunch up: that angle, 42° from your shadow, is the rainbow."
    :fps="fps"
    @reset="reset"
  >
    <div class="views">
      <canvas
        ref="dropCanvas"
        class="main panel"
        role="img"
        :aria-label="`Rays through a drop; the highlighted ray at ${Math.round(p.b * 100)} % of the radius leaves ${ray.seen.toFixed(1)}° from the antisolar direction.`"
      />
      <canvas
        ref="skyCanvas"
        class="panel"
        role="img"
        :aria-label="`The sky away from the Sun at ${p.sun}° elevation, with the primary bow at ${bows[0]!.mid.toFixed(1)}° and the secondary at ${bows[1]!.mid.toFixed(1)}°.`"
      />
    </div>
    <LinePlot
      :series="series"
      :version="plotVersion"
      title="Angle from the antisolar point at which a ray is seen, against where it enters the drop (0 = centre, 1 = edge)"
      :ref-lines="refLines"
      :y-min="0"
      :y-max="180"
      :height="120"
    />

    <template #readouts>
      <span>primary <b>{{ bows[0]!.mid.toFixed(1) }}°</b> (violet {{ bows[0]!.violet.toFixed(1) }}°, red {{ bows[0]!.red.toFixed(1) }}°)</span>
      <span>secondary <b>{{ bows[1]!.mid.toFixed(1) }}°</b> (red {{ bows[1]!.red.toFixed(1) }}°, violet {{ bows[1]!.violet.toFixed(1) }}°)</span>
      <span>rainbow ray enters at <b>{{ (bows[ray.k - 1]!.b * 100).toFixed(1) }}%</b> of the radius</span>
      <span>highlighted ray: turned <b>{{ ray.D.toFixed(1) }}°</b>, seen at {{ ray.seen.toFixed(1) }}°, carrying {{ (ray.frac * 100).toFixed(1) }}% of its light</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.bow" label="Bows" :options="rainbowSpecs.bow.options" :labels="bowLabels" />
      <RangeControl v-model="p.b" label="Highlighted ray enters at" unit="× radius" :spec="rainbowSpecs.b" />
      <RangeControl v-model="p.sun" label="Sun's height" unit="°" :spec="rainbowSpecs.sun" />
      <ChoiceControl v-model="p.medium" label="Drops of" :options="rainbowSpecs.medium.options" :labels="{ water: 'Water (n ≈ 1.33)', glass: 'Glass (n ≈ 1.52)' }" />
    </template>

    <template #explainer>
      <p>
        A ray meets a drop of radius 1 at height <TexMath expr="b" />, so at incidence angle <TexMath expr="i = \arcsin b" />, and
        refracts to <TexMath expr="r" /> with <TexMath expr="\sin i = n \sin r" /> (Snell). It then reflects
        <TexMath expr="k" /> times inside and refracts out. Each refraction turns it by <TexMath expr="i - r" /> and each
        reflection by <TexMath expr="\pi - 2r" />, so in all
      </p>
      <TexMath display expr="D_k(b) = 2(i - r) + k(\pi - 2r)." />
      <p>
        Plot where the rays end up (the graph): most values of <TexMath expr="b" /> send light to different angles, but
        <TexMath expr="D" /> has a turning point, and near it a wide range of rays leaves in almost the same direction. Light piles
        up there. Setting <TexMath expr="dD/db = 0" /> gives Descartes' condition (1637)
      </p>
      <TexMath display expr="\cos^2 i = \frac{n^2 - 1}{k^2 + 2k}," />
      <p>
        which for water puts the primary bow 42° from the antisolar point and the secondary at 51°. The index is slightly larger for
        violet than for red, so each colour has its own angle: Newton's explanation of the colours. Red is outside the primary and
        inside the secondary. Once-reflected light only goes inside 42°, twice-reflected only outside 51°, leaving the darker
        <b>Alexander's band</b> between them.
      </p>
      <p>
        The sky picture adds up rays spread evenly over each drop for twelve wavelengths, weighted by the Fresnel fraction that
        survives the two refractions and the reflections, and smeared by the Sun's half-degree width. The tests check the bow
        angles against a brute-force search, the colour order and width, the dark band, that the sky is brightest at the bow, that
        Fresnel fractions over all paths add up to one, and that traced rays stay on the drop and leave at the computed angle.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.views {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 0.6rem;
}
.panel {
  width: 100%;
  height: clamp(240px, 30vw, 380px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 720px) {
  .views {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
