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
import { useCanvasColors, useTheme } from '@/composables/useTheme'
import { DIVERGING_DARK, DIVERGING_LIGHT, buildLut } from '@/lib/colormap'
import { contour, field, fieldLines, potential, type Charge, type FieldLine } from '@/physics/electro'
import { VIEW_X, VIEW_Y, electroSpecs, presetCharges, type Preset } from './params'
import { experiments } from './experiments'

const CHARGE_RADIUS = 0.12
const MAX_PROBES = 8
// Equally spaced in V (plus V = 0), so even spacing on screen means a uniform field.
const LEVELS = Array.from({ length: 17 }, (_, i) => (i - 8) * 0.25)

const { values: p, resetParams } = useUrlParams(electroSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const { theme } = useTheme()
const colors = useCanvasColors(() => {
  dirty = true
  invalidate()
})
const { ctx, size } = useCanvas2D(canvas, () => {
  dirty = true
  invalidate()
})
const luts = { light: buildLut(DIVERGING_LIGHT), dark: buildLut(DIVERGING_DARK) }

let charges: Charge[] = presetCharges(p.preset)
let lines: FieldLine[] = []
let dirty = true
let potImage: HTMLCanvasElement | null = null
let contours: number[][] = []
let grid = { nx: 0, ny: 0, cell: 1 }

/** Test charges (charge/mass = 1) released from rest; they don't push on the fixed charges. */
interface Probe {
  x: number
  y: number
  vx: number
  vy: number
  e0: number
  trail: number[]
  done: '' | 'absorbed' | 'escaped'
}
const probes: Probe[] = []
const probeInfo = ref({ count: 0, drift: Number.NaN, speed: 0 })
const pointer = ref<{ x: number; y: number } | null>(null)
const version = ref(0)

// World ↔ screen: the box ±VIEW_X × ±VIEW_Y fills the canvas, keeping squares square.
function view() {
  const { width: w, height: h } = size
  const s = Math.min(w / (2 * VIEW_X), h / (2 * VIEW_Y))
  return { s, cx: w / 2, cy: h / 2, hx: w / (2 * s), hy: h / (2 * s) }
}

function rebuild() {
  const { width: w, height: h } = size
  if (w < 10 || h < 10) return
  const v = view()
  lines = fieldLines(charges, {
    perCharge: p.lines,
    step: 0.03,
    maxLength: 40,
    radius: CHARGE_RADIUS,
    bounds: { x0: -v.hx - 1, y0: -v.hy - 1, x1: v.hx + 1, y1: v.hy + 1 },
  })
  // Potential on a coarse grid: the coloured map and the contour lines both come from it.
  const cell = 4
  const nx = Math.ceil(w / cell) + 1
  const ny = Math.ceil(h / cell) + 1
  const values = new Float64Array(nx * ny)
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = (i * cell - v.cx) / v.s
      const y = (j * cell - v.cy) / v.s
      values[j * nx + i] = Math.max(-50, Math.min(50, potential(charges, x, y)))
    }
  }
  grid = { nx, ny, cell }
  contours = LEVELS.map((level) => contour(values, nx, ny, level))
  const img = document.createElement('canvas')
  img.width = nx
  img.height = ny
  const g = img.getContext('2d')!
  const data = g.createImageData(nx, ny)
  const words = new Uint32Array(data.data.buffer)
  const lut = luts[theme.value]
  for (let k = 0; k < values.length; k++) {
    // tanh squashes the 1/r spikes so the colour shows the sign and rough size everywhere.
    const t = 0.5 + 0.5 * Math.tanh(values[k]! / 1.2)
    words[k] = lut[Math.min(255, Math.max(0, Math.round(t * 255)))]!
  }
  g.putImageData(data, 0, 0)
  potImage = img
  dirty = false
}

function restart() {
  charges = presetCharges(p.preset)
  probes.length = 0
  probeInfo.value = { count: 0, drift: Number.NaN, speed: 0 }
  dirty = true
  invalidate()
}

function addProbe(x: number, y: number) {
  if (probes.length >= MAX_PROBES) probes.shift()
  probes.push({ x, y, vx: 0, vy: 0, e0: potential(charges, x, y), trail: [x, y], done: '' })
  running.value = true
}

