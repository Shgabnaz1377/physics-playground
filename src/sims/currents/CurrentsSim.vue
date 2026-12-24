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
import { hexToRgb } from '@/lib/colormap'
import { ampere, enclosed, field, fieldLine, piercings, solenoid, type Conductor } from '@/physics/biot'
import { currentsSpecs, type Scene } from './params'
import { experiments } from './experiments'

/** Loop radius. */
const R = 1.2
/** Half-width of the view in x. */
const HALF_W = 5
const HEAT_COLS = 140
const PLOT_N = 161

const { values: p, resetParams } = useUrlParams(currentsSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => {
  heatKey = ''
  invalidate()
})
const { ctx, size } = useCanvas2D(canvas, () => {
  heatKey = ''
  rebuildLines()
  invalidate()
})

/** Draggable wire positions (only the wire scenes use them). */
const wires = ref<[number, number][]>([
  [-0.6, 0],
  [0.6, 0],
])
const probe = ref<[number, number]>([0, 0.4])
const loopCentre = ref<[number, number]>([0, 0])

function resetPositions() {
  const half = Math.max(0.3, (p.spacing * R) / 2)
  wires.value = p.scene === 'wire' ? [[0, 0]] : [
    [-half, 0],
    [half, 0],
  ]
  probe.value = p.scene === 'solenoid' || p.scene === 'helmholtz' || p.scene === 'loop' ? [0, 0.3] : [0, 1.4]
  loopCentre.value = p.scene === 'wire' ? [0, 0] : p.scene === 'two-wires' ? [wires.value[0]![0], 0] : [0, R]
}

const conductors = computed<Conductor[]>(() => {
  const I = p.I
  const I2 = p.opposite ? -I : I
  switch (p.scene as Scene) {
    case 'wire':
      return [{ kind: 'wire', x: wires.value[0]![0], y: wires.value[0]![1], I }]
    case 'two-wires':
      return [
        { kind: 'wire', x: wires.value[0]![0], y: wires.value[0]![1], I },
        { kind: 'wire', x: wires.value[1]![0], y: wires.value[1]![1], I: I2 },
      ]
    case 'loop':
      return [{ kind: 'loop', cx: 0, cy: 0, R, I }]
    case 'helmholtz': {
      const d = p.spacing * R
      return [
        { kind: 'loop', cx: -d / 2, cy: 0, R, I },
        { kind: 'loop', cx: d / 2, cy: 0, R, I: I2 },
      ]
    }
    case 'solenoid':
      return solenoid(p.turns, R, p.length * R, I)
  }
  return []
})

function view() {
  const { width: w, height: h } = size
  const s = w / (2 * HALF_W)
  const halfH = h / (2 * s)
  return { w, h, s, halfH, X: (x: number) => w / 2 + x * s, Y: (y: number) => h / 2 - y * s }
}

// --- Field lines, recomputed when the conductors change.
let lines: number[][] = []
function rebuildLines() {
  const { halfH } = view()
  if (!Number.isFinite(halfH) || halfH <= 0) return
  const cs = conductors.value
  const box: [number, number, number, number] = [-HALF_W - 0.5, HALF_W + 0.5, -halfH - 0.5, halfH + 0.5]
  const seeds: [number, number][] = []
  if (p.scene === 'wire' || p.scene === 'two-wires') {
    for (const [wx, wy] of wires.value) for (let k = 1; k <= 7; k++) seeds.push([wx, wy + 0.18 * k ** 1.35])
    if (p.scene === 'two-wires') for (let k = 1; k <= 6; k++) seeds.push([0.5 * (wires.value[0]![0] + wires.value[1]![0]), -0.35 * k])
  } else {
    // Seeds across the middle of the coils, through which every line threads.
    const n = 11
    for (let k = 1; k < n; k++) seeds.push([0, -R + (2 * R * k) / n])
    if (p.opposite && p.scene === 'helmholtz') for (let k = 1; k < n; k++) seeds.push([(-p.spacing * R) / 2 - 0.4, -R + (2 * R * k) / n])
  }
  lines = seeds.map(([x, y]) => fieldLine(cs, x, y, box, 0.03, 1500))
}

