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
import { mulberry32 } from '@/lib/random'
import { energy, extent, meanRadius, radiusContaining, orbitalName, psi, radial, samplePoints } from '@/physics/hydrogen'
import { hydrogenSpecs } from './params'
import { experiments } from './experiments'

const HARTREE_EV = 27.211386

const { values: p, resetParams } = useUrlParams(hydrogenSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const { theme } = useTheme()
const colors = useCanvasColors(() => {
  slice = null
  invalidate()
})
const { ctx, size } = useCanvas2D(canvas, () => {
  slice = null
  invalidate()
})
const luts = { light: buildLut(DIVERGING_LIGHT), dark: buildLut(DIVERGING_DARK) }

// Keep the quantum numbers legal: 0 ≤ l < n and |m| ≤ l.
watch(
  () => [p.n, p.l, p.m],
  () => {
    if (p.l > p.n - 1) p.l = p.n - 1
    if (Math.abs(p.m) > p.l) p.m = Math.sign(p.m) * p.l
  },
  { immediate: true },
)

let points: Float32Array = new Float32Array(0)
let yaw = 0.6
let pitch = 0.35
let slice: { key: string; img: HTMLCanvasElement } | null = null

function resample() {
  points = samplePoints(p.n, p.l, p.m, p.points, mulberry32(p.n * 100 + p.l * 10 + p.m + 7))
  slice = null
  invalidate()
}

function step(dt: number) {
  if (p.spin && p.view === 'cloud') yaw += dt * 0.4
}

function layout() {
  const { width: w, height: h } = size
  if (w >= h * 1.2) {
    const side = Math.min(w * 0.34, 340)
    return { main: { x: 0, y: 0, w: w - side, h }, side: { x: w - side + 8, y: 12, w: side - 20, h: h - 24 } }
  }
  const sideH = Math.min(h * 0.32, 220)
  return { main: { x: 0, y: 0, w, h: h - sideH }, side: { x: 12, y: h - sideH + 4, w: w - 24, h: sideH - 12 } }
}

const frame = computed(() => radiusContaining(p.n, p.l, 0.96))

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  const L = layout()
  // Frame the sphere that holds 96% of the probability, so the outer lobes of large n stay in view.
  const R = frame.value
  const s = Math.min(L.main.w, L.main.h) / (2 * R)
  const cx = L.main.x + L.main.w / 2
  const cy = L.main.y + L.main.h / 2

  if (p.view === 'cloud') {
    const cyaw = Math.cos(yaw)
    const syaw = Math.sin(yaw)
    const cp = Math.cos(pitch)
    const sp = Math.sin(pitch)
    c.globalAlpha = Math.min(0.9, 0.25 + 3000 / Math.max(1, points.length / 4))
    const lut = luts[theme.value]
    for (const sign of [1, -1]) {
      c.fillStyle = lutColor(lut[sign > 0 ? 235 : 20]!)
      for (let k = 0; k < points.length; k += 4) {
        if (points[k + 3] !== sign) continue
        // Turn about z (yaw), then tilt towards the viewer (pitch); project onto the screen.
        const x = points[k]! * cyaw - points[k + 1]! * syaw
        const y = points[k]! * syaw + points[k + 1]! * cyaw
        const z = points[k + 2]!
        const sy = z * cp - y * sp
        c.fillRect(cx + x * s - 0.8, cy - sy * s - 0.8, 1.6, 1.6)
      }
    }
    c.globalAlpha = 1
    drawAxes(c, cx, cy, s * R * 0.9)
  } else {
    const key = `${p.n},${p.l},${p.m},${p.plane},${L.main.w},${L.main.h},${theme.value}`
    if (!slice || slice.key !== key) slice = { key, img: renderSlice(L.main.w, L.main.h, s) }
    c.drawImage(slice.img, L.main.x, L.main.y, L.main.w, L.main.h)
    c.fillStyle = col.muted
    c.font = '12px system-ui, sans-serif'
    c.textBaseline = 'top'
    c.fillText(`${p.plane === 'xz' ? 'x–z' : 'x–y'} plane through the nucleus: warm ψ > 0, cool ψ < 0`, L.main.x + 8, L.main.y + 6)
  }
  drawRadial(c, L.side)
}

/** CSS colour of a little-endian RGBA word from a colour LUT. */
function lutColor(w: number): string {
  return `rgb(${w & 255}, ${(w >>> 8) & 255}, ${(w >>> 16) & 255})`
}

