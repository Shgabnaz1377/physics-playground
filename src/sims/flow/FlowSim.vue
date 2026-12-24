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
import { useCanvasColors, useTheme } from '@/composables/useTheme'
import { DIVERGING_DARK, DIVERGING_LIGHT, VIRIDIS, buildLut, lutIndex } from '@/lib/colormap'
import { RollingSeries } from '@/lib/series'
import { addDisc, createLattice, feq, step as lbmStep, strouhalWilliamson, tauFor, vorticity, wallForce, type Lattice } from '@/physics/lbm'
import { D, NX, NY, U0, flowSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(flowSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const { theme } = useTheme()
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const luts = {
  vorticity: { light: buildLut(DIVERGING_LIGHT), dark: buildLut(DIVERGING_DARK) },
  speed: buildLut(VIRIDIS),
}

/** Obstacle centre and the probe that watches the wake. */
const CX0 = 70
const CY0 = NY / 2
const PROBE_X = CX0 + 3 * D
const PROBE_Y = NY / 2

let lat: Lattice = build()
const field = new Float32Array(NX * NY)
const off = document.createElement('canvas')
off.width = NX
off.height = NY
const offCtx = off.getContext('2d')!
const img = new ImageData(NX, NY)
const px = new Uint32Array(img.data.buffer)

// Dye particles, flat [x, y, …] in lattice units.
const MAX_DYE = 6000
const dye = new Float32Array(MAX_DYE * 2)
let dyeCount = 0

// Measurements.
const probe = new RollingSeries(600)
const plotVersion = ref(0)
let crossings: number[] = []
let lastProbe = 0
let armed = false
let probeMax = 0
let forceSum = [0, 0]
let forceN = 0
const st = ref(NaN)
const cd = ref(NaN)
const cl = ref(NaN)
const stepsPerSec = ref(0)
const steps = ref(0)
let rateWindow = { t: performance.now(), steps: 0 }

function tau(): number {
  return tauFor((U0 * D) / p.re)
}

function build(): Lattice {
  const l = createLattice(NX, NY, tau(), { periodicX: false, periodicY: false, slipY: true, inlet: U0 })
  const half = D / 2
  if (p.obstacle === 'cylinder') addDisc(l, CX0, CY0, half)
  else if (p.obstacle === 'pair') {
    addDisc(l, CX0 - D, CY0, half)
    addDisc(l, CX0 + 1.5 * D, CY0, half)
  } else if (p.obstacle === 'plate') {
    for (let y = Math.round(CY0 - half); y < Math.round(CY0 + half); y++)
      for (let x = CX0 - 1; x <= CX0 + 1; x++) l.solid[y * NX + x] = 1
  } else {
    // An ellipse of thickness ratio 1 : 5, nose up at 12°.
    const a = D
    const b = D / 5
    const th = (12 * Math.PI) / 180
    for (let y = 0; y < NY; y++) {
      for (let x = 0; x < NX; x++) {
        const dx = x - CX0
        const dy = y - CY0
        const u = dx * Math.cos(th) - dy * Math.sin(th)
        const v = dx * Math.sin(th) + dy * Math.cos(th)
        if ((u / a) ** 2 + (v / b) ** 2 <= 1) l.solid[y * NX + x] = 1
      }
    }
  }
  // Start from the uniform inlet flow everywhere except inside solids.
  const n = NX * NY
  for (let i = 0; i < n; i++) {
    const s = l.solid[i] ? 0 : U0
    l.ux[i] = s
    for (let k = 0; k < 9; k++) l.f[k * n + i] = feq(k, 1, s, 0)
  }
  return l
}

function resetMeasurements() {
  probe.clear()
  crossings = []
  armed = false
  probeMax = 0
  forceSum = [0, 0]
  forceN = 0
  st.value = NaN
  cd.value = NaN
  cl.value = NaN
  plotVersion.value++
}

function restart() {
  lat = build()
  dyeCount = 0
  resetMeasurements()
  steps.value = 0
  invalidate()
}

function measure() {
  const uy = lat.uy[PROBE_Y * NX + PROBE_X]! / U0
  probeMax = Math.max(probeMax * 0.9995, Math.abs(uy))
  // Upward zero crossings with a little hysteresis.
  if (lat.steps < 3000) return
  if (uy < -0.02) armed = true
  if (armed && lastProbe <= 0 && uy > 0) {
    crossings.push(lat.steps)
    armed = false
    if (crossings.length > 6) crossings.shift()
  }
  lastProbe = uy
  if (crossings.length >= 4 && probeMax > 0.1) {
    // Only trust a steady rhythm: the last few periods must agree to within 5 %.
    const periods = crossings.slice(1).map((c, i) => c - crossings[i]!)
    const mean = periods.reduce((a, b) => a + b, 0) / periods.length
    if (periods.every((q) => Math.abs(q - mean) < 0.05 * mean)) st.value = D / (mean * U0)
  } else if (probeMax < 0.01 && lat.steps > 20_000) st.value = 0
}

function step(dt: number) {
  void dt
  const t0 = performance.now()
  let done = 0
  // Run the requested number of lattice steps, but never more than ~12 ms of work per frame.
  while (done < p.speed && performance.now() - t0 < 12) {
    // A brief sideways push at the start breaks the symmetry so that shedding starts promptly.
    lat.fy = lat.steps < 600 ? 2e-5 : 0
    lbmStep(lat)
    measure()
    if (lat.steps % 10 === 0 && lat.steps > 3000) {
      const [fx, fy] = wallForce(lat)
      forceSum[0]! += fx
      forceSum[1]! += fy
      forceN++
      if (forceN >= 400) {
        cd.value = (2 * (forceSum[0]! / forceN)) / (U0 * U0 * D)
        cl.value = (2 * (forceSum[1]! / forceN)) / (U0 * U0 * D)
        forceSum = [0, 0]
        forceN = 0
      }
    }
    done++
  }
  advectDye(done)
  probe.push(lat.uy[PROBE_Y * NX + PROBE_X]! / U0)
  plotVersion.value++
  steps.value = lat.steps
  const now = performance.now()
  rateWindow.steps += done
  if (now - rateWindow.t > 500) {
    stepsPerSec.value = Math.round((rateWindow.steps * 1000) / (now - rateWindow.t))
    rateWindow = { t: now, steps: 0 }
  }
}

function velocityAt(x: number, y: number): [number, number] {
  const i0 = Math.max(0, Math.min(NX - 2, Math.floor(x)))
  const j0 = Math.max(0, Math.min(NY - 2, Math.floor(y)))
  const fx = Math.min(1, Math.max(0, x - i0))
  const fy = Math.min(1, Math.max(0, y - j0))
  const a = j0 * NX + i0
  const lerp = (f: Float64Array) =>
    (f[a]! * (1 - fx) + f[a + 1]! * fx) * (1 - fy) + (f[a + NX]! * (1 - fx) + f[a + NX + 1]! * fx) * fy
  return [lerp(lat.ux), lerp(lat.uy)]
}

function advectDye(n: number) {
  if (!p.dye || n === 0) return
  // Release a puff of dye at a few heights near the inlet.
  for (let r = 0; r < 11; r++) {
    if (dyeCount >= MAX_DYE) break
    dye[2 * dyeCount] = 2
    dye[2 * dyeCount + 1] = CY0 + (r - 5) * (D / 4) + (Math.random() - 0.5) * 0.5
    dyeCount++
  }
  let w = 0
  for (let i = 0; i < dyeCount; i++) {
    let x = dye[2 * i]!
    let y = dye[2 * i + 1]!
    // Midpoint rule over the n lattice steps of this frame.
    const [u1, v1] = velocityAt(x, y)
    const [u2, v2] = velocityAt(x + (u1 * n) / 2, y + (v1 * n) / 2)
    x += u2 * n
    y += v2 * n
    if (x < 0 || x >= NX - 1 || y < 0 || y >= NY - 1) continue
    if (lat.solid[Math.round(y) * NX + Math.round(x)]) continue
    dye[2 * w] = x
    dye[2 * w + 1] = y
    w++
  }
  dyeCount = w
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  if (p.view === 'vorticity') {
    vorticity(lat, field)
    const lut = luts.vorticity[theme.value]
    const range = (3 * U0) / D
    for (let i = 0; i < px.length; i++) px[i] = lut[lutIndex(field[i]!, -range, range)]!
  } else {
    for (let i = 0; i < px.length; i++) {
      field[i] = Math.hypot(lat.ux[i]!, lat.uy[i]!)
      px[i] = luts.speed[lutIndex(field[i]!, 0, 1.6 * U0)]!
    }
  }
  const solidWord = theme.value === 'dark' ? 0xffd8d0c8 : 0xff3a3530
  for (let i = 0; i < px.length; i++) if (lat.solid[i]) px[i] = solidWord
  offCtx.putImageData(img, 0, 0)
  c.save()
  c.imageSmoothingEnabled = true
  // Lattice row 0 at the bottom, so that +y is up.
  c.translate(0, h)
  c.scale(w / NX, -h / NY)
  c.drawImage(off, 0, 0)
  if (p.dye && dyeCount) {
    c.fillStyle = theme.value === 'dark' ? 'rgba(255,255,255,0.55)' : 'rgba(20,20,20,0.5)'
    const r = Math.max(0.35, 1.1 / (w / NX))
    for (let i = 0; i < dyeCount; i++) c.fillRect(dye[2 * i]! - r / 2, dye[2 * i + 1]! - r / 2, r, r)
  }
  // Probe.
  c.strokeStyle = col.accent
  c.lineWidth = 0.6
  c.beginPath()
  c.arc(PROBE_X, PROBE_Y, 2, 0, 2 * Math.PI)
  c.stroke()
  c.restore()
  c.fillStyle = col.fg
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  c.fillText('flow →', 8, 6)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Drag on the tunnel to draw walls, or to erase them if you start on a wall.
let paint: { erase: boolean; id: number; last: [number, number] } | null = null
function cellAt(e: PointerEvent): [number, number] {
  const r = canvas.value!.getBoundingClientRect()
  return [((e.clientX - r.left) / r.width) * NX, (1 - (e.clientY - r.top) / r.height) * NY]
}
function paintAt(x: number, y: number, erase: boolean) {
  const rad = 2.5
  const n = NX * NY
  for (let j = Math.max(1, Math.floor(y - rad)); j <= Math.min(NY - 2, Math.ceil(y + rad)); j++) {
    for (let i = Math.max(2, Math.floor(x - rad)); i <= Math.min(NX - 3, Math.ceil(x + rad)); i++) {
      if ((i - x) ** 2 + (j - y) ** 2 > rad * rad) continue
      const idx = j * NX + i
      if (erase && lat.solid[idx]) {
        lat.solid[idx] = 0
        for (let k = 0; k < 9; k++) lat.f[k * n + idx] = feq(k, 1, 0, 0)
      } else if (!erase) lat.solid[idx] = 1
    }
  }
}
function onDown(e: PointerEvent) {
  const [x, y] = cellAt(e)
  const idx = Math.round(y) * NX + Math.round(x)
  paint = { erase: !!lat.solid[idx], id: e.pointerId, last: [x, y] }
  canvas.value?.setPointerCapture(e.pointerId)
  paintAt(x, y, paint.erase)
  lat.dirty = true
  resetMeasurements()
  invalidate()
}
function onMove(e: PointerEvent) {
  if (!paint || paint.id !== e.pointerId) return
  const [x, y] = cellAt(e)
  const [x0, y0] = paint.last
  const steps = Math.ceil(Math.hypot(x - x0, y - y0))
  for (let s = 1; s <= steps; s++) paintAt(x0 + ((x - x0) * s) / steps, y0 + ((y - y0) * s) / steps, paint.erase)
  paint.last = [x, y]
  lat.dirty = true
  invalidate()
}
function onUp() {
  paint = null
}

watch(
  () => p.re,
  () => {
    lat.tau = tau()
    resetMeasurements()
  },
)
watch(() => p.obstacle, restart)
watch(
  () => [p.view, p.dye],
  () => {
    if (!p.dye) dyeCount = 0
    invalidate()
  },
)

function reset() {
  resetParams()
  restart()
}

const series = computed<PlotSeries[]>(() => [
  { label: 'u_y / U', color: 0, get length() { return probe.length }, at: (i) => probe.at(i) },
])
const nu = computed(() => (U0 * D) / p.re)
const stTheory = computed(() => (p.re >= 49 && p.re <= 178 ? strouhalWilliamson(p.re) : NaN))
const obstacleLabels = { cylinder: 'Cylinder', plate: 'Flat plate', wing: 'Wing at 12°', pair: 'Two cylinders in a row' }
const viewLabels = { vorticity: 'Vorticity (spin)', speed: 'Speed' }
function fmt(x: number, d = 3): string {
  return Number.isFinite(x) ? x.toFixed(d).replace('-', '−') : '…'
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Fluid flow and vortex streets"
    lede="A wind tunnel solved with the lattice Boltzmann method: fluid streams past an obstacle, and above a critical Reynolds number the wake starts to swing and sheds a street of vortices. Drag on the tunnel to draw your own walls."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main flow"
      role="img"
      :aria-label="`Flow from left to right past a ${obstacleLabels[p.obstacle].toLowerCase()} at Reynolds number ${p.re}, coloured by ${p.view}${p.dye ? ', with dye streaks' : ''}. Drag to draw walls.`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
    <LinePlot :series="series" :version="plotVersion" title="Sideways velocity in the wake (circle)" :y-min="-1" :y-max="1" :height="110" />

    <template #readouts>
      <span>Re = UD/ν = <b>{{ p.re }}</b> (ν = {{ nu.toFixed(4) }}, τ = {{ tau().toFixed(3) }})</span>
      <span>Strouhal St = fD/U: measured <b>{{ st === 0 ? 'no shedding' : fmt(st) }}</b><template v-if="p.obstacle === 'cylinder' && Number.isFinite(stTheory)">, experiment {{ fmt(stTheory) }}</template></span>
      <span>drag C<sub>D</sub> = <b>{{ fmt(cd, 2) }}</b>, lift C<sub>L</sub> = <b>{{ fmt(cl, 2) }}</b></span>
      <span>steps <b>{{ steps }}</b> ({{ stepsPerSec }}/s)</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.re" label="Reynolds number Re" :spec="flowSpecs.re" />
      <ChoiceControl v-model="p.obstacle" label="Obstacle" :options="flowSpecs.obstacle.options" :labels="obstacleLabels" />
      <ChoiceControl v-model="p.view" label="Colour by" :options="flowSpecs.view.options" :labels="viewLabels" />
      <ToggleControl v-model="p.dye" label="Dye streaks" />
      <RangeControl v-model="p.speed" label="Lattice steps per frame" :spec="flowSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        Instead of solving the Navier–Stokes equations directly, the lattice Boltzmann method tracks
        populations of fluid particles <TexMath expr="f_k" /> that hop between neighbouring cells along
        nine velocities <TexMath expr="\mathbf c_k" /> and then relax towards a local equilibrium:
      </p>
      <TexMath display expr="f_k(\mathbf x + \mathbf c_k, t + 1) = f_k(\mathbf x, t) - \frac{1}{\tau}\left[f_k - f_k^{\text{eq}}(\rho, \mathbf u)\right]." />
      <p>
        Density and velocity are moments, <TexMath expr="\rho = \sum_k f_k" /> and
        <TexMath expr="\rho\mathbf u = \sum_k f_k \mathbf c_k" />. Averaged over many cells this simple
        rule reproduces incompressible viscous flow with viscosity
        <TexMath expr="\nu = (\tau - \tfrac12)/3" /> in lattice units. Walls are made by bouncing
        particles straight back, which gives a no-slip boundary. The tunnel is
        <TexMath expr="300 \times 100" /> cells, the obstacle is <TexMath expr="D = 20" /> cells across
        and the inlet speed is <TexMath expr="U = 0.1" />, so the Reynolds number
        <TexMath expr="\mathrm{Re} = UD/\nu" /> is set through <TexMath expr="\tau" />.
      </p>
      <h3>The vortex street</h3>
      <p>
        At low Re the wake behind a cylinder is two still eddies. Above
        <TexMath expr="\mathrm{Re} \approx 47" /> it becomes unstable and sheds vortices from alternate
        sides at a frequency <TexMath expr="f" />. The probe in the wake measures it, given as the
        Strouhal number <TexMath expr="\mathrm{St} = fD/U" />, which experiments find close to 0.16–0.19
        for Re 100–180. The tunnel walls squeeze the flow (the cylinder blocks a fifth of the
        height; the top and bottom are slippery walls), which speeds the flow up around the cylinder
        and raises both St and the drag a little above the free-stream values. Drag and lift coefficients
        <TexMath expr="C = 2F/\rho U^2 D" /> come from the momentum that particles hand to the solid
        when they bounce off it.
      </p>
      <p>
        The tests check the equilibrium's moments, that mass is conserved to rounding, that a shear
        wave decays at the rate <TexMath expr="\nu k^2" /> for three values of τ, the exact parabolic
        Poiseuille profile between walls, and that the momentum-exchange wall force balances the
        force driving a channel flow.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.flow {
  aspect-ratio: 3 / 1;
  touch-action: none;
  cursor: crosshair;
}
</style>