// --- |B| backdrop on a log scale.
let heatKey = ''
const heat = document.createElement('canvas')
function renderHeat() {
  const { w, h, halfH } = view()
  const key = `${JSON.stringify(conductors.value)}|${w}x${h}|${colors.value.bg}`
  if (key === heatKey || w < 2) return
  heatKey = key
  const cols = HEAT_COLS
  const rows = Math.max(2, Math.round((cols * h) / w))
  heat.width = cols
  heat.height = rows
  const g = heat.getContext('2d')!
  const img = g.createImageData(cols, rows)
  const cs = conductors.value
  const b: [number, number] = [0, 0]
  const mags = new Float64Array(cols * rows)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      field(cs, -HALF_W + ((i + 0.5) / cols) * 2 * HALF_W, halfH - ((j + 0.5) / rows) * 2 * halfH, b)
      mags[j * cols + i] = Math.log10(Math.hypot(b[0], b[1]) + 1e-9)
    }
  // Scale against a typical value: the field of the current at one loop radius.
  const ref = Math.log10(Math.abs(p.I) / (2 * Math.PI * R) + 1e-9)
  const bg = hexToRgb(colors.value.bg)
  const fg = hexToRgb(colors.value.series[1])
  for (let k = 0; k < mags.length; k++) {
    const t = Math.max(0, Math.min(1, (mags[k]! - ref + 1.6) / 2.8)) * 0.5
    img.data[4 * k] = bg[0] + (fg[0] - bg[0]) * t
    img.data[4 * k + 1] = bg[1] + (fg[1] - bg[1]) * t
    img.data[4 * k + 2] = bg[2] + (fg[2] - bg[2]) * t
    img.data[4 * k + 3] = 255
  }
  g.putImageData(img, 0, 0)
}