function renderSlice(w: number, h: number, s: number): HTMLCanvasElement {
  const cell = 3
  const nx = Math.ceil(w / cell)
  const ny = Math.ceil(h / cell)
  const vals = new Float64Array(nx * ny)
  let max = 1e-300
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const u = ((i + 0.5) * cell - w / 2) / s
      const v = -((j + 0.5) * cell - h / 2) / s
      const val = p.plane === 'xz' ? psi(p.n, p.l, p.m, u, 0, v) : psi(p.n, p.l, p.m, u, v, 0)
      vals[j * nx + i] = val
      max = Math.max(max, Math.abs(val))
    }
  }
  const img = document.createElement('canvas')
  img.width = nx
  img.height = ny
  const g = img.getContext('2d')!
  const data = g.createImageData(nx, ny)
  const words = new Uint32Array(data.data.buffer)
  const lut = luts[theme.value]
  for (let k = 0; k < vals.length; k++) {
    // Square-root compression so that faint outer lobes still show; the sign picks red or blue.
    const v = vals[k]! / max
    const t = 0.5 - 0.5 * Math.sign(v) * Math.sqrt(Math.abs(v))
    words[k] = lut[Math.min(255, Math.max(0, Math.round((1 - t) * 255)))]!
  }
  g.putImageData(data, 0, 0)
  return img
}

function drawAxes(c: CanvasRenderingContext2D, cx: number, cy: number, len: number) {
  const col = colors.value
  const cyaw = Math.cos(yaw)
  const syaw = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const proj = (x: number, y: number, z: number): [number, number] => {
    const X = x * cyaw - y * syaw
    const Y = x * syaw + y * cyaw
    return [cx + X * len, cy - (z * cp - Y * sp) * len]
  }
  c.strokeStyle = col.muted
  c.fillStyle = col.muted
  c.lineWidth = 1
  c.font = '12px system-ui, sans-serif'
  for (const [name, v] of [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]] as const) {
    const [ex, ey] = proj(v[0], v[1], v[2])
    c.globalAlpha = 0.5
    c.beginPath()
    c.moveTo(cx, cy)
    c.lineTo(ex, ey)
    c.stroke()
    c.globalAlpha = 1
    c.fillText(name, ex + 3, ey - 3)
  }
}

function drawRadial(c: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }) {
  const col = colors.value
  const R = extent(p.n, p.l) * 1.3
  const N = 300
  const vals: number[] = []
  let max = 0
  for (let i = 0; i <= N; i++) {
    const r = (i / N) * R
    const v = r * r * radial(p.n, p.l, r) ** 2
    vals.push(v)
    max = Math.max(max, v)
  }
  const top = box.y + 20
  const bottom = box.y + box.h - 18
  const X = (r: number) => box.x + (r / R) * box.w
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  c.fillText('radial probability r²R²(r)', box.x, box.y)
  c.strokeStyle = col.grid
  c.beginPath()
  c.moveTo(box.x, bottom)
  c.lineTo(box.x + box.w, bottom)
  c.stroke()
  c.fillStyle = col.accent
  c.globalAlpha = 0.25
  c.beginPath()
  c.moveTo(X(0), bottom)
  vals.forEach((v, i) => c.lineTo(X((i / N) * R), bottom - (v / max) * (bottom - top)))
  c.lineTo(X(R), bottom)
  c.fill()
  c.globalAlpha = 1
  c.strokeStyle = col.accent
  c.lineWidth = 2
  c.beginPath()
  vals.forEach((v, i) => (i ? c.lineTo : c.moveTo).call(c, X((i / N) * R), bottom - (v / max) * (bottom - top)))
  c.stroke()
  // ⟨r⟩.
  const mr = meanRadius(p.n, p.l)
  c.strokeStyle = col.series[1]
  c.setLineDash([4, 3])
  c.beginPath()
  c.moveTo(X(mr), top)
  c.lineTo(X(mr), bottom)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = col.muted
  c.textBaseline = 'bottom'
  c.fillText(`⟨r⟩ = ${mr} a₀`, Math.min(X(mr) + 4, box.x + box.w - 70), top + 14)
  c.textBaseline = 'top'
  c.fillText('0', box.x, bottom + 3)
  c.textAlign = 'right'
  c.fillText(`${Math.round(R)} a₀`, box.x + box.w, bottom + 3)
  c.textAlign = 'left'
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Drag (or arrow keys) to turn the cloud.
let drag: { x: number; y: number; id: number } | null = null
function onDown(e: PointerEvent) {
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
  canvas.value?.setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  yaw += (e.clientX - drag.x) * 0.01
  pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - drag.y) * 0.01))
  drag.x = e.clientX
  drag.y = e.clientY
  invalidate()
}
function onUp() {
  drag = null
}
function onKey(e: KeyboardEvent) {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  if (!d || e.ctrlKey || e.metaKey || e.altKey) return
  e.preventDefault()
  yaw += d[0]! * 0.15
  pitch = Math.max(-1.5, Math.min(1.5, pitch + d[1]! * 0.15))
  invalidate()
}

watch(() => [p.n, p.l, p.m, p.points], resample)
watch(() => [p.view, p.plane], () => invalidate())

function reset() {
  resetParams()
  yaw = 0.6
  pitch = 0.35
  resample()
}

resample()