function step(dt: number) {
  const v = view()
  const remaining = dt * p.speed
  for (const pr of probes) {
    if (pr.done) continue
    let t = 0
    let [ax, ay] = field(charges, pr.x, pr.y)
    let guard = 0
    while (t < remaining && guard++ < 20000) {
      // Shorter steps where the charge is fast or the field is strong, so energy stays put.
      const speed = Math.hypot(pr.vx, pr.vy)
      const acc = Math.hypot(ax, ay)
      const h = Math.min(remaining - t, 0.004, 0.004 / (speed + 1e-9), 0.02 / Math.sqrt(acc + 1e-9))
      // Velocity Verlet.
      pr.vx += 0.5 * h * ax
      pr.vy += 0.5 * h * ay
      pr.x += h * pr.vx
      pr.y += h * pr.vy
      ;[ax, ay] = field(charges, pr.x, pr.y)
      pr.vx += 0.5 * h * ax
      pr.vy += 0.5 * h * ay
      t += h
      if (charges.some((c) => Math.hypot(pr.x - c.x, pr.y - c.y) < CHARGE_RADIUS * 0.8)) {
        pr.done = 'absorbed'
        break
      }
      if (Math.abs(pr.x) > v.hx * 3 || Math.abs(pr.y) > v.hy * 3) {
        pr.done = 'escaped'
        break
      }
    }
    const last = pr.trail.length
    if (Math.hypot(pr.x - pr.trail[last - 2]!, pr.y - pr.trail[last - 1]!) > 0.02) pr.trail.push(pr.x, pr.y)
    if (pr.trail.length > 4000) pr.trail.splice(0, pr.trail.length - 4000)
  }
  const live = probes.filter((q) => !q.done)
  const first = live[live.length - 1] ?? probes[probes.length - 1]
  probeInfo.value = {
    count: live.length,
    drift: first ? Math.abs(0.5 * (first.vx ** 2 + first.vy ** 2) + potential(charges, first.x, first.y) - first.e0) / Math.max(Math.abs(first.e0), 0.1) : Number.NaN,
    speed: first ? Math.hypot(first.vx, first.vy) : 0,
  }
  version.value++
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  if (dirty) rebuild()
  const v = view()
  const X = (x: number) => v.cx + x * v.s
  const Y = (y: number) => v.cy + y * v.s
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (p.potential && potImage) {
    c.imageSmoothingEnabled = true
    c.globalAlpha = 0.85
    c.drawImage(potImage, 0, 0, (grid.nx - 1) * grid.cell + grid.cell, (grid.ny - 1) * grid.cell + grid.cell)
    c.globalAlpha = 1
  }
  if (p.equipotentials) {
    c.strokeStyle = col.fg
    c.globalAlpha = 0.45
    c.lineWidth = 1
    c.setLineDash([3, 3])
    c.beginPath()
    for (const seg of contours) {
      for (let k = 0; k < seg.length; k += 4) {
        c.moveTo(seg[k]! * grid.cell, seg[k + 1]! * grid.cell)
        c.lineTo(seg[k + 2]! * grid.cell, seg[k + 3]! * grid.cell)
      }
    }
    c.stroke()
    c.setLineDash([])
    c.globalAlpha = 1
  }
  // Field lines, with an arrowhead halfway along each showing the direction of E.
  c.strokeStyle = col.fg
  c.fillStyle = col.fg
  c.lineWidth = 1.2
  for (const l of lines) {
    const pts = l.points
    c.beginPath()
    for (let k = 0; k < pts.length; k += 2) c[k ? 'lineTo' : 'moveTo'](X(pts[k]!), Y(pts[k + 1]!))
    c.stroke()
    const n = pts.length / 2
    if (n < 8) continue
    const m = Math.floor(n / 2) * 2
    const [ex, ey] = field(charges, pts[m]!, pts[m + 1]!)
    const a = Math.atan2(ey, ex)
    const ax = X(pts[m]!)
    const ay = Y(pts[m + 1]!)
    c.beginPath()
    c.moveTo(ax + 5 * Math.cos(a), ay + 5 * Math.sin(a))
    c.lineTo(ax + 4 * Math.cos(a + 2.5), ay + 4 * Math.sin(a + 2.5))
    c.lineTo(ax + 4 * Math.cos(a - 2.5), ay + 4 * Math.sin(a - 2.5))
    c.fill()
  }
  // Test charges and their paths.
  for (const pr of probes) {
    c.strokeStyle = col.series[2]
    c.lineWidth = 2
    c.beginPath()
    for (let k = 0; k < pr.trail.length; k += 2) c[k ? 'lineTo' : 'moveTo'](X(pr.trail[k]!), Y(pr.trail[k + 1]!))
    c.stroke()
    if (pr.done !== 'absorbed') {
      c.fillStyle = col.series[2]
      c.beginPath()
      c.arc(X(pr.x), Y(pr.y), 4, 0, 2 * Math.PI)
      c.fill()
    }
  }
  // The charges themselves.
  c.font = 'bold 14px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  charges.forEach((ch, i) => {
    const r = Math.max(7, Math.min(13, 9 * Math.sqrt(Math.abs(ch.q))))
    if (focused.value && i === selected.value % charges.length) {
      c.strokeStyle = col.accent
      c.lineWidth = 3
      c.beginPath()
      c.arc(X(ch.x), Y(ch.y), r + 5, 0, 2 * Math.PI)
      c.stroke()
    }
    c.fillStyle = ch.q > 0 ? '#d4553a' : '#2f7fc1'
    c.beginPath()
    c.arc(X(ch.x), Y(ch.y), r, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#fff'
    c.fillText(ch.q > 0 ? '+' : '−', X(ch.x), Y(ch.y) + 1)
  })
  c.textAlign = 'left'
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Drag a charge to move it; click anywhere else to release a test charge there.
let drag: { index: number; id: number; moved: boolean } | null = null
let downAt: { x: number; y: number; id: number } | null = null
function toWorld(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const v = view()
  return { x: (e.clientX - rect.left - v.cx) / v.s, y: (e.clientY - rect.top - v.cy) / v.s }
}
function onDown(e: PointerEvent) {
  const w = toWorld(e)
  const v = view()
  const hit = charges.findIndex((c) => Math.hypot(c.x - w.x, c.y - w.y) * v.s < 18)
  if (hit >= 0) {
    drag = { index: hit, id: e.pointerId, moved: false }
    canvas.value?.setPointerCapture(e.pointerId)
  } else {
    downAt = { ...w, id: e.pointerId }
  }
}
function onMove(e: PointerEvent) {
  const w = toWorld(e)
  pointer.value = w
  if (drag && e.pointerId === drag.id) {
    const v = view()
    const c = charges[drag.index]!
    c.x = Math.max(-v.hx + 0.2, Math.min(v.hx - 0.2, w.x))
    c.y = Math.max(-v.hy + 0.2, Math.min(v.hy - 0.2, w.y))
    drag.moved = true
    probes.length = 0
    dirty = true
  }
  invalidate()
}
function onUp(e: PointerEvent) {
  if (drag && e.pointerId === drag.id) {
    drag = null
    return
  }
  if (downAt && e.pointerId === downAt.id) {
    const w = toWorld(e)
    if (Math.hypot(w.x - downAt.x, w.y - downAt.y) * view().s < 8) addProbe(downAt.x, downAt.y)
    downAt = null
    invalidate()
  }
}

