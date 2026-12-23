<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useTheme } from '@/composables/useTheme'
import { DIVERGING_DARK, DIVERGING_LIGHT, INFERNO, buildLut, lutIndex, packRgba } from '@/lib/colormap'
import { inject, plateCutoff, ramp, steeringAngle, stepFdtd } from '@/physics/maxwell'
import { ABSORB, NX, NY, arrayFactor, buildScene, lensFocusX, type EmScene } from './scene'
import { emSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(emSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const { theme } = useTheme()
const sc = shallowRef<EmScene>(buildScene(p))
/** Exponential moving average of E_z², over a few periods. */
let avg = new Float64Array(NX * NY)
/** Cells next to an antenna, left out when scaling the intensity view. */
let nearSource = sourceMask(sc.value)

function sourceMask(s: EmScene): Uint8Array {
  const m = new Uint8Array(NX * NY)
  for (const a of s.antennas)
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const x = a.x + dx
        const y = a.y + dy
        if (x >= 0 && x < NX && y >= 0 && y < NY) m[y * NX + x] = 1
      }
  return m
}

const luts = { light: buildLut(DIVERGING_LIGHT), dark: buildLut(DIVERGING_DARK), intensity: buildLut(INFERNO) }
let image: ImageData | null = null
let pixels: Uint32Array | null = null
let ctx: CanvasRenderingContext2D | null = null

const ANGLES = 161
const GUIDE_NEAR = 20
const GUIDE_FAR = 120
const profile = new Float64Array(NX)
const theory = new Float64Array(Math.max(NX, ANGLES))
const plotVersion = ref(0)
const measured = ref({ peak: NaN, focus: NaN, transmission: NaN, shielding: NaN, falloff: NaN })
/** Lock-in sums at two points along the waveguide: the amplitude at the source frequency only. */
const lockin = new Float64Array(4)

function rebuild() {
  sc.value = buildScene(p)
  avg = new Float64Array(NX * NY)
  nearSource = sourceMask(sc.value)
  measured.value = { peak: NaN, focus: NaN, transmission: NaN, shielding: NaN, falloff: NaN }
  lockin.fill(0)
  invalidate()
}
watch(() => [p.scene, p.wavelength, p.elements, p.spacing, p.phase, p.width, p.index, p.gap], rebuild)

function step() {
  const s = sc.value
  const g = s.grid
  const period = (2 * Math.PI) / s.omega
  const alpha = Math.min(1, g.S / (2 * period))
  for (let k = 0; k < p.speed; k++) {
    // A slow turn-on keeps the spectrum narrow; the guide needs it longest, because
    // frequencies just above its cut-off would otherwise linger.
    const on = ramp(g.t, (s.guide ? 12 : 4) * period)
    for (const a of s.antennas) inject(g, a.x, a.y, a.amp * on * Math.sin(s.omega * g.t - a.phase))
    stepFdtd(g)
    const ez = g.ez
    for (let i = 0; i < ez.length; i++) avg[i] = avg[i]! + alpha * (ez[i]! * ez[i]! - avg[i]!)
    if (s.guide) {
      const cy = Math.floor(NY / 2)
      const c = Math.cos(s.omega * g.t)
      const sn = Math.sin(s.omega * g.t)
      const a1 = ez[cy * NX + s.guide.x0 + GUIDE_NEAR]!
      const a2 = ez[cy * NX + s.guide.x0 + GUIDE_FAR]!
      const b = alpha / 6
      lockin[0] = lockin[0]! + b * (a1 * c - lockin[0]!)
      lockin[1] = lockin[1]! + b * (a1 * sn - lockin[1]!)
      lockin[2] = lockin[2]! + b * (a2 * c - lockin[2]!)
      lockin[3] = lockin[3]! + b * (a2 * sn - lockin[3]!)
    }
  }
  if (g.steps % 8 < p.speed) measure()
}

const at = (x: number, y: number) => avg[Math.round(y) * NX + Math.round(x)]!

/** Fill the plot and the measured readouts from the time-averaged intensity. */
function measure() {
  const s = sc.value
  const cy = Math.floor(NY / 2)
  if (s.arc) {
    let max = 1e-30
    let best = 0
    for (let i = 0; i < ANGLES; i++) {
      const th = ((i - 80) * Math.PI) / 180
      const v = at(s.arc.x + s.arc.r * Math.cos(th), s.arc.y - s.arc.r * Math.sin(th))
      profile[i] = v
      if (v > max) [max, best] = [v, th]
    }
    for (let i = 0; i < ANGLES; i++) {
      profile[i] = profile[i]! / max
      theory[i] = arrayFactor(((i - 80) * Math.PI) / 180, s.antennas.length, (2 * Math.PI * p.spacing), (p.phase * Math.PI) / 180)
    }
    measured.value = { ...measured.value, peak: best }
  } else {
    const x0 = ABSORB
    const x1 = NX - ABSORB
    let max = 1e-30
    for (let x = x0; x < x1; x++) {
      profile[x - x0] = at(x, cy)
      if (x > (s.lens ? s.lens.cx + s.lens.thick / 2 + 4 : x0)) max = Math.max(max, profile[x - x0]!)
    }
    for (let i = 0; i < x1 - x0; i++) profile[i] = profile[i]! / max
    if (s.antennas.length === 1 && !s.cage) {
      // A line current in 2D radiates a cylindrical wave: intensity falls as 1/r.
      const a = s.antennas[0]!
      const ref = 40
      for (let i = 0; i < x1 - x0; i++) {
        const r = Math.abs(i + x0 - a.x)
        theory[i] = r < 6 ? NaN : (profile[a.x + ref - x0]! * ref) / r
      }
      // Fall-off exponent: least-squares slope of log I against log r, averaged over the rings
      // of standing ripple by using the mean over a circle at each radius.
      let sx = 0
      let sy = 0
      let sxx = 0
      let sxy = 0
      let n = 0
      for (let r = 20; r <= 90; r += 5) {
        let t = 0
        for (let k = 0; k < 48; k++) t += at(a.x + r * Math.cos((k * Math.PI) / 24), a.y + r * Math.sin((k * Math.PI) / 24))
        if (t <= 0) continue
        const lx = Math.log(r)
        const ly = Math.log(t / 48)
        sx += lx
        sy += ly
        sxx += lx * lx
        sxy += lx * ly
        n++
      }
      if (n > 3) measured.value = { ...measured.value, falloff: -(n * sxy - sx * sy) / (n * sxx - sx * sx) }
    }
    if (s.lens) {
      let best = -1
      let bx = NaN
      for (let x = Math.round(s.lens.cx + s.lens.thick / 2 + 10); x < x1; x++) {
        const v = at(x, cy)
        if (v > best) [best, bx] = [v, x]
      }
      measured.value = { ...measured.value, focus: bx }
    }
    if (s.guide) {
      const near = Math.hypot(lockin[0]!, lockin[1]!)
      const far = Math.hypot(lockin[2]!, lockin[3]!)
      measured.value = { ...measured.value, transmission: near > 0 ? far / near : NaN }
    }
    if (s.cage) {
      // Mean intensity on circles inside and outside the cage, against a bare 1/r fall-off.
      const ring = (r: number) => {
        let t = 0
        for (let k = 0; k < 64; k++) t += at(s.cage!.cx + r * Math.cos((k * Math.PI) / 32), s.cage!.cy + r * Math.sin((k * Math.PI) / 32))
        return t / 64
      }
      const rin = s.cage.r * 0.6
      const rout = Math.min(s.cage.r * 1.6, NY / 2 - ABSORB - 4)
      const ratio = ring(rout) / ring(rin) / (rin / rout)
      measured.value = { ...measured.value, shielding: 10 * Math.log10(Math.max(ratio, 1e-12)) }
    }
  }
  plotVersion.value++
}

function draw() {
  if (!ctx || !image || !pixels) return
  const g = sc.value.grid
  const dark = theme.value === 'dark'
  const wall = dark ? packRgba(230, 233, 239) : packRgba(20, 24, 33)
  if (p.view === 'field') {
    const lut = dark ? luts.dark : luts.light
    const A = sc.value.lens ? 0.35 : sc.value.arc ? 0.3 : sc.value.antennas.length > 1 ? 0.5 : 0.8
    for (let i = 0; i < pixels.length; i++) pixels[i] = g.pec[i] ? wall : lut[lutIndex(g.ez[i]!, -A, A)]!
  } else {
    let max = 1e-30
    for (let y = ABSORB; y < NY - ABSORB; y++)
      for (let x = ABSORB; x < NX - ABSORB; x++) {
        const i = y * NX + x
        if (!nearSource[i]) max = Math.max(max, avg[i]!)
      }
    const lut = luts.intensity
    for (let i = 0; i < pixels.length; i++) pixels[i] = g.pec[i] ? wall : lut[lutIndex(Math.sqrt(avg[i]! / max), 0, 1)]!
  }
  ctx.putImageData(image, 0, 0)
  const s = sc.value
  ctx.save()
  ctx.lineWidth = 1
  // The absorbing frame, faintly.
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)'
  ctx.setLineDash([3, 3])
  ctx.strokeRect(ABSORB + 0.5, ABSORB + 0.5, NX - 2 * ABSORB - 1, NY - 2 * ABSORB - 1)
  ctx.setLineDash([])
  if (s.lens) {
    const { cx, R, half, thick } = s.lens
    const cy = NY / 2
    const sag = thick / 2
    const t = Math.asin(half / R)
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.75)'
    ctx.beginPath()
    ctx.arc(cx + R - sag, cy, R, Math.PI - t, Math.PI + t)
    ctx.arc(cx - R + sag, cy, R, -t, t)
    ctx.closePath()
    ctx.stroke()
    const f = lensFocusX(s.lens, p.index)
    if (f < NX - ABSORB) {
      ctx.strokeStyle = '#f0c040'
      ctx.beginPath()
      ctx.moveTo(f, cy - 6)
      ctx.lineTo(f, cy + 6)
      ctx.moveTo(f - 6, cy)
      ctx.lineTo(f + 6, cy)
      ctx.stroke()
    }
  }
  if (s.arc) {
    const th = steeringAngle((p.phase * Math.PI) / 180, p.wavelength, p.spacing * p.wavelength)
    ctx.fillStyle = dark ? '#fff' : '#000'
    for (const a of s.antennas) ctx.fillRect(a.x - 1, a.y - 1, 3, 3)
    if (Number.isFinite(th)) {
      ctx.strokeStyle = '#f0c040'
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.moveTo(s.arc.x, s.arc.y)
      ctx.lineTo(s.arc.x + (s.arc.r + 20) * Math.cos(th), s.arc.y - (s.arc.r + 20) * Math.sin(th))
      ctx.stroke()
      ctx.setLineDash([])
    }
  } else if (s.antennas.length === 1) {
    const a = s.antennas[0]!
    ctx.fillStyle = dark ? '#fff' : '#000'
    ctx.fillRect(a.x - 1, a.y - 1, 3, 3)
  }
  ctx.restore()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

