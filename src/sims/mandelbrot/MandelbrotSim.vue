<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { buildLut, packRgba } from '@/lib/colormap'
import { julia, mandelbrot, orbit, period } from '@/physics/mandelbrot'
import { mandelSpecs } from './params'
import { experiments } from './experiments'
import { MANDEL_DARK, MANDEL_LIGHT } from './colors'

/** Width of the view at zoom 0, in the complex plane. */
const SPAN = 3.4
const LUT = 512

const { values: p, resetParams } = useUrlParams(mandelSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const mainCanvas = ref<HTMLCanvasElement | null>(null)
const juliaCanvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => {
  mainR.recolour()
  juliaR.recolour()
})
const lutDark = buildLut(MANDEL_DARK, LUT)
const lutLight = buildLut(MANDEL_LIGHT, LUT)

/**
 * Renders an escape-time picture a little at a time: a coarse pass with 4 × 4
 * blocks, then every pixel, row by row, within a time budget per frame.
 */
class Progressive {
  W = 0
  H = 0
  vals = new Float32Array(0)
  img: ImageData | null = null
  off = document.createElement('canvas')
  pass = 0
  row = 0
  done = false
  constructor(public fn: (px: number, py: number) => number) {}
  reset(W: number, H: number) {
    if (W !== this.W || H !== this.H) {
      this.W = W
      this.H = H
      this.vals = new Float32Array(W * H)
      this.img = new ImageData(W, H)
      this.off.width = W
      this.off.height = H
    }
    this.pass = 0
    this.row = 0
    this.done = false
  }
  work(budgetMs: number) {
    if (this.done || !this.img) return false
    const t0 = performance.now()
    const { W, H, vals } = this
    while (performance.now() - t0 < budgetMs) {
      if (this.pass === 0) {
        const y = this.row
        for (let x = 0; x < W; x += 4) {
          const v = this.fn(x + 2, y + 2)
          for (let dy = 0; dy < 4 && y + dy < H; dy++) for (let dx = 0; dx < 4 && x + dx < W; dx++) vals[(y + dy) * W + x + dx] = v
        }
        this.row += 4
        if (this.row >= H) {
          this.pass = 1
          this.row = 0
        }
      } else {
        const y = this.row
        for (let x = 0; x < W; x++) vals[y * W + x] = this.fn(x + 0.5, y + 0.5)
        this.row++
        if (this.row >= H) {
          this.done = true
          break
        }
      }
    }
    this.recolour()
    return true
  }
  recolour() {
    if (!this.img) return
    const px = new Uint32Array(this.img.data.buffer)
    const dark = colors.value.dark
    const lut = dark ? lutDark : lutLight
    const inside = dark ? packRgba(6, 7, 10) : packRgba(24, 22, 30)
    const { vals } = this
    const k = 8
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i]!
      px[i] = v < 0 ? inside : lut[Math.floor(Math.sqrt(v) * k * 4) % LUT]!
    }
    this.off.getContext('2d')!.putImageData(this.img, 0, 0)
  }
}

// ---- Views ----
const main = useCanvas2D(mainCanvas, () => restartMain())
const side = useCanvas2D(juliaCanvas, () => restartJulia())
const res = () => Math.min(window.devicePixelRatio || 1, 1.5)
/** Complex units per backing pixel of the main view. */
const unit = () => SPAN / 2 ** p.z / (main.size.width * res())
const mainR: Progressive = new Progressive((px: number, py: number): number => {
  const u = unit()
  return mandelbrot(p.x + (px - mainR.W / 2) * u, p.y - (py - mainR.H / 2) * u, p.iter)
})
const JULIA_SPAN = 3.2
const juliaR: Progressive = new Progressive((px: number, py: number): number => {
  const u = JULIA_SPAN / juliaR.W
  return julia((px - juliaR.W / 2) * u, -(py - juliaR.H / 2) * u, p.cr, p.ci, Math.min(p.iter, 600))
})

function restartMain() {
  mainR.reset(Math.max(1, Math.round(main.size.width * res())), Math.max(1, Math.round(main.size.height * res())))
  invalidate()
}
function restartJulia() {
  juliaR.reset(Math.max(1, Math.round(side.size.width * res())), Math.max(1, Math.round(side.size.height * res())))
  invalidate()
}

const orbitPts = computed(() => orbit(p.cr, p.ci, 60))
const cPeriod = computed(() => period(p.cr, p.ci, 4000))
const inSet = computed(() => mandelbrot(p.cr, p.ci, 2000) < 0)