let flow = 0
function step(dt: number) {
  flow += dt * 18 * Math.sign(p.I || 1)
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { w, h, X, Y, s } = view()
  if (w < 2) return
  renderHeat()
  c.imageSmoothingEnabled = true
  c.drawImage(heat, 0, 0, w, h)

  // Field lines, with dashes drifting along B.
  c.strokeStyle = col.accent
  c.lineWidth = 1.4
  c.setLineDash([7, 6])
  c.lineDashOffset = -flow
  for (const l of lines) {
    c.beginPath()
    for (let i = 0; i < l.length; i += 2) {
      if (i === 0) c.moveTo(X(l[0]!), Y(l[1]!))
      else c.lineTo(X(l[i]!), Y(l[i + 1]!))
    }
    c.stroke()
  }
  c.setLineDash([])

  // Loops, seen edge-on: a thin ellipse joining the two crossings.
  for (const cd of conductors.value) {
    if (cd.kind !== 'loop') continue
    c.strokeStyle = col.muted
    c.lineWidth = 1
    c.beginPath()
    c.ellipse(X(cd.cx), Y(cd.cy), Math.max(3, 0.12 * cd.R * s), cd.R * s, 0, 0, 2 * Math.PI)
    c.stroke()
  }
  // Where the currents cross the plane: ⊙ out of it, ⊗ into it.
  const rad = Math.max(6, Math.min(11, s * 0.13))
  for (const pc of piercings(conductors.value)) {
    const x = X(pc.x)
    const y = Y(pc.y)
    c.fillStyle = col.bg
    c.strokeStyle = col.fg
    c.lineWidth = 1.6
    c.beginPath()
    c.arc(x, y, rad, 0, 2 * Math.PI)
    c.fill()
    c.stroke()
    c.fillStyle = col.fg
    if (pc.I > 0) {
      c.beginPath()
      c.arc(x, y, rad * 0.28, 0, 2 * Math.PI)
      c.fill()
    } else if (pc.I < 0) {
      c.beginPath()
      const q = rad * 0.55
      c.moveTo(x - q, y - q)
      c.lineTo(x + q, y + q)
      c.moveTo(x + q, y - q)
      c.lineTo(x - q, y + q)
      c.stroke()
    }
  }

  // Ampère loop.
  if (p.ampere) {
    const [ax, ay] = loopCentre.value
    c.strokeStyle = col.series[0]
    c.lineWidth = 2
    c.setLineDash([5, 4])
    c.beginPath()
    c.arc(X(ax), Y(ay), p.r * s, 0, 2 * Math.PI)
    c.stroke()
    c.setLineDash([])
    c.fillStyle = col.series[0]
    c.beginPath()
    c.arc(X(ax), Y(ay), 4, 0, 2 * Math.PI)
    c.fill()
  }

  // Probe with its field arrow.
  const [px, py] = probe.value
  const b = field(conductors.value, px, py)
  const m = Math.hypot(b[0], b[1])
  const len = Math.min(70, 18 + 30 * Math.log10(1 + (m / (Math.abs(p.I) / (2 * Math.PI * R) + 1e-9)) * 5))
  c.strokeStyle = col.fg
  c.fillStyle = col.fg
  c.lineWidth = 2
  c.beginPath()
  c.arc(X(px), Y(py), 5, 0, 2 * Math.PI)
  c.stroke()
  if (m > 1e-12) {
    const ux = b[0] / m
    const uy = -b[1] / m
    const x1 = X(px) + ux * len
    const y1 = Y(py) + uy * len
    c.beginPath()
    c.moveTo(X(px), Y(py))
    c.lineTo(x1, y1)
    c.stroke()
    c.beginPath()
    c.moveTo(x1, y1)
    c.lineTo(x1 - 9 * ux + 5 * uy, y1 - 9 * uy - 5 * ux)
    c.lineTo(x1 - 9 * ux - 5 * uy, y1 - 9 * uy + 5 * ux)
    c.fill()
  }
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.textBaseline = 'top'
  c.fillText(w < 640 ? '⊙ out of the screen  ⊗ into it' : '⊙ current out of the screen   ⊗ into it   drag the probe, the dashed loop or the wires', 8, 6)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// --- Dragging.
let drag: { what: 'probe' | 'loop' | 'wire'; i: number; dx: number; dy: number } | null = null
function toWorld(e: PointerEvent): [number, number] {
  const rect = canvas.value!.getBoundingClientRect()
  const s = rect.width / (2 * HALF_W)
  return [(e.clientX - rect.left - rect.width / 2) / s, -(e.clientY - rect.top - rect.height / 2) / s]
}
function onDown(e: PointerEvent) {
  const [x, y] = toWorld(e)
  const rect = canvas.value!.getBoundingClientRect()
  const tol = 22 / (rect.width / (2 * HALF_W))
  const near = (a: [number, number]) => Math.hypot(a[0] - x, a[1] - y) < tol
  if (p.scene === 'wire' || p.scene === 'two-wires') {
    const i = wires.value.findIndex(near)
    if (i >= 0) drag = { what: 'wire', i, dx: wires.value[i]![0] - x, dy: wires.value[i]![1] - y }
  }
  if (!drag && p.ampere) {
    const [ax, ay] = loopCentre.value
    const d = Math.hypot(ax - x, ay - y)
    if (d < tol || Math.abs(d - p.r) < tol) drag = { what: 'loop', i: 0, dx: ax - x, dy: ay - y }
  }
  if (!drag) drag = { what: 'probe', i: 0, dx: 0, dy: 0 }
  ;(e.target as Element).setPointerCapture?.(e.pointerId)
  onMove(e)
}
function onMove(e: PointerEvent) {
  if (!drag) return
  const [x, y] = toWorld(e)
  const nx = Math.max(-HALF_W, Math.min(HALF_W, x + drag.dx))
  const ny = Math.max(-HALF_W, Math.min(HALF_W, y + drag.dy))
  if (drag.what === 'probe') probe.value = [nx, ny]
  else if (drag.what === 'loop') loopCentre.value = [nx, ny]
  else {
    const ws = wires.value.slice()
    ws[drag.i] = [nx, ny]
    wires.value = ws
  }
  invalidate()
}
function onUp() {
  drag = null
}

watch(
  () => [p.scene, p.spacing],
  () => {
    resetPositions()
  },
)
watch(conductors, () => {
  rebuildLines()
  invalidate()
})
watch(() => [p.ampere, p.r], () => invalidate())
resetPositions()
rebuildLines()

function reset() {
  resetParams()
  resetPositions()
}

// --- Readouts.
const probeB = computed(() => {
  const b = field(conductors.value, probe.value[0], probe.value[1])
  return { bx: b[0], by: b[1], m: Math.hypot(b[0], b[1]) }
})
const amp = computed(() => {
  if (!p.ampere) return null
  const [ax, ay] = loopCentre.value
  return { integral: ampere(conductors.value, ax, ay, p.r, 720), inside: enclosed(conductors.value, ax, ay, p.r) }
})
/** The textbook value to compare with at the centre. */
const theory = computed<{ label: string; value: number; measured: number }>(() => {
  const I = p.I
  switch (p.scene as Scene) {
    case 'loop':
      return { label: 'centre: μ0I/2R', value: I / (2 * R), measured: field(conductors.value, 0, 0)[0] }
    case 'helmholtz':
      return p.opposite
        ? { label: 'centre (cancels)', value: 0, measured: field(conductors.value, 0, 0)[0] }
        : { label: 'centre, Helmholtz: (4/5)³ᐟ² μ0I/R', value: (0.8 ** 1.5 * I) / R, measured: field(conductors.value, 0, 0)[0] }
    case 'solenoid': {
      // A finite current sheet: n turns per length over a length N/n, so the centre sees
      // μ0 n I cos θ, with θ the half-angle the solenoid's end subtends.
      const n = (p.turns - 1) / (p.length * R)
      const half = p.turns / n / 2
      return { label: 'centre: μ0nI cos θ', value: (n * I * half) / Math.hypot(half, R), measured: field(conductors.value, 0, 0)[0] }
    }
    default: {
      const [wx, wy] = wires.value[0]!
      const r = Math.hypot(probe.value[0] - wx, probe.value[1] - wy)
      return { label: 'one wire at the probe: μ0I/2πr', value: Math.abs(I) / (2 * Math.PI * r), measured: probeB.value.m }
    }
  }
})

/** Force per length between the two wires; positive attracts (parallel currents). */
const force = computed(() => {
  const [a, b] = wires.value
  if (!a || !b) return 0
  const d = Math.hypot(a[0] - b[0], a[1] - b[1])
  return (p.I * (p.opposite ? -p.I : p.I)) / (2 * Math.PI * d)
})

const axial = computed(() => p.scene !== 'wire' && p.scene !== 'two-wires')
const plotData = computed(() => {
  const cs = conductors.value
  const b: [number, number] = [0, 0]
  return Float64Array.from({ length: PLOT_N }, (_, i) => {
    const x = -HALF_W + (2 * HALF_W * i) / (PLOT_N - 1)
    if (axial.value) return field(cs, x, 0, b)[0]
    field(cs, x, probe.value[1], b)
    return Math.hypot(b[0], b[1])
  })
})
const plotVersion = ref(0)
watch(plotData, () => plotVersion.value++)
const plotSeries = computed<PlotSeries[]>(() => [
  {
    label: axial.value ? 'Bx along the axis' : `|B| along y = ${probe.value[1].toFixed(2)} (the probe's height)`,
    color: 0,
    length: PLOT_N,
    at: (i) => plotData.value[i]!,
  },
])
const plotRefs = computed(() => (axial.value && !(p.scene === 'helmholtz' && p.opposite) ? [{ y: theory.value.value, label: 'theory' }] : []))
const plotRange = computed(() => {
  let lo = 0
  let hi = 0
  for (const v of plotData.value) {
    if (!Number.isFinite(v)) continue
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  const cap = axial.value ? Infinity : (3 * Math.abs(p.I)) / (2 * Math.PI * 0.3)
  return [Math.max(lo, -cap) * 1.1, Math.min(hi, cap) * 1.1 || 1] as const
})

const sceneLabels: Record<Scene, string> = {
  wire: 'One wire',
  'two-wires': 'Two wires',
  loop: 'A loop',
  helmholtz: 'Two coils (Helmholtz)',
  solenoid: 'Solenoid',
}
const f3 = (x: number) => (Number.isFinite(x) ? (Math.abs(x) < 5e-4 ? '0.000' : x.toFixed(3)) : '–')
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Magnetic fields of currents"
    lede="Every current wraps itself in a magnetic field. Add the fields of straight wires, a loop, a pair of coils and a whole solenoid, and check Ampère's law with a loop you can drag anywhere."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main currents"
      role="img"
      :aria-label="`${sceneLabels[p.scene]}: field lines of the magnetic field; at the probe |B| = ${f3(probeB.m)}.`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
    <LinePlot :series="plotSeries" :version="plotVersion" :title="axial ? 'Field along the axis, x from −5 to 5' : 'Field strength across the picture, x from −5 to 5'" :y-min="plotRange[0]" :y-max="plotRange[1]" :ref-lines="plotRefs" :height="110" />

    <template #readouts>
      <span>probe: |B| = <b>{{ f3(probeB.m) }}</b> (Bx {{ f3(probeB.bx) }}, By {{ f3(probeB.by) }})</span>
      <span v-if="p.scene !== 'two-wires'">{{ theory.label }}: <b>{{ f3(theory.measured) }}</b> computed, {{ f3(theory.value) }} formula</span>
      <span v-else>force between the wires μ0I₁I₂/2πd = <b>{{ f3(Math.abs(force)) }}</b> per unit length, {{ force > 0 ? 'attracting' : force < 0 ? 'repelling' : 'none' }}</span>
      <span v-if="amp">Ampère: ∮B·dl = <b>{{ f3(amp.integral) }}</b>, μ0 × current inside = <b>{{ f3(amp.inside) }}</b></span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.scene" label="Currents" :options="currentsSpecs.scene.options" :labels="sceneLabels" />
      <RangeControl v-model="p.I" label="Current I" :spec="currentsSpecs.I" />
      <ToggleControl v-if="p.scene === 'two-wires' || p.scene === 'helmholtz'" v-model="p.opposite" label="Second one carries the opposite current" />
      <RangeControl v-if="p.scene === 'two-wires' || p.scene === 'helmholtz'" v-model="p.spacing" :label="p.scene === 'helmholtz' ? 'Coil spacing' : 'Wire spacing'" unit="R" :spec="currentsSpecs.spacing" />
      <template v-if="p.scene === 'solenoid'">
        <RangeControl v-model="p.turns" label="Turns" :spec="currentsSpecs.turns" />
        <RangeControl v-model="p.length" label="Length" unit="R" :spec="currentsSpecs.length" />
      </template>
      <ToggleControl v-model="p.ampere" label="Ampère loop" />
      <RangeControl v-if="p.ampere" v-model="p.r" label="Ampère loop radius" :spec="currentsSpecs.r" />
    </template>

    <template #explainer>
      <p>
        A steady current <TexMath expr="I" /> along a short piece of wire <TexMath expr="d\mathbf{l}" /> adds to the magnetic
        field at distance <TexMath expr="\mathbf{r}" /> (Biot–Savart law)
      </p>
      <TexMath display expr="d\mathbf{B} = \frac{\mu_0 I}{4\pi}\,\frac{d\mathbf{l}\times\hat{\mathbf{r}}}{r^2}." />
      <p>
        For a long straight wire this sums to <TexMath expr="B = \mu_0 I/2\pi r" />, in circles around it. For a circular loop
        it sums to complete elliptic integrals, computed here exactly. The picture is a cut through the loops along their
        axis, so each loop shows up as two crossings: current out of the screen at the top (⊙) and back in at the bottom
        (⊗). Units have <TexMath expr="\mu_0 = 1" /> and loop radius <TexMath expr="R = 1.2" />.
      </p>
      <p>
        <b>Ampère's law</b> says the field's circulation around any closed curve counts only the current passing through it:
      </p>
      <TexMath display expr="\oint \mathbf{B}\cdot d\mathbf{l} = \mu_0 I_\text{enclosed}." />
      <p>
        Two coils one radius apart (<b>Helmholtz coils</b>) cancel the curvature of each other's field, leaving the centre uniform
        to fourth order; reverse one and the field vanishes at the centre and grows linearly away from it, the field of a
        magneto-optical trap. A long <b>solenoid</b> has <TexMath expr="B = \mu_0 n I" /> inside (times <TexMath expr="\cos\theta" />, the half-angle its ends subtend, for a short one) and almost nothing outside.
      </p>
      <p>
        The tests check the elliptic integrals, the wire and on-axis loop formulas, the loop field against a direct
        Biot–Savart sum over 4000 pieces, zero divergence, the fourth-order flatness of Helmholtz coils, the solenoid's
        <TexMath expr="\mu_0 nI" /> inside, half at the ends and near zero outside, Ampère's law for several circles, and
        circular field lines around a wire.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.currents {
  aspect-ratio: 16 / 9;
  max-height: 560px;
  touch-action: none;
  cursor: crosshair;
}
@media (max-width: 600px) {
  .currents {
    aspect-ratio: 1 / 1;
  }
}
</style>