onMounted(() => {
  ctx = canvas.value!.getContext('2d')
  image = new ImageData(NX, NY)
  pixels = new Uint32Array(image.data.buffer)
  invalidate()
})
watch(() => [p.view, theme.value], () => invalidate())

function reset() {
  resetParams()
  rebuild()
}

const deg = (r: number) => (r * 180) / Math.PI
const predicted = computed(() => steeringAngle((p.phase * Math.PI) / 180, p.wavelength, p.spacing * p.wavelength))
const cutoffLambda = computed(() => (2 * Math.PI) / plateCutoff(p.width))
const focusPredicted = computed(() => (sc.value.lens ? lensFocusX(sc.value.lens, p.index) - sc.value.lens.cx : NaN))

const series = computed<PlotSeries[]>(() => {
  const n = sc.value.arc ? ANGLES : NX - 2 * ABSORB
  const out: PlotSeries[] = [{ label: 'simulated', color: 0, length: n, at: (i) => profile[i]! }]
  if (sc.value.arc) out.push({ label: 'array factor', color: 1, length: n, at: (i) => theory[i]! })
  else if (p.scene === 'antenna') out.push({ label: '1/r', color: 1, length: n, at: (i) => theory[i]! })
  return out
})
const plotTitle = computed(() => {
  switch (p.scene) {
    case 'array':
      return 'Intensity against angle, from 80° below the axis (left) to 80° above it (right)'
    case 'antenna':
      return 'Intensity along the axis, left to right (log scale)'
    case 'waveguide':
      return 'Intensity along the guide, left to right (log scale)'
    case 'lens':
      return 'Intensity along the axis, left to right'
    default:
      return 'Intensity across the cage, left to right (log scale)'
  }
})
const logPlot = computed(() => p.scene === 'antenna' || p.scene === 'waveguide' || p.scene === 'cage')