let pending = false
function draw() {
  // Render a slice each frame, paused or not, until both pictures are sharp.
  mainR.work(9)
  juliaR.work(4)
  if ((!mainR.done || !juliaR.done) && !pending) {
    pending = true
    requestAnimationFrame(() => {
      pending = false
      invalidate()
    })
  }
  const c = main.ctx.value
  if (c && main.size.width > 10) {
    const { width: w, height: h } = main.size
    c.imageSmoothingEnabled = true
    c.drawImage(mainR.off, 0, 0, w, h)
    // The orbit of 0 under z² + c, and c itself.
    const scale = 1 / (unit() * res())
    const X = (x: number) => w / 2 + (x - p.x) * scale
    const Y = (y: number) => h / 2 - (y - p.y) * scale
    const col = colors.value
    c.strokeStyle = 'rgba(255,255,255,0.85)'
    c.lineWidth = 1.2
    c.beginPath()
    orbitPts.value.forEach((q, i) => (i ? c.lineTo(X(q.x), Y(q.y)) : c.moveTo(X(q.x), Y(q.y))))
    c.stroke()
    c.fillStyle = '#fff'
    for (const q of orbitPts.value.slice(1, 40)) {
      c.beginPath()
      c.arc(X(q.x), Y(q.y), 2, 0, 2 * Math.PI)
      c.fill()
    }
    c.strokeStyle = col.accent
    c.lineWidth = 2.5
    c.beginPath()
    c.arc(X(p.cr), Y(p.ci), 6, 0, 2 * Math.PI)
    c.stroke()
  }
  const j = side.ctx.value
  if (j && side.size.width > 10) {
    j.imageSmoothingEnabled = true
    j.drawImage(juliaR.off, 0, 0, side.size.width, side.size.height)
    j.fillStyle = colors.value.dark ? 'rgba(255,255,255,0.9)' : 'rgba(20,20,30,0.85)'
    j.font = '12px system-ui, sans-serif'
    j.textAlign = 'left'
    j.fillText(`Julia set, c = ${p.cr.toFixed(3)} ${p.ci < 0 ? '−' : '+'} ${Math.abs(p.ci).toFixed(3)}i`, 8, 16)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { draw })

watch(() => [p.x, p.y, p.z, p.iter], restartMain)
watch(() => [p.cr, p.ci, p.iter], restartJulia)

// ---- Pan, zoom and pick ----
let down: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null
const roundTo = (v: number) => {
  // Keep about three significant pixels' worth of digits.
  const d = Math.max(3, Math.ceil(-Math.log10(unit())) + 2)
  return Number(v.toFixed(Math.min(15, d)))
}
function complexAt(e: { clientX: number; clientY: number }) {
  const r = mainCanvas.value!.getBoundingClientRect()
  const u = unit() * res()
  return { x: p.x + (e.clientX - r.left - r.width / 2) * u, y: p.y - (e.clientY - r.top - r.height / 2) * u }
}
function onDown(e: PointerEvent) {
  down = { x: e.clientX, y: e.clientY, cx: p.x, cy: p.y, moved: false }
  mainCanvas.value!.setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (!down) return
  const dx = e.clientX - down.x
  const dy = e.clientY - down.y
  if (!down.moved && Math.hypot(dx, dy) < 5) return
  down.moved = true
  const u = unit() * res()
  p.x = roundTo(Math.min(mandelSpecs.x.max, Math.max(mandelSpecs.x.min, down.cx - dx * u)))
  p.y = roundTo(Math.min(mandelSpecs.y.max, Math.max(mandelSpecs.y.min, down.cy + dy * u)))
}
function onUp(e: PointerEvent) {
  if (down && !down.moved) {
    const q = complexAt(e)
    p.cr = Number(q.x.toFixed(6))
    p.ci = Number(q.y.toFixed(6))
    invalidate()
  }
  down = null
}
function zoomBy(f: number, at?: { clientX: number; clientY: number }) {
  const before = at ? complexAt(at) : { x: p.x, y: p.y }
  const z = Math.min(mandelSpecs.z.max, Math.max(0, p.z + Math.log2(f)))
  const k = 2 ** (p.z - z)
  // Keep the point under the cursor fixed.
  p.x = roundTo(before.x + (p.x - before.x) * k)
  p.y = roundTo(before.y + (p.y - before.y) * k)
  p.z = Math.round(z * 100) / 100
}
function onWheel(e: WheelEvent) {
  e.preventDefault()
  zoomBy(1.25 ** (-e.deltaY / 100), e)
}
onBeforeUnmount(() => (down = null))

function reset() {
  resetParams()
}
function wholeSet() {
  p.x = mandelSpecs.x.default
  p.y = mandelSpecs.y.default
  p.z = 0
}
const magnification = computed(() => {
  const m = 2 ** p.z
  return m < 1e4 ? m.toFixed(m < 10 ? 1 : 0) : m.toExponential(1)
})
const progress = computed(() => {
  void fps.value
  return mainR.done ? 'finished' : mainR.pass === 0 ? 'rough pass' : `${Math.round((100 * mainR.row) / Math.max(1, mainR.H))}% sharp`
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="The Mandelbrot set and Julia sets"
    lede="Square a complex number, add c, repeat. For some c the numbers stay small forever; the set of those c is the Mandelbrot set. Zoom into its edge for endless detail, and click anywhere to see that c's Julia set."
    :fps="fps"
    @reset="reset"
  >
    <div class="views">
      <canvas
        ref="mainCanvas"
        class="main panel"
        role="img"
        :aria-label="`The Mandelbrot set centred on ${p.x} ${p.y < 0 ? '−' : '+'} ${Math.abs(p.y)}i at ${magnification} times. Drag to pan, scroll to zoom, click to choose c.`"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
        @wheel="onWheel"
      />
      <canvas ref="juliaCanvas" class="panel julia" role="img" :aria-label="`Julia set for c = ${p.cr} ${p.ci < 0 ? '−' : '+'} ${Math.abs(p.ci)}i.`" />
    </div>

    <template #readouts>
      <span>centre <b>{{ p.x.toPrecision(8) }} {{ p.y < 0 ? '−' : '+' }} {{ Math.abs(p.y).toPrecision(8) }}i</b></span>
      <span>magnified <b>{{ magnification }}×</b>, {{ progress }}</span>
      <span>c = <b>{{ p.cr.toFixed(4) }} {{ p.ci < 0 ? '−' : '+' }} {{ Math.abs(p.ci).toFixed(4) }}i</b>:
        <template v-if="cPeriod > 0">in the set, orbit of 0 settles on a <b>{{ cPeriod === 1 ? 'fixed point' : `${cPeriod}-cycle` }}</b></template>
        <template v-else-if="inSet">in the set (orbit of 0 stays bounded)</template>
        <template v-else>outside the set: the orbit of 0 escapes, so the Julia set is dust</template>
      </span>
    </template>

    <template #controls>
      <div class="buttons">
        <button type="button" class="btn" @click="zoomBy(2)">Zoom in</button>
        <button type="button" class="btn" @click="zoomBy(0.5)">Zoom out</button>
        <button type="button" class="btn" @click="wholeSet">Whole set</button>
      </div>
      <RangeControl v-model="p.z" label="Magnification" unit="log₂" :spec="mandelSpecs.z" :hint="`${magnification}×; drag to pan, scroll to zoom`" />
      <RangeControl v-model="p.iter" label="Maximum iterations" :spec="mandelSpecs.iter" hint="more shows finer detail near the edge, slower" />
      <RangeControl v-model="p.cr" label="c, real part" :spec="mandelSpecs.cr" />
      <RangeControl v-model="p.ci" label="c, imaginary part" :spec="mandelSpecs.ci" />
    </template>

    <template #explainer>
      <p>
        Take a complex number <TexMath expr="c" /> and iterate <TexMath expr="z \mapsto z^2 + c" /> from <TexMath expr="z = 0" />.
        Either the values grow without limit or they don't. The <b>Mandelbrot set</b> <TexMath expr="M" /> is the set of
        <TexMath expr="c" /> for which they don't. Once <TexMath expr="|z| > 2" /> escape is certain, so each point needs only a
        finite test; points outside are coloured by how many steps they took to pass a large radius, smoothed as
        <TexMath expr="n + 1 - \log_2 \log |z|" />.
      </p>
      <p>
        The big cardioid holds the <TexMath expr="c" /> whose orbit settles on a fixed point; the disc to its left, a 2-cycle; each
        bulb has its own period, and the orbit drawn in white shows it. Along the real axis this is the logistic map in disguise:
        <TexMath expr="x \mapsto r x(1-x)" /> becomes <TexMath expr="z^2 + c" /> with <TexMath expr="c = r/2 - r^2/4" />, so its
        period-doubling cascade runs from the cardioid along the spike to <TexMath expr="c = -2" /> (<TexMath expr="r = 4" />).
      </p>
      <h3>Julia sets</h3>
      <p>
        Fix <TexMath expr="c" /> instead and ask which starting points <TexMath expr="z_0" /> stay bounded: the boundary of that set
        is the <b>Julia set</b> <TexMath expr="J_c" />, shown on the right. Fatou and Julia proved in 1919 that it is connected when
        the orbit of 0 stays bounded and shatters into dust when it escapes. So <TexMath expr="M" /> is also the map of which Julia
        sets are in one piece. Near the edge of <TexMath expr="M" />, the set looks like the Julia set of the
        <TexMath expr="c" /> you are near.
      </p>
      <p>
        The picture is drawn in two passes, rough then sharp, a few rows per frame so the page never freezes. The tests check
        known members and non-members, the cardioid and disc shortcut against plain iteration, the periods of the main bulbs and
        the rabbit, the link to the logistic map's period doubling, the circle Julia set for <TexMath expr="c = 0" />, and the
        area, about 1.506.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.views {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 0.6rem;
}
.panel {
  width: 100%;
  height: clamp(280px, 38vw, 520px);
  display: block;
  border-radius: 8px;
  touch-action: none;
  cursor: crosshair;
}
.julia {
  cursor: default;
}
.buttons {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}
@media (max-width: 720px) {
  .views {
    grid-template-columns: minmax(0, 1fr);
  }
  .julia {
    height: 240px;
  }
}
</style>
