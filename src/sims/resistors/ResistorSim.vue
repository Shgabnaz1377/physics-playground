<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { createGrid, INFINITE_GRID, solve } from '@/physics/resistors'
import { resistorSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(resistorSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const clampIdx = (v: number) => Math.max(0, Math.min(p.n - 1, Math.round(v)))
const A = computed(() => ({ x: clampIdx(p.ax), y: clampIdx(p.ay) }))
const B = computed(() => ({ x: clampIdx(p.bx), y: clampIdx(p.by) }))
const grid = computed(() => createGrid(p.n, p.cut, p.seed))
const sol = computed(() => solve(grid.value, A.value.y * p.n + A.value.x, B.value.y * p.n + B.value.x))
watch(sol, () => invalidate())

let phase = 0
function step(dt: number) {
  phase += dt
}

function geometry(w: number, h: number) {
  const s = Math.min((w - 40) / (p.n - 1), (h - 40) / (p.n - 1))
  const ox = (w - s * (p.n - 1)) / 2
  const oy = (h - s * (p.n - 1)) / 2
  return { s, ox, oy }
}

const LEVELS = 8
let layer: HTMLCanvasElement | null = null
let layerKey = ''
let flow: Path2D[] = []
let solVersion = 0
watch(sol, () => solVersion++)

/**
 * The parts that only change with the solution: the background, the wash of voltage and the
 * resistors, drawn once into a layer, and the paths of the current, grouped by strength.
 */
function buildScene(w: number, h: number, s: number, ox: number, oy: number) {
  const col = colors.value
  layer ??= document.createElement('canvas')
  layer.width = Math.round(w * size.dpr)
  layer.height = Math.round(h * size.dpr)
  const lc = layer.getContext('2d')!
  lc.setTransform(size.dpr, 0, 0, size.dpr, 0, 0)
  lc.fillStyle = col.bg
  lc.fillRect(0, 0, w, h)
  const n = p.n
  const g = grid.value
  const { V, R } = sol.value
  const top = Number.isFinite(R) ? R : 1
  // Node voltages as a wash of colour: warm near A, cool near B, grey where cut off.
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = V[y * n + x]!
      if (Number.isNaN(v)) lc.fillStyle = col.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'
      else {
        // Diverging: red towards A's voltage, blue towards B's, plain halfway.
        const f = Math.max(0, Math.min(1, v / top)) * 2 - 1
        lc.fillStyle = f >= 0 ? `rgba(224, 80, 60, ${0.45 * f})` : `rgba(60, 120, 224, ${-0.45 * f})`
      }
      lc.fillRect(ox + (x - 0.5) * s, oy + (y - 0.5) * s, s, s)
    }
  // The resistors, then the current through them as dashes flowing from high voltage to low.
  // The largest current through any one resistor, for the scale of the dashes.
  let Imax = 1e-12
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x
      if (x < n - 1 && g.h[y * (n - 1) + x]) Imax = Math.max(Imax, Math.abs(V[i]! - V[i + 1]!) || 0)
      if (y < n - 1 && g.v[y * n + x]) Imax = Math.max(Imax, Math.abs(V[i]! - V[i + n]!) || 0)
    }
  const base = new Path2D()
  flow = Array.from({ length: LEVELS }, () => new Path2D())
  const bond = (i: number, j: number, x1: number, y1: number, x2: number, y2: number) => {
    base.moveTo(ox + x1 * s, oy + y1 * s)
    base.lineTo(ox + x2 * s, oy + y2 * s)
    const I = V[i]! - V[j]!
    // Leave the faintest currents out, so the main paths stand out.
    if (!Number.isFinite(I) || Math.abs(I) < 0.02 * Imax) return
    const k = Math.min(LEVELS - 1, Math.floor(LEVELS * Math.sqrt(Math.abs(I) / Imax)))
    const path = flow[k]!
    if (I > 0) {
      path.moveTo(ox + x1 * s, oy + y1 * s)
      path.lineTo(ox + x2 * s, oy + y2 * s)
    } else {
      path.moveTo(ox + x2 * s, oy + y2 * s)
      path.lineTo(ox + x1 * s, oy + y1 * s)
    }
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x
      if (x < n - 1 && g.h[y * (n - 1) + x]) bond(i, i + 1, x, y, x + 1, y)
      if (y < n - 1 && g.v[y * n + x]) bond(i, i + n, x, y, x, y + 1)
    }
  lc.strokeStyle = col.muted
  lc.globalAlpha = 0.5
  lc.lineWidth = 1
  lc.stroke(base)
  lc.globalAlpha = 1
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  const { s, ox, oy } = geometry(w, h)
  const key = `${solVersion},${w},${h},${size.dpr},${col.bg},${col.muted},${col.dark}`
  if (key !== layerKey) {
    layerKey = key
    buildScene(w, h, s, ox, oy)
  }
  c.drawImage(layer!, 0, 0, w, h)
  c.strokeStyle = col.accent
  const dash = Math.max(3, s * 0.35)
  flow.forEach((path, k) => {
    const strength = (k + 0.5) / LEVELS
    c.lineWidth = 0.8 + Math.min(4, s * 0.25) * strength
    c.setLineDash([dash, dash])
    // Faster dashes for more current: speed ∝ I, with I ≈ strength² of the largest.
    c.lineDashOffset = -phase * 60 * strength * strength
    c.stroke(path)
  })
  c.setLineDash([])
  // A and B.
  for (const [pt, label, fill] of [
    [A.value, 'A', '#e0503c'],
    [B.value, 'B', '#3c78e0'],
  ] as const) {
    const X = ox + pt.x * s
    const Y = oy + pt.y * s
    c.fillStyle = fill
    c.beginPath()
    c.arc(X, Y, Math.max(6, s * 0.32), 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#fff'
    c.font = '600 11px system-ui, sans-serif'
    c.textAlign = 'center'
    c.fillText(label, X, Y + 4)
  }
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText('1 A in at A, out at B · drag A or B', 8, h - 8)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Drag A or B, whichever is nearer.
let dragging: 'A' | 'B' | null = null
function nodeAt(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const { s, ox, oy } = geometry(size.width, size.height)
  return { x: clampIdx((e.clientX - rect.left - ox) / s), y: clampIdx((e.clientY - rect.top - oy) / s) }
}
function onDown(e: PointerEvent) {
  const q = nodeAt(e)
  const dA = Math.hypot(q.x - A.value.x, q.y - A.value.y)
  const dB = Math.hypot(q.x - B.value.x, q.y - B.value.y)
  dragging = dA <= dB ? 'A' : 'B'
  canvas.value!.setPointerCapture?.(e.pointerId)
  onMove(e)
}
function onMove(e: PointerEvent) {
  if (!dragging) return
  const q = nodeAt(e)
  if (dragging === 'A') {
    p.ax = q.x
    p.ay = q.y
  } else {
    p.bx = q.x
    p.by = q.y
  }
}
function onUp() {
  dragging = null
}

function reset() {
  resetParams()
  invalidate()
}

const sep = computed(() => ({ dx: Math.abs(A.value.x - B.value.x), dy: Math.abs(A.value.y - B.value.y) }))
const infinite = computed(() => {
  const { dx, dy } = sep.value
  if (dx + dy === 1) return { label: '½ Ω', value: INFINITE_GRID.neighbour }
  if (dx === 1 && dy === 1) return { label: '2/π Ω', value: INFINITE_GRID.diagonal }
  if ((dx === 2 && dy === 0) || (dx === 0 && dy === 2)) return { label: '2 − 4/π Ω', value: INFINITE_GRID.twoAlong }
  return null
})
const direct = computed(() => {
  // Current through the resistor joining A and B, when they are neighbours and it is there.
  const { dx, dy } = sep.value
  if (dx + dy !== 1 || !Number.isFinite(sol.value.R)) return null
  const i = A.value.y * p.n + A.value.x
  const j = B.value.y * p.n + B.value.x
  const g = grid.value
  const x = Math.min(A.value.x, B.value.x)
  const y = Math.min(A.value.y, B.value.y)
  const present = dy === 0 ? g.h[y * (p.n - 1) + x] : g.v[y * p.n + x]
  return present ? sol.value.V[i]! - sol.value.V[j]! : 0
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="A grid of resistors: Kirchhoff's laws in two dimensions"
    lede="Wire up a square grid of identical 1 Ω resistors, push one amp in at one node and out at another, and see where the current goes. The resistance between two neighbours of an endless grid is exactly half an ohm."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A ${p.n} by ${p.n} grid of 1 ohm resistors with current flowing from A to B; resistance ${Number.isFinite(sol.R) ? sol.R.toFixed(4) : 'infinite'} ohms.`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />

    <template #readouts>
      <span v-if="Number.isFinite(sol.R)">resistance A to B <b>{{ sol.R.toFixed(4) }} Ω</b></span>
      <span v-else><b>A and B are not connected</b></span>
      <span v-if="infinite">endless grid {{ infinite.label }} = <b>{{ infinite.value.toFixed(4) }} Ω</b></span>
      <span v-if="direct !== null">through the resistor between them <b>{{ direct.toFixed(3) }} A</b></span>
      <span>A ({{ A.x }}, {{ A.y }}), B ({{ B.x }}, {{ B.y }})</span>
      <span>{{ Math.round(p.cut * 100) }}% of resistors removed</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.n" label="Grid size" :spec="resistorSpecs.n" />
      <RangeControl v-model="p.cut" label="Share removed" :spec="resistorSpecs.cut" :format="(v: number) => `${Math.round(v * 100)}%`" />
      <RangeControl v-model="p.seed" label="Random pattern" :spec="resistorSpecs.seed" />
    </template>

    <template #explainer>
      <p>
        Two rules settle any circuit of resistors. The current into every junction equals the current out (Kirchhoff's
        current law), and the current through each resistor is the voltage across it divided by its resistance (Ohm). For a
        grid of 1 Ω resistors that makes each node's voltage the average of its neighbours', except where current is fed in
        or taken out:
      </p>
      <TexMath display expr="\sum_{j \sim i} (V_i - V_j) = I_i ." />
      <p>
        That is the discrete Laplace equation, solved here by conjugate gradients with B held at 0 V. Feeding in one amp, the
        voltage at A is the resistance between A and B. The dashes show the current flowing from high voltage to low, faster
        and thicker where there is more of it; the faintest currents are left out. The wash of colour is the voltage, red
        near A and blue near B.
      </p>
      <p>
        On an endless grid the answers between close neighbours are known exactly. By symmetry, a current fed in at one node
        spreads equally in four directions, a quarter of an amp through each resistor; taking it out at the next node adds
        another quarter, so the resistor between them carries half an amp and the resistance is ½ Ω. Diagonal neighbours give
        2/π and two steps apart 2 − 4/π. A finite grid has fewer paths round, so its values are a touch higher; far apart, the
        resistance grows like the logarithm of the distance.
      </p>
      <p>
        Removing resistors at random can only raise the resistance; close to half removed, the grid stops connecting across, a
        bond-percolation threshold. The tests check small circuits by hand, the endless-grid values, current conservation at
        every node, the power I²R and the effect of cutting.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(340px, 42vw, 540px);
  display: block;
  border-radius: 8px;
  touch-action: none;
}
</style>