const name = computed(() => orbitalName(p.n, p.l, p.m))
const eV = computed(() => energy(p.n) * HARTREE_EV)
const lMax = computed(() => ({ ...hydrogenSpecs.l, max: p.n - 1 }))
const mSpec = computed(() => ({ ...hydrogenSpecs.m, min: -p.l, max: p.l }))
const viewLabels = { cloud: '3D point cloud', slice: 'Slice through the nucleus' }
const planeLabels = { xz: 'x–z plane', xy: 'x–y plane' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Hydrogen atom orbitals"
    lede="The electron in a hydrogen atom has no path, only a wavefunction ψ. Each dot here is a place you might find it, drawn from |ψ|², warm where ψ > 0 and cool where ψ < 0. Pick the quantum numbers n, l and m to see each orbital; drag to turn it."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main hydrogen"
      role="img"
      tabindex="0"
      :aria-label="`The ${name[0]}${name[1] ? ' ' + name[1] : ''} orbital of hydrogen (n = ${p.n}, l = ${p.l}, m = ${p.m}) as a ${viewLabels[p.view]}, with its radial probability. Drag or use the arrow keys to turn it.`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @keydown="onKey"
    />

    <template #readouts>
      <span>orbital <b>{{ name[0] }}<sub v-if="name[1]">{{ name[1] }}</sub></b></span>
      <span>E = −13.6/n² = <b>{{ eV.toFixed(3).replace('-', '−') }} eV</b> (same for all {{ p.n * p.n }} states with n = {{ p.n }})</span>
      <span>⟨r⟩ = <b>{{ meanRadius(p.n, p.l) }} a₀</b></span>
      <span>nodes: <b>{{ p.n - p.l - 1 }}</b> radial, <b>{{ p.l }}</b> angular</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.n" label="Principal quantum number n" :spec="hydrogenSpecs.n" />
      <RangeControl v-model="p.l" label="Angular momentum l (0 … n − 1)" :spec="lMax" />
      <RangeControl v-model="p.m" label="Magnetic number m (−l … l)" :spec="mSpec" />
      <ChoiceControl v-model="p.view" label="View" :options="hydrogenSpecs.view.options" :labels="viewLabels" />
      <ChoiceControl v-if="p.view === 'slice'" v-model="p.plane" label="Slice" :options="hydrogenSpecs.plane.options" :labels="planeLabels" />
      <RangeControl v-if="p.view === 'cloud'" v-model="p.points" label="Points" :spec="hydrogenSpecs.points" />
      <ToggleControl v-if="p.view === 'cloud'" v-model="p.spin" label="Spin slowly" />
    </template>

    <template #explainer>
      <p>
        Solving Schrödinger's equation for an electron bound to a proton by the Coulomb potential
        <TexMath expr="-e^2/4\pi\varepsilon_0 r" /> gives stationary states labelled by three whole
        numbers, with energies that depend on <TexMath expr="n" /> alone:
      </p>
      <TexMath display expr="\psi_{nlm}(r,\theta,\varphi) = R_{nl}(r)\,Y_{lm}(\theta,\varphi)," />
      <TexMath display expr="E_n = -\frac{13.6\ \text{eV}}{n^2}." />
      <p>
        <TexMath expr="n = 1, 2, \ldots" /> sets the energy and size, <TexMath expr="l = 0 \ldots n-1" /> the
        angular momentum (s, p, d, f), and <TexMath expr="m = -l \ldots l" /> its orientation. The radial part
        is <TexMath expr="R_{nl} \propto e^{-r/n} (2r/n)^l L^{2l+1}_{n-l-1}(2r/n)" /> with a Laguerre
        polynomial, in units of the Bohr radius <TexMath expr="a_0 = 0.529" /> Å. The angular part uses the
        <em>real</em> spherical harmonics, the familiar <TexMath expr="p_x, p_y, p_z" /> and
        <TexMath expr="d_{xy}, d_{z^2}, \ldots" /> of chemistry.
      </p>
      <h3>Reading the pictures</h3>
      <p>
        The cloud is a sample from <TexMath expr="|\psi|^2" />: a radius drawn from the radial distribution
        <TexMath expr="r^2 R_{nl}^2" /> (right), a direction drawn from <TexMath expr="|Y_{lm}|^2" />. The
        colour is the sign of <TexMath expr="\psi" />, which matters when orbitals combine into bonds.
        Each state has <TexMath expr="n - l - 1" /> spherical nodes and <TexMath expr="l" /> angular nodes
        (planes or cones), where the probability is exactly zero. The mean radius is
        <TexMath expr="\langle r \rangle = \tfrac12\,[3n^2 - l(l+1)]\,a_0" />, the dashed line.
      </p>
      <p>
        The tests check that every <TexMath expr="R_{nl}" /> is normalised, has the right
        <TexMath expr="\langle r \rangle" />, its <TexMath expr="n-l-1" /> nodes and orthogonality; that the
        real harmonics are orthonormal and oriented as in chemistry; and that the sampled cloud has the
        right mean radius and <TexMath expr="\langle\cos^2\theta\rangle = 3/5" /> for a
        <TexMath expr="p_z" /> state.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.hydrogen {
  aspect-ratio: 16 / 10;
  max-height: 620px;
  touch-action: none;
  cursor: grab;
}
@media (max-width: 600px) {
  .hydrogen {
    aspect-ratio: 3 / 4;
  }
}
</style>