// Keyboard: arrows move the selected charge, N picks the next one, Enter releases a test charge
// just to its right.
const selected = ref(0)
const focused = ref(false)
function onKey(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'n' || e.key === 'N') {
    e.preventDefault()
    selected.value = (selected.value + 1) % charges.length
    invalidate()
    return
  }
  const c = charges[selected.value % charges.length]
  if (!c) return
  if (e.key === 'Enter') {
    e.preventDefault()
    addProbe(c.x + 0.5, c.y - 0.3)
    return
  }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  if (!d) return
  e.preventDefault()
  const v = view()
  const step = e.shiftKey ? 0.5 : 0.1
  c.x = Math.max(-v.hx + 0.2, Math.min(v.hx - 0.2, c.x + d[0]! * step))
  c.y = Math.max(-v.hy + 0.2, Math.min(v.hy - 0.2, c.y + d[1]! * step))
  probes.length = 0
  dirty = true
  invalidate()
}

watch(() => p.preset, () => {
  selected.value = 0
  restart()
})
watch(() => [p.lines], () => {
  dirty = true
  invalidate()
})
watch(() => [p.potential, p.equipotentials], () => invalidate())

function reset() {
  resetParams()
  restart()
}

function clearProbes() {
  probes.length = 0
  probeInfo.value = { count: 0, drift: Number.NaN, speed: 0 }
  invalidate()
}

const atPointer = computed(() => {
  void version.value
  const q = pointer.value
  if (!q) return null
  const [ex, ey] = field(charges, q.x, q.y)
  return { E: Math.hypot(ex, ey), V: potential(charges, q.x, q.y) }
})

