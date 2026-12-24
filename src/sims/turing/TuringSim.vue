<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors, useTheme } from '@/composables/useTheme'
import { buildLut, lutIndex } from '@/lib/colormap'
import { mulberry32 } from '@/lib/random'
import {
  DIFFUSION,
  PRESETS,
  countSpots,
  coverage,
  createField,
  growthRate,
  seed,
  seedRandom,
  step as advance,
  uniformStates,
  type Field,
  type PresetName,
} from '@/physics/grayscott'
import { turingSpecs } from './params'
import { experiments } from './experiments'
import { TURING_DARK, TURING_LIGHT } from './colors'

const V_MAX = 0.42
/** Parameter-map ranges: k across, F up. */
const K_LO = 0.04
const K_HI = 0.07
const F_LO = 0
const F_HI = 0.08
/** Where each preset's name sits beside its dot, so the names don't collide. */
const LABEL_AT: Record<PresetName, [number, number, CanvasTextAlign]> = {
  spots: [0, -9, 'center'],
  coral: [7, 4, 'left'],
  maze: [7, 12, 'left'],
  holes: [-7, -3, 'right'],
  chaos: [-7, 4, 'right'],
  waves: [7, 4, 'left'],
}

const { values: p, resetParams } = useUrlParams(turingSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const mapCanvas = ref<HTMLCanvasElement | null>(null)
const { theme } = useTheme()

let field: Field = createField(p.size)
let scratch: Field = createField(p.size)
let rnd = mulberry32(7)
const time = ref(0)
const stats = ref({ coverage: 0, spots: 0 })
let frames = 0
let image: ImageData | null = null
let pixels: Uint32Array | null = null
let ctx: CanvasRenderingContext2D | null = null
const lutDark = buildLut(TURING_DARK)
const lutLight = buildLut(TURING_LIGHT)

function restart() {
  const n = p.size
  field = createField(n)
  scratch = createField(n)
  rnd = mulberry32(7)
  time.value = 0
  if (p.start === 'flat' && uniformStates(p.F, p.k).length > 1) {
    const st = uniformStates(p.F, p.k)[1]!
    for (let i = 0; i < n * n; i++) {
      field.u[i] = st.u + 0.002 * (rnd() - 0.5)
      field.v[i] = st.v + 0.002 * (rnd() - 0.5)
    }
  } else seedRandom(field, Math.max(2, Math.round((n * n) / 9000)), 5, rnd)
  if (canvas.value) {
    canvas.value.width = n
    canvas.value.height = n
    image = new ImageData(n, n)
    pixels = new Uint32Array(image.data.buffer)
  }
  measure()
  invalidate()
}

function measure() {
  stats.value = { coverage: coverage(field), spots: countSpots(field) }
}

function step() {
  // Run the requested steps, but stop early if a big dish would take more than ~12 ms of the frame.
  const rates = { F: p.F, k: p.k, ...DIFFUSION }
  const t0 = performance.now()
  let done = 0
  while (done < p.speed && (done === 0 || performance.now() - t0 < 12)) {
    const chunk = Math.min(4, p.speed - done)
    advance(field, scratch, rates, chunk)
    done += chunk
  }
  time.value += done
  if (++frames % 20 === 0) measure()
}

function draw() {
  if (ctx && image && pixels) {
    const lut = theme.value === 'dark' ? lutDark : lutLight
    const v = field.v
    for (let i = 0; i < pixels.length; i++) pixels[i] = lut[lutIndex(v[i]!, 0, V_MAX)]!
    ctx.putImageData(image, 0, 0)
  }
  drawMap()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// ---- Painting catalyst with the pointer ----
let painting = false
let last: { x: number; y: number } | null = null
function toGrid(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  return { x: ((e.clientX - r.left) / r.width) * p.size, y: ((e.clientY - r.top) / r.height) * p.size }
}
function paintTo(pt: { x: number; y: number }) {
  const from = last ?? pt
  const steps = Math.max(1, Math.ceil(Math.hypot(pt.x - from.x, pt.y - from.y) / 2))
  for (let s = 1; s <= steps; s++)
    seed(field, Math.round(from.x + ((pt.x - from.x) * s) / steps), Math.round(from.y + ((pt.y - from.y) * s) / steps), 3, rnd, 0.1)
  last = pt
  invalidate()
}
function onDown(e: PointerEvent) {
  painting = true
  last = null
  canvas.value!.setPointerCapture(e.pointerId)
  paintTo(toGrid(e))
}
function onMove(e: PointerEvent) {
  if (painting) paintTo(toGrid(e))
}
function onUp() {
  painting = false
  last = null
  measure()
}

// ---- The (k, F) parameter map ----
const colors = useCanvasColors(() => {
  turingMask = null
  invalidate()
})
const { ctx: mapCtx, size: mapSize } = useCanvas2D(mapCanvas, () => {
  turingMask = null
  invalidate()
})
/** Where the flat mixed state is Turing-unstable, rendered once per size and theme. */
let turingMask: HTMLCanvasElement | null = null

const toMapX = (k: number) => ((k - K_LO) / (K_HI - K_LO)) * mapSize.width
const toMapY = (F: number) => (1 - (F - F_LO) / (F_HI - F_LO)) * mapSize.height

function buildMask() {
  const cols = 120
  const rows = 120
  const c = document.createElement('canvas')
  c.width = cols
  c.height = rows
  const g = c.getContext('2d')!
  const img = g.createImageData(cols, rows)
  const [r, gg, b] = colors.value.dark ? [79, 192, 168] : [31, 95, 125]
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = K_LO + ((i + 0.5) / cols) * (K_HI - K_LO)
      const F = F_HI - ((j + 0.5) / rows) * (F_HI - F_LO)
      const st = uniformStates(F, k)[1]
      let unstable = false
      if (st) {
        const rates = { F, k, ...DIFFUSION }
        if (growthRate(st, 0, rates) < 0) for (let q = 0.04; q < 1.5 && !unstable; q += 0.02) unstable = growthRate(st, q, rates) > 0
      }
      const o = 4 * (j * cols + i)
      img.data[o] = r
      img.data[o + 1] = gg
      img.data[o + 2] = b
      img.data[o + 3] = unstable ? 140 : 0
    }
  g.putImageData(img, 0, 0)
  return c
}

function drawMap() {
  const c = mapCtx.value
  if (!c || mapSize.width < 10) return
  const w = mapSize.width
  const h = mapSize.height
  const col = colors.value
  c.clearRect(0, 0, w, h)
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (!turingMask) turingMask = buildMask()
  c.imageSmoothingEnabled = true
  c.drawImage(turingMask, 0, 0, w, h)
  // Saddle-node line F = 4(F + k)²: above it, flat mixtures with catalyst exist.
  c.strokeStyle = col.muted
  c.lineWidth = 1.2
  c.beginPath()
  for (let s = 0; s <= 120; s++) {
    const F = F_LO + 0.0005 + (s / 120) * (F_HI - F_LO)
    const k = Math.sqrt(F) / 2 - F
    const x = toMapX(k)
    const y = toMapY(F)
    if (s === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  c.stroke()
  c.font = '11px system-ui, sans-serif'
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.fillText('k →', w - 30, h - 6)
  c.fillText('F ↑', 4, 12)
  c.fillStyle = col.muted
  c.fillText('catalyst dies out', w - 104, 26)
  c.fillText('only the bare dish is flat', w * 0.4, h - 8)
  for (const [name, pr] of Object.entries(PRESETS)) {
    const x = toMapX(pr.k)
    const y = toMapY(pr.F)
    const [dx, dy, align] = LABEL_AT[name as PresetName]
    c.fillStyle = name === preset.value ? col.accent : col.fg
    c.beginPath()
    c.arc(x, y, 3.5, 0, 2 * Math.PI)
    c.fill()
    c.textAlign = align
    c.fillText(pr.label, x + dx, y + dy)
  }
  const x = toMapX(p.k)
  const y = toMapY(p.F)
  c.strokeStyle = col.accent
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(x - 9, y)
  c.lineTo(x + 9, y)
  c.moveTo(x, y - 9)
  c.lineTo(x, y + 9)
  c.stroke()
}

let mapDragging = false
function mapPick(e: PointerEvent) {
  const r = mapCanvas.value!.getBoundingClientRect()
  const k = K_LO + ((e.clientX - r.left) / r.width) * (K_HI - K_LO)
  const F = F_HI - ((e.clientY - r.top) / r.height) * (F_HI - F_LO)
  p.k = Math.round(Math.min(turingSpecs.k.max, Math.max(turingSpecs.k.min, k)) * 1e4) / 1e4
  p.F = Math.round(Math.min(turingSpecs.F.max, Math.max(turingSpecs.F.min, F)) * 1e4) / 1e4
  invalidate()
}
function onMapDown(e: PointerEvent) {
  mapDragging = true
  mapCanvas.value!.setPointerCapture(e.pointerId)
  mapPick(e)
}
function onMapMove(e: PointerEvent) {
  if (mapDragging) mapPick(e)
}
function onMapUp() {
  mapDragging = false
}

// ---- Presets as a choice that tracks F and k ----
const presetOptions = [...(Object.keys(PRESETS) as PresetName[]), 'custom'] as const
type PresetChoice = (typeof presetOptions)[number]
const presetLabels = { ...Object.fromEntries(Object.entries(PRESETS).map(([n, v]) => [n, v.label])), custom: 'Your own F and k' } as Record<PresetChoice, string>
const preset = computed<PresetChoice>({
  get: () => (Object.keys(PRESETS) as PresetName[]).find((n) => Math.abs(PRESETS[n].F - p.F) < 5e-5 && Math.abs(PRESETS[n].k - p.k) < 5e-5) ?? 'custom',
  set: (n) => {
    if (n === 'custom') return
    p.F = PRESETS[n].F
    p.k = PRESETS[n].k
    restart()
  },
})

const flat = computed(() => {
  const st = uniformStates(p.F, p.k)
  if (st.length < 2) return { exists: false, turing: false, wavelength: NaN }
  const rates = { F: p.F, k: p.k, ...DIFFUSION }
  let best = -Infinity
  let qBest = 0
  for (let q = 0.01; q < 1.5; q += 0.01) {
    const g = growthRate(st[1]!, q, rates)
    if (g > best) {
      best = g
      qBest = q
    }
  }
  return { exists: true, turing: growthRate(st[1]!, 0, rates) < 0 && best > 0, wavelength: (2 * Math.PI) / qBest }
})

onMounted(() => {
  ctx = canvas.value!.getContext('2d')
  restart()
})
watch(() => [p.size, p.start], restart)
watch(theme, () => invalidate())
watch(
  () => [p.F, p.k],
  () => invalidate(),
)

function reset() {
  resetParams()
  restart()
}
function clearDish() {
  field = createField(p.size)
  scratch = createField(p.size)
  time.value = 0
  measure()
  invalidate()
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Turing patterns: reaction and diffusion"
    lede="Two chemicals spread at different speeds while one feeds on the other. From a few drops, spots, stripes and mazes grow with a spacing nobody put in: the mechanism Alan Turing proposed for leopard spots and zebra stripes."
    :fps="fps"
    @reset="reset"
  >
    <div class="views">
      <canvas
        ref="canvas"
        class="main dish"
        :width="p.size"
        :height="p.size"
        role="img"
        :aria-label="`Gray–Scott pattern at F = ${p.F}, k = ${p.k}: catalyst covers ${(stats.coverage * 100).toFixed(0)} % of the dish in ${stats.spots} pieces. Drag to add catalyst.`"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
      />
      <div class="side">
        <canvas
          ref="mapCanvas"
          class="map"
          role="img"
          :aria-label="`Map of feed rate F against kill rate k; the current point is F = ${p.F}, k = ${p.k}. Click to choose.`"
          @pointerdown="onMapDown"
          @pointermove="onMapMove"
          @pointerup="onMapUp"
          @pointercancel="onMapUp"
        />
        <p class="caption">
          Click the map to pick F and k. The curve is where a flat mixture with catalyst first exists; the shaded band is where that
          flat mixture breaks into ripples on its own.
        </p>
      </div>
    </div>

    <template #readouts>
      <span>F <b>{{ p.F.toFixed(4) }}</b>, k <b>{{ p.k.toFixed(4) }}</b></span>
      <span>time <b>{{ time.toLocaleString('en') }}</b></span>
      <span>catalyst covers <b>{{ (stats.coverage * 100).toFixed(0) }}%</b> in <b>{{ stats.spots }}</b> {{ stats.spots === 1 ? 'piece' : 'pieces' }}</span>
      <span v-if="flat.turing">flat mixture is Turing-unstable, ripples ≈ <b>{{ flat.wavelength.toFixed(1) }}</b> cells</span>
      <span v-else-if="flat.exists">a flat mixture exists and is stable</span>
      <span v-else>only the bare dish can be flat</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="preset" label="Pattern" :options="presetOptions" :labels="presetLabels" />
      <RangeControl v-model="p.F" label="Feed rate F" :spec="turingSpecs.F" />
      <RangeControl v-model="p.k" label="Kill rate k" :spec="turingSpecs.k" />
      <ChoiceControl v-model="p.start" label="Start from" :options="turingSpecs.start.options" :labels="{ seeds: 'A few drops', flat: 'Flat mixture plus noise' }" />
      <RangeControl v-model="p.size" label="Dish size" unit="cells" :spec="turingSpecs.size" />
      <RangeControl v-model="p.speed" label="Time steps per frame" :spec="turingSpecs.speed" />
      <div class="buttons">
        <button type="button" class="btn" @click="restart">Start again</button>
        <button type="button" class="btn" @click="clearDish">Empty the dish</button>
      </div>
    </template>

    <template #explainer>
      <p>
        The Gray–Scott model has a food chemical <TexMath expr="u" /> and a catalyst <TexMath expr="v" /> that eats it, two
        molecules of <TexMath expr="v" /> turning one of <TexMath expr="u" /> into a third (<TexMath expr="U + 2V \to 3V" />). Fresh
        food is fed in at rate <TexMath expr="F" />, and the catalyst is removed at rate <TexMath expr="F + k" />:
      </p>
      <TexMath
        display
        expr="\frac{\partial u}{\partial t} = D_u \nabla^2 u - u v^2 + F(1 - u),\qquad \frac{\partial v}{\partial t} = D_v \nabla^2 v + u v^2 - (F + k)\, v ."
      />
      <p>
        The food spreads twice as fast as the catalyst (<TexMath expr="D_u = 2 D_v" />). That is the whole trick. A patch of catalyst
        grows by eating, but it empties the food around it faster than food can diffuse back in, so neighbouring patches can't form
        too close. Short-range growth and long-range starvation fix a spacing, here about ten cells, set by the diffusion rates and
        not by the size of the dish.
      </p>
      <h3>Turing's instability</h3>
      <p>
        Alan Turing (1952) showed that diffusion, which usually smooths things out, can make a flat mixture unstable. Write a small
        ripple <TexMath expr="\cos(qx)\, e^{\sigma t}" /> about a uniform state. Its growth rate <TexMath expr="\sigma(q)" /> is the
        larger eigenvalue of <TexMath expr="J - q^2 \operatorname{diag}(D_u, D_v)" />, where <TexMath expr="J" /> is the reaction's
        Jacobian. In the shaded band of the map, <TexMath expr="\sigma(0) < 0" /> (the mixture is stable if kept evenly mixed) while
        <TexMath expr="\sigma(q) > 0" /> for a range of <TexMath expr="q" />: ripples of one wavelength grow. With equal diffusion rates
        that can never happen.
      </p>
      <p>
        Most of Gray–Scott's patterns, the dividing spots, mazes and coral, sit below the curve, where the only flat state is the bare
        dish. They don't grow out of small ripples: they need a finite seed. That is Pearson's 1993 catalogue, which named most of
        the patterns shown here.
      </p>
      <p>
        The grid is periodic, with explicit Euler steps of size 1. The tests check that the bare dish is a fixed point, that
        diffusion conserves food, that the flat states are zeros of the reaction and exist only above the curve, that the Turing
        point is stable at <TexMath expr="q = 0" /> and grows ripples near <TexMath expr="q = 0.5" /> (and stays stable with equal
        diffusion, in the formula and in the simulation), that spots divide and mazes fill the dish, and that a symmetric seed keeps
        its symmetry.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.views {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(200px, 280px);
  gap: 0.75rem;
  align-items: start;
}
.dish {
  width: 100%;
  aspect-ratio: 1;
  max-height: 640px;
  border-radius: 8px;
  display: block;
  touch-action: none;
  cursor: crosshair;
}
.map {
  width: 100%;
  aspect-ratio: 1;
  display: block;
  border-radius: 8px;
  border: 1px solid var(--border);
  touch-action: none;
  cursor: crosshair;
}
.caption {
  margin: 0.4rem 0 0;
  font-size: 0.8rem;
  color: var(--fg-muted);
}
.buttons {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
@media (max-width: 720px) {
  .views {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
