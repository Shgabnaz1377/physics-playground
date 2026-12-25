<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { gaussian, mulberry32 } from '@/lib/random'
import { assign, initPlusPlus, initRandom, lloyd, makeData, update, type Dataset } from '@/physics/kmeans'
import { kmeansSpecs, type Init } from './params'
import { experiments } from './experiments'

/** Ten well-spread hues for the clusters. */
const HUES = [170, 25, 210, 300, 55, 0, 120, 265, 90, 330]
const VOR = 480
/** Seconds to rest on a converged clustering before the next fresh start. */
const HOLD = 1.6
const MAX_TRACE = 60

const { values: p, resetParams } = useUrlParams(kmeansSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let pts: Float64Array = makeData(p.data as Dataset, p.n, 1)
let labels: Int32Array = new Int32Array(pts.length / 2)
let centres: Float64Array = new Float64Array(0)
let prevCentres: Float64Array = new Float64Array(0)
/** Path each centre has taken in this run. */
let trails: number[][] = []
let rnd = mulberry32(11)
let acc = 0
let holdLeft = 0
let anim = 1
const run = ref({ start: 0, iteration: 0, inertia: NaN, converged: false })
const history = ref<number[]>([])
const tally = ref({ starts: 0, best: 0 })
const bestInertia = ref(NaN)

// The best of 20 k-means++ runs, the same as bestOf(pts, k, 20, 7): the first run at once, the rest in
// slices of about 12 ms, since all 20 together froze the page for a second on a slow phone.
let bestTimer: ReturnType<typeof setTimeout> | undefined
function computeBest() {
  clearTimeout(bestTimer)
  const rnd = mulberry32(7)
  const data = pts
  const k = p.k
  let best = lloyd(data, initPlusPlus(data, k, rnd)).inertia
  let done = 1
  bestInertia.value = best
  const slice = () => {
    const t0 = performance.now()
    for (; done < 20 && performance.now() - t0 < 12; done++) best = Math.min(best, lloyd(data, initPlusPlus(data, k, rnd)).inertia)
    bestInertia.value = best
    if (done < 20) bestTimer = setTimeout(slice, 0)
  }
  bestTimer = setTimeout(slice, 0)
}
onBeforeUnmount(() => clearTimeout(bestTimer))

function freshStart() {
  centres = p.init === 'plusplus' ? initPlusPlus(pts, p.k, rnd) : initRandom(pts, p.k, rnd)
  prevCentres = Float64Array.from(centres)
  trails = Array.from({ length: p.k }, (_, j) => [centres[2 * j]!, centres[2 * j + 1]!])
  const inertia = assign(pts, centres, labels)
  run.value = {
    start: run.value.start + 1,
    iteration: 0,
    inertia,
    converged: false,
  }
  history.value = [inertia]
  acc = 0
  holdLeft = 0
  anim = 1
  invalidate()
}

function rebuild() {
  pts = makeData(p.data as Dataset, p.n, 1)
  labels = new Int32Array(pts.length / 2)
  rnd = mulberry32(11)
  run.value = { start: 0, iteration: 0, inertia: NaN, converged: false }
  tally.value = { starts: 0, best: 0 }
  computeBest()
  freshStart()
}

/** One Lloyd iteration: move the centres to their clusters' means, then reassign. */
function lloydStep() {
  if (run.value.converged) return
  prevCentres = Float64Array.from(centres)
  update(pts, labels, centres)
  const before = Int32Array.from(labels)
  const inertia = assign(pts, centres, labels)
  let changed = false
  for (let i = 0; i < labels.length; i++)
    if (labels[i] !== before[i]) {
      changed = true
      break
    }
  for (let j = 0; j < p.k; j++) {
    const tr = trails[j]!
    tr.push(centres[2 * j]!, centres[2 * j + 1]!)
    if (tr.length > 2 * MAX_TRACE) tr.splice(0, 2)
  }
  const converged = !changed
  run.value = {
    ...run.value,
    iteration: run.value.iteration + 1,
    inertia,
    converged,
  }
  history.value = [...history.value, inertia]
  anim = 0
  if (converged) {
    holdLeft = HOLD
    const found = inertia <= bestInertia.value * 1.001
    tally.value = {
      starts: tally.value.starts + 1,
      best: tally.value.best + (found ? 1 : 0),
    }
  }
  invalidate()
}

function step(dt: number) {
  anim = Math.min(1, anim + dt * p.rate * 2.5)
  if (run.value.converged) {
    holdLeft -= dt
    if (holdLeft <= 0) freshStart()
    return
  }
  acc += dt * p.rate
  if (acc >= 1) {
    acc -= 1
    lloydStep()
  }
}

function hue(j: number, light: number, alpha = 1) {
  return `hsl(${HUES[j % HUES.length]} 70% ${light}% / ${alpha})`
}

const vor = document.createElement('canvas')

let vorKey = ''
function renderRegions(
  cols: number,
  rows: number,
  w: number,
  h: number,
  s: number,
  cx: (j: number) => number,
  cy: (j: number) => number,
  dark: boolean,
) {
  vor.width = cols
  vor.height = rows
  const g = vor.getContext('2d')!
  const img = g.createImageData(cols, rows)
  const tint = dark ? TINT_DARK : TINT_LIGHT
  // Plain numbers for the inner loop: no reactive reads per pixel.
  const k = p.k
  const ccx = Float64Array.from({ length: k }, (_, j) => cx(j))
  const ccy = Float64Array.from({ length: k }, (_, j) => cy(j))
  for (let yy = 0; yy < rows; yy++)
    for (let xx = 0; xx < cols; xx++) {
      const wx = ((xx + 0.5) / cols) * w
      const wy = ((yy + 0.5) / rows) * h
      const x = (wx - w / 2) / s
      const y = -(wy - h / 2) / s
      let best = 0
      let bd = Infinity
      for (let j = 0; j < k; j++) {
        const d = (x - ccx[j]!) ** 2 + (y - ccy[j]!) ** 2
        if (d < bd) {
          bd = d
          best = j
        }
      }
      const [r, gg, b] = tint[best % tint.length]!
      const o = 4 * (yy * cols + xx)
      img.data[o] = r
      img.data[o + 1] = gg
      img.data[o + 2] = b
      img.data[o + 3] = 255
    }
  g.putImageData(img, 0, 0)
}
function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const s = Math.min(w, h) * 0.47
  const X = (x: number) => w / 2 + x * s
  const Y = (y: number) => h / 2 - y * s
  // Centres, gliding from their previous spot.
  const e = anim < 1 ? 0.5 - 0.5 * Math.cos(Math.PI * anim) : 1
  const cx = (j: number) => prevCentres[2 * j]! + (centres[2 * j]! - prevCentres[2 * j]!) * e
  const cy = (j: number) => prevCentres[2 * j + 1]! + (centres[2 * j + 1]! - prevCentres[2 * j + 1]!) * e

  // Nearest-centre regions, faintly tinted; recomputed only when a centre moves.
  const cols = Math.max(2, Math.min(VOR, Math.round(w / 2)))
  const rows = Math.max(2, Math.round((cols * h) / w))
  const key = `${cols}x${rows}|${col.dark}|${Array.from({ length: p.k }, (_, j) => `${cx(j).toFixed(4)},${cy(j).toFixed(4)}`).join(';')}`
  if (key !== vorKey) {
    vorKey = key
    renderRegions(cols, rows, w, h, s, cx, cy, col.dark)
  }
  c.imageSmoothingEnabled = true
  c.drawImage(vor, 0, 0, w, h)
  const l = col.dark ? 62 : 42
  const n = pts.length / 2
  const r = n > 1500 ? 1.2 : 1.8
  // One path and one colour per cluster, rather than a colour string per point.
  let groups = p.k
  for (let i = 0; i < n; i++) groups = Math.max(groups, labels[i]! + 1)
  for (let j = 0; j < groups; j++) {
    c.beginPath()
    for (let i = 0; i < n; i++) if (labels[i] === j) c.rect(X(pts[2 * i]!) - r, Y(pts[2 * i + 1]!) - r, 2 * r, 2 * r)
    c.fillStyle = hue(j, l)
    c.fill()
  }
  // Centre trails and markers.
  for (let j = 0; j < p.k; j++) {
    const tr = trails[j] ?? []
    c.strokeStyle = col.fg
    c.globalAlpha = 0.5
    c.lineWidth = 1.2
    c.beginPath()
    for (let q = 0; q < tr.length; q += 2) {
      if (q === 0) c.moveTo(X(tr[0]!), Y(tr[1]!))
      else c.lineTo(X(tr[q]!), Y(tr[q + 1]!))
    }
    c.stroke()
    c.globalAlpha = 1
    const x = X(cx(j))
    const y = Y(cy(j))
    c.strokeStyle = col.bg
    c.lineWidth = 6
    c.beginPath()
    c.moveTo(x - 8, y - 8)
    c.lineTo(x + 8, y + 8)
    c.moveTo(x + 8, y - 8)
    c.lineTo(x - 8, y + 8)
    c.stroke()
    c.strokeStyle = hue(j, col.dark ? 70 : 35)
    c.lineWidth = 3
    c.stroke()
  }
  if (run.value.converged) {
    c.fillStyle = col.fg
    c.font = '13px system-ui, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'top'
    const found = run.value.inertia <= bestInertia.value * 1.001
    c.fillText(found ? 'converged: the best clustering found' : 'converged, but to a local minimum', w / 2, 8)
  }
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

const TINT_DARK = HUES.map((hh) => hslToRgb(hh / 360, 0.35, 0.14))
const TINT_LIGHT = HUES.map((hh) => hslToRgb(hh / 360, 0.45, 0.93))

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function onDown(e: PointerEvent) {
  // Drop a small clump of new points where clicked.
  const rect = canvas.value!.getBoundingClientRect()
  const s = Math.min(rect.width, rect.height) * 0.47
  const x = (e.clientX - rect.left - rect.width / 2) / s
  const y = -(e.clientY - rect.top - rect.height / 2) / s
  const add = 25
  const np = new Float64Array(pts.length + 2 * add)
  np.set(pts)
  for (let i = 0; i < add; i++) {
    np[pts.length + 2 * i] = x + 0.05 * gaussian(rnd)
    np[pts.length + 2 * i + 1] = y + 0.05 * gaussian(rnd)
  }
  pts = np
  labels = new Int32Array(pts.length / 2)
  computeBest()
  const inertia = assign(pts, centres, labels)
  run.value = { ...run.value, inertia, converged: false }
  invalidate()
}

watch(() => [p.data, p.n, p.k], rebuild)
watch(
  () => p.init,
  () => {
    tally.value = { starts: 0, best: 0 }
    freshStart()
  },
)
rebuild()

function reset() {
  resetParams()
  rebuild()
}

const plotSeries = computed<PlotSeries[]>(() => {
  const hs = history.value
  return [
    {
      label: 'inertia this run',
      color: 0,
      length: Math.max(2, hs.length),
      at: (i) => hs[i] ?? NaN,
    },
  ]
})
const plotRefs = computed(() => (Number.isFinite(bestInertia.value) ? [{ y: bestInertia.value, label: 'best of 20 k-means++ runs' }] : []))
const plotVersion = computed(() => history.value.length + run.value.start * 1000)
const gap = computed(() => (run.value.inertia / bestInertia.value - 1) * 100)
const datasetLabels: Record<Dataset, string> = {
  blobs: 'Five blobs',
  uneven: 'Uneven sizes',
  stretched: 'Long stripes',
  moons: 'Two moons',
  uniform: 'No clusters (uniform)',
}
const initLabels: Record<Init, string> = {
  random: 'Random points',
  plusplus: 'k-means++',
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="k-means clustering"
    lede="Give it a number k and a cloud of points, and k-means finds k groups by repeating two steps: give each point to its nearest centre, then move each centre to the middle of its points. It always settles, but not always on the best answer."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main kmeans"
      role="img"
      :aria-label="`${p.k} clusters of ${pts.length / 2} points; inertia ${run.inertia.toFixed(2)}.`"
      @pointerdown="onDown"
    />
    <LinePlot
      :series="plotSeries"
      :version="plotVersion"
      title="Inertia (sum of squared distances to the centre) at each iteration"
      :y-min="0"
      :ref-lines="plotRefs"
      :height="100"
    />

    <template #readouts>
      <span>start <b>{{ run.start }}</b>, iteration <b>{{ run.iteration }}</b></span>
      <span>inertia <b>{{ run.inertia.toFixed(3) }}</b> (best known {{ bestInertia.toFixed(3) }})</span>
      <span v-if="run.converged && gap > 0.1"><b>local minimum</b>, {{ gap.toFixed(1) }}% worse than the best</span>
      <span v-else-if="run.converged"><b>best clustering found</b></span>
      <span v-else>still moving</span>
      <span v-if="tally.starts">found the best in <b>{{ tally.best }} of {{ tally.starts }}</b> starts</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.data" label="Data" :options="kmeansSpecs.data.options" :labels="datasetLabels" />
      <RangeControl v-model="p.n" label="Points" :spec="kmeansSpecs.n" />
      <RangeControl v-model="p.k" label="Clusters k" :spec="kmeansSpecs.k" />
      <ChoiceControl v-model="p.init" label="Starting centres" :options="kmeansSpecs.init.options" :labels="initLabels" />
      <RangeControl v-model="p.rate" label="Iterations per second" :spec="kmeansSpecs.rate" />
      <div class="buttons">
        <button type="button" class="btn" @click="lloydStep">One iteration</button>
        <button type="button" class="btn" @click="freshStart">New start</button>
      </div>
    </template>

    <template #explainer>
      <p>
        k-means looks for <TexMath expr="k" /> centres <TexMath expr="c_j" /> that make the <b>inertia</b>, the total squared distance from
        each point to its own centre,
      </p>
      <TexMath display expr="J = \sum_i \min_j \lVert x_i - c_j \rVert^2," />
      <p>
        as small as possible. Lloyd's algorithm (1957) alternates two moves, and neither can raise <TexMath expr="J" />: giving every point
        to its nearest centre, and moving every centre to the mean of its points. So it always stops, usually within a few dozen iterations.
        The coloured regions are the cells of points nearest each centre; the boundaries between them are always straight lines.
      </p>
      <p>
        Where it stops depends on where it starts. Finding the true minimum is NP-hard, and a bad start leaves two centres sharing one
        cluster while another is split. <b>k-means++</b> (Arthur and Vassilvitskii, 2007) picks the first centre at random and each next one
        with probability proportional to its squared distance from the centres already chosen, which spreads them out and is guaranteed to
        land within a factor <TexMath expr="O(\log k)" /> of the best on average. In practice one also runs several starts and keeps the
        best.
      </p>
      <p>
        k-means assumes clusters that are round and similar in size; long, uneven or curved ones defeat it however it is started. Click the
        picture to drop extra points. The tests check that the inertia never rises, that a converged run is a fixed point, that k-means++
        finds the five blobs far more often than random starts, that the best inertia falls with
        <TexMath expr="k" />, and the <TexMath expr="k = 1" /> case.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.kmeans {
  aspect-ratio: 4 / 3;
  max-height: 560px;
  cursor: copy;
}
.buttons {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
</style>