const sceneLabels = {
  antenna: 'One antenna',
  array: 'Phased array',
  waveguide: 'Waveguide',
  lens: 'Glass lens',
  cage: 'Faraday cage',
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Light and radio waves: Maxwell's equations"
    lede="Maxwell's equations solved on a grid, step by step. Aim a beam with a phased array, squeeze a wave into a guide until it can't fit, focus light with a lens or trap it in a cage of bars."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main pixel"
      :width="NX"
      :height="NY"
      :style="{ aspectRatio: `${NX} / ${NY}` }"
      role="img"
      :aria-label="`Electric field of an electromagnetic wave: ${sceneLabels[p.scene]}, wavelength ${p.wavelength} cells.`"
    />
    <LinePlot :series="series" :version="plotVersion" :title="plotTitle" :log-y="logPlot" :y-min="logPlot ? -4 : 0" :y-max="logPlot ? 0.3 : 1.05" :height="120" />

    <template #readouts>
      <span>λ = <b>{{ p.wavelength }}</b> cells, t = {{ sc.grid.t.toFixed(0) }}</span>
      <template v-if="p.scene === 'array'">
        <span v-if="Number.isFinite(predicted)">beam at sin θ = Δφ/(kd): <b>{{ deg(predicted).toFixed(1) }}°</b></span>
        <span v-else>no main beam: |Δφ| &gt; kd</span>
        <span v-if="Number.isFinite(measured.peak)">brightest direction <b>{{ deg(measured.peak).toFixed(1) }}°</b></span>
        <span v-if="p.spacing > 0.5">spacing &gt; λ/2: grating lobes possible</span>
      </template>
      <template v-else-if="p.scene === 'antenna'">
        <span>2D wave from a line current: intensity ∝ 1/r</span>
        <span v-if="Number.isFinite(measured.falloff)">measured ∝ r<sup>−{{ measured.falloff.toFixed(2) }}</sup></span>
      </template>
      <template v-else-if="p.scene === 'waveguide'">
        <span>cut-off wavelength 2w = <b>{{ cutoffLambda.toFixed(0) }}</b> cells</span>
        <span><b>{{ p.wavelength < cutoffLambda ? 'propagates' : 'cut off: evanescent' }}</b></span>
        <span v-if="Number.isFinite(measured.transmission)">amplitude 100 cells further on <b>{{ (measured.transmission * 100).toFixed(measured.transmission < 0.01 ? 3 : 0) }}%</b></span>
      </template>
      <template v-else-if="p.scene === 'lens'">
        <span>paraxial focus <b>{{ focusPredicted.toFixed(0) }}</b> cells behind the centre</span>
        <span v-if="Number.isFinite(measured.focus) && sc.lens">brightest point <b>{{ (measured.focus - sc.lens.cx).toFixed(0) }}</b> cells</span>
      </template>
      <template v-else-if="p.scene === 'cage'">
        <span>gap {{ p.gap }} cells = <b>{{ (p.gap / p.wavelength).toFixed(2) }} λ</b></span>
        <span v-if="Number.isFinite(measured.shielding)">outside vs. no cage <b>{{ measured.shielding.toFixed(0).replace('-', '−') }} dB</b></span>
      </template>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.scene" label="Set-up" :options="emSpecs.scene.options" :labels="sceneLabels" />
      <ChoiceControl v-model="p.view" label="Show" :options="emSpecs.view.options" :labels="{ field: 'Electric field Ez', intensity: 'Time-averaged intensity ⟨Ez²⟩' }" />
      <RangeControl v-model="p.wavelength" label="Wavelength λ" unit="cells" :spec="emSpecs.wavelength" />
      <template v-if="p.scene === 'array'">
        <RangeControl v-model="p.elements" label="Antennas" :spec="emSpecs.elements" />
        <RangeControl v-model="p.spacing" label="Spacing d" unit="λ" :spec="emSpecs.spacing" />
        <RangeControl v-model="p.phase" label="Phase step Δφ" unit="°" :spec="emSpecs.phase" />
      </template>
      <RangeControl v-if="p.scene === 'waveguide'" v-model="p.width" label="Gap between plates w" unit="cells" :spec="emSpecs.width" />
      <RangeControl v-if="p.scene === 'lens'" v-model="p.index" label="Refractive index n" :spec="emSpecs.index" />
      <RangeControl v-if="p.scene === 'cage'" v-model="p.gap" label="Gap between bars" unit="cells" :spec="emSpecs.gap" />
      <RangeControl v-model="p.speed" label="Steps per frame" :spec="emSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        In two dimensions, with the electric field pointing out of the screen, Maxwell's equations
        (in units where <TexMath expr="c = 1" />) read
      </p>
      <TexMath display expr="\frac{\partial H_x}{\partial t} = -\frac{\partial E_z}{\partial y},\qquad \frac{\partial H_y}{\partial t} = \frac{\partial E_z}{\partial x},\qquad \varepsilon\,\frac{\partial E_z}{\partial t} = \frac{\partial H_y}{\partial x} - \frac{\partial H_x}{\partial y} - J_z." />
      <p>
        The Yee scheme stores <TexMath expr="E" /> and <TexMath expr="H" /> on grids offset by half a cell and
        half a time step, so every derivative is a centred difference. It is stable for
        <TexMath expr="c\,\Delta t \le \Delta x/\sqrt{2}" /> and, in a closed box, conserves a discrete energy
        exactly. Glass is a region of larger <TexMath expr="\varepsilon = n^2" />; metal forces
        <TexMath expr="E_z = 0" />. Round the edge, a layer with matched electric and magnetic losses soaks up
        outgoing waves, so the grid behaves as if it went on for ever.
      </p>
      <h3>What to look for</h3>
      <p>
        <b>Phased array.</b> Antennas a distance <TexMath expr="d" /> apart, each lagging the next by
        <TexMath expr="\Delta\varphi" />, add up in phase where <TexMath expr="k d \sin\theta = \Delta\varphi" />.
        The plot compares the simulated intensity with the array factor
        <TexMath expr="\left|\sin(N\psi/2)/N\sin(\psi/2)\right|^2" />, <TexMath expr="\psi = kd\sin\theta - \Delta\varphi" />;
        they differ somewhat because the measuring circle is not far from the array.
      </p>
      <p>
        <b>Waveguide.</b> Between two metal plates <TexMath expr="w" /> apart, <TexMath expr="E_z" /> must vanish on
        both, so the lowest mode is <TexMath expr="\sin(\pi y/w)" /> and travels only when
        <TexMath expr="\lambda < 2w" />. Below that it decays as <TexMath expr="e^{-\kappa x}" /> with
        <TexMath expr="\kappa = \sqrt{(\pi/w)^2 - k^2}" />, a straight line on the log plot.
      </p>
      <p>
        <b>Lens.</b> The marked cross is the paraxial focus of the thick lens from the lensmaker's equation. The
        brightest point sits noticeably nearer the lens, for two reasons: rays far from the axis focus short
        (spherical aberration), and a lens only ten or so wavelengths wide has a small Fresnel number, which
        pulls the peak of intensity in towards it (the focal shift of diffraction).
      </p>
      <p>
        <b>Faraday cage.</b> Metal bars closer than about half a wavelength act like a solid wall for this
        polarisation; the readout compares the intensity outside with what a bare antenna would give.
      </p>
      <p>
        The tests check that the discrete energy is conserved to 1e-10 in a closed box, a cavity rings at the
        frequency the Yee dispersion relation predicts, plane waves travel at <TexMath expr="c/n" />, reflect from
        glass with amplitude <TexMath expr="(1-n)/(1+n)" /> and from metal with <TexMath expr="-1" />, are absorbed by the
        frame, are blocked by a guide below cut-off, and that a phased array's beam points within 3° of
        <TexMath expr="\arcsin(\Delta\varphi/kd)" />.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.pixel {
  image-rendering: auto;
}
</style>