const presetLabels: Record<Preset, string> = {
  dipole: 'Dipole (+1, −1)',
  like: 'Like charges (+1, +1)',
  unequal: 'Unequal (+2, −1)',
  quadrupole: 'Quadrupole',
  capacitor: 'Parallel plates',
}
const netCharge = computed(() => {
  void version.value
  return presetCharges(p.preset).reduce((s, c) => s + c.q, 0)
})
function sci(x: number): string {
  if (!Number.isFinite(x)) return '…'
  return x === 0 ? '0' : x.toExponential(1)
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Electric fields and equipotentials"
    lede="Field lines, equipotentials and the potential of fixed point charges. Drag a charge to move it and the whole picture redraws; click anywhere else to release a small test charge and watch the force move it."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main electro"
      role="img"
      tabindex="0"
      :aria-label="`Field lines and equipotentials of a ${presetLabels[p.preset]} arrangement, with ${probeInfo.count} moving test charges. Focus and use the arrow keys to move a charge, N to pick the next charge, Enter to release a test charge.`"
      @keydown="onKey"
      @focus="(focused = true), invalidate()"
      @blur="(focused = false), invalidate()"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="drag = null"
      @pointerleave="pointer = null"
    />

    <template #readouts>
      <span>{{ presetLabels[p.preset] }}, net charge <b>{{ netCharge.toFixed(1) }}</b></span>
      <span v-if="atPointer">at the pointer: |E| = <b>{{ atPointer.E.toFixed(3) }}</b>, V = <b>{{ atPointer.V.toFixed(3) }}</b></span>
      <span v-else>point at the picture to read E and V</span>
      <span v-if="probeInfo.count || probes.length">
        test charge: speed <b>{{ probeInfo.speed.toFixed(2) }}</b>, energy change <b>{{ sci(probeInfo.drift) }}</b>
      </span>
      <span>{{ lines.length }} field lines</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.preset" label="Charges" :options="electroSpecs.preset.options" :labels="presetLabels" />
      <RangeControl v-model="p.lines" label="Field lines per unit charge" :spec="electroSpecs.lines" />
      <ToggleControl v-model="p.potential" label="Colour by potential V" />
      <ToggleControl v-model="p.equipotentials" label="Equipotential lines" />
      <RangeControl v-model="p.speed" label="Test charge speed" :spec="electroSpecs.speed" />
      <button type="button" class="btn" :disabled="!probes.length" @click="clearProbes">Clear test charges</button>
    </template>

    <template #explainer>
      <p>Each fixed charge <TexMath expr="q_i" /> at <TexMath expr="\mathbf r_i" /> contributes, by Coulomb's law (in units where the constant is 1),</p>
      <TexMath display expr="\mathbf E(\mathbf r) = \sum_i q_i\,\frac{\mathbf r - \mathbf r_i}{|\mathbf r - \mathbf r_i|^3}, \qquad V(\mathbf r) = \sum_i \frac{q_i}{|\mathbf r - \mathbf r_i|}, \qquad \mathbf E = -\nabla V." />
      <p>
        Fields simply add. <em>Field lines</em> follow the direction of <TexMath expr="\mathbf E" /> from
        positive to negative charges; here they are traced with RK4 steps of fixed length, starting evenly
        around each charge, with a number of lines proportional to the charge. Where lines bunch up the
        field is strong. <em>Equipotentials</em> (dashed) are curves of constant
        <TexMath expr="V" />, found with marching squares on a grid. They always cross field lines at right
        angles, because no work is done moving along them. Red is positive potential and blue negative.
      </p>
      <h3>Test charges</h3>
      <p>
        A clicked test charge starts at rest and obeys <TexMath expr="\ddot{\mathbf r} = \mathbf E" /> (charge
        and mass 1, too small to disturb the fixed charges), integrated with velocity Verlet and steps that
        shrink near the charges. Its energy <TexMath expr="\tfrac12 v^2 + V" /> is conserved, and the
        readout shows how well. Note that it does <em>not</em> follow a field line: the line gives the
        direction of the force, not of the motion, so a charge with any speed swings wide of it.
      </p>
      <h3>Gauss's law</h3>
      <p>
        The flux of <TexMath expr="\mathbf E" /> out of any closed surface is <TexMath expr="4\pi" /> times the
        charge inside, so lines start and end only on charges. With +2 and −1, only half of the lines from
        the +2 can end on the −1 and the rest escape: far away the pair looks like a single charge of +1.
      </p>
      <p>
        The tests check Coulomb's law and <TexMath expr="\mathbf E = -\nabla V" />, Gauss's law on spheres by
        quadrature, the dipole's <TexMath expr="1/r^3" /> fall-off, that traced lines point along
        <TexMath expr="\mathbf E" /> and land on the opposite charge, and the marching-squares contours.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.electro {
  aspect-ratio: 4 / 3;
  max-height: 640px;
  touch-action: none;
  cursor: crosshair;
}
@media (max-width: 600px) {
  .electro {
    aspect-ratio: 3 / 4;
  }
}
</style>
