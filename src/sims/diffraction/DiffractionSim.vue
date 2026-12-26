<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { AIRY_FIRST_ZERO, DX, N, aperture, farField, sample, sampleGrid, theory, wavelengthRGB, type ApertureParams } from '@/physics/diffraction'
import { diffractionSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(diffractionSpecs)
// The pattern is static unless the wavelength sweep is on.
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
let sweepDir = 1
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => {
  screenDirty = true
  invalidate()
})

/** Largest grating that fits the aperture plane, with a margin. */
const MAX_WIDTH = N * DX * 0.9

// Keep the geometry possible: slits narrower than their spacing, and the grating inside the plane.
watch(
  () => [p.a, p.d, p.slits, p.shape],
  () => {
    if ((p.shape === 'double' || p.shape === 'grating') && p.a >= p.d) p.a = Math.max(20, p.d - 20)
    if (p.shape === 'grating' && p.slits * p.d > MAX_WIDTH) p.slits = Math.max(2, Math.floor(MAX_WIDTH / p.d))
  },
  { immediate: true },
)

const geometry = computed<ApertureParams>(() => ({ shape: p.shape, a: p.a, d: p.d, slits: p.slits }))
const trans = shallowRef<Float64Array>(new Float64Array(N * N))
const intensity = shallowRef<Float64Array>(new Float64Array(N * N))
let screenDirty = true
let pending = 0

function recompute() {
  // Defer the FFT so the slider stays responsive while it is dragged.
  clearTimeout(pending)
  pending = window.setTimeout(() => {
    trans.value = aperture(geometry.value)
    intensity.value = farField(trans.value)
    screenDirty = true
    invalidate()
  }, 0)
}
watch(geometry, recompute, { immediate: true })
watch(
  () => [p.light, p.lambda, p.range, p.scale],
  () => {
    screenDirty = true
    invalidate()
  },
)

const offScreen = document.createElement('canvas')
const offAperture = document.createElement('canvas')

/** Wavelengths (nm) used for white light, with their colours. */
const WHITE = Array.from({ length: 16 }, (_, i) => 400 + (i * 300) / 15).map((nm) => ({ nm, rgb: wavelengthRGB(nm) }))
const WHITE_NORM = WHITE.reduce((acc, w) => [acc[0]! + w.rgb[0], acc[1]! + w.rgb[1], acc[2]! + w.rgb[2]], [0, 0, 0])

function tone(v: number): number {
  if (p.scale === 'log') return Math.max(0, 1 + Math.log10(Math.max(v, 1e-12)) / 4)
  // A gamma that roughly matches how bright a projected pattern looks.
  return Math.sqrt(Math.max(0, v))
}

let scratch = new Float64Array(0)
let acc = new Float64Array(0)

function renderScreen(w: number, h: number) {
  const W = Math.max(2, Math.round(w / 2))
  const H = Math.max(2, Math.round(h / 2))
  offScreen.width = W
  offScreen.height = H
  const g = offScreen.getContext('2d')!
  const img = g.createImageData(W, H)
  const data = img.data
  const I = intensity.value
  const range = p.range / 1000
  // Screen angles (sin θ) of the pixel centres along each axis.
  const sx = new Float64Array(W)
  const sy = new Float64Array(H)
  for (let x = 0; x < W; x++) sx[x] = ((x + 0.5 - W / 2) / (W / 2)) * range
  for (let y = 0; y < H; y++) sy[y] = ((H / 2 - y - 0.5) / (H / 2)) * range * (H / W)
  const n = W * H
  if (scratch.length !== n) {
    scratch = new Float64Array(n)
    acc = new Float64Array(3 * n)
  }
  const fx = new Float64Array(W)
  const fy = new Float64Array(H)
  const grid = (nm: number) => {
    const l = nm / 1000
    for (let x = 0; x < W; x++) fx[x] = sx[x]! / l
    for (let y = 0; y < H; y++) fy[y] = sy[y]! / l
    return sampleGrid(I, fx, fy, scratch)
  }
  if (p.light === 'laser') {
    const [lr, lg, lb] = wavelengthRGB(p.lambda)
    const v = grid(p.lambda)
    for (let k = 0; k < n; k++) {
      const t = tone(v[k]!) * 255
      data[4 * k] = Math.min(255, lr * t)
      data[4 * k + 1] = Math.min(255, lg * t)
      data[4 * k + 2] = Math.min(255, lb * t)
      data[4 * k + 3] = 255
    }
  } else {
    acc.fill(0)
    for (const wl of WHITE) {
      const v = grid(wl.nm)
      const [r, g2, b] = wl.rgb
      for (let k = 0; k < n; k++) {
        const s = v[k]!
        if (s === 0) continue
        acc[3 * k] += r * s
        acc[3 * k + 1] += g2 * s
        acc[3 * k + 2] += b * s
      }
    }
    for (let k = 0; k < n; k++) {
      data[4 * k] = Math.min(255, tone(acc[3 * k]! / WHITE_NORM[0]!) * 255)
      data[4 * k + 1] = Math.min(255, tone(acc[3 * k + 1]! / WHITE_NORM[1]!) * 255)
      data[4 * k + 2] = Math.min(255, tone(acc[3 * k + 2]! / WHITE_NORM[2]!) * 255)
      data[4 * k + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)

  // The aperture, central 2.56 mm, as a small inset.
  const M = 256
  offAperture.width = M
  offAperture.height = M
  const ga = offAperture.getContext('2d')!
  const ia = ga.createImageData(M, M)
  const t = trans.value
  for (let y = 0; y < M; y++) {
    for (let x = 0; x < M; x++) {
      const v = t[(y + (N - M) / 2) * N + x + (N - M) / 2]!
      const k = 4 * (y * M + x)
      ia.data[k] = ia.data[k + 1] = ia.data[k + 2] = 30 + 225 * v
      ia.data[k + 3] = 255
    }
  }
  ga.putImageData(ia, 0, 0)
}

function layout() {
  const { width: w, height: h } = size
  const prof = Math.min(150, h * 0.32)
  return { screen: { x: 0, y: 0, w, h: h - prof }, profile: { x: 44, y: h - prof + 14, w: w - 60, h: prof - 40 } }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  const L = layout()
  if (screenDirty) {
    renderScreen(L.screen.w, L.screen.h)
    screenDirty = false
  }
  c.imageSmoothingEnabled = true
  c.drawImage(offScreen, L.screen.x, L.screen.y, L.screen.w, L.screen.h)
  // Scale bar: millimetres on a screen 1 m away (= milliradians).
  c.fillStyle = 'rgba(255,255,255,0.75)'
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  const mmPerPx = (2 * p.range) / L.screen.w
  const bar = [1, 2, 5, 10, 20, 50].find((v) => v / mmPerPx > 60) ?? 50
  const barPx = bar / mmPerPx
  c.fillRect(L.screen.w - barPx - 12, L.screen.h - 14, barPx, 2)
  c.textAlign = 'right'
  c.fillText(`${bar} mm at 1 m`, L.screen.w - 12, L.screen.h - 30)
  c.textAlign = 'left'
  // Aperture inset.
  const inset = Math.min(110, L.screen.h * 0.45)
  c.imageSmoothingEnabled = false
  c.drawImage(offAperture, 10, 10, inset, inset)
  c.strokeStyle = 'rgba(255,255,255,0.5)'
  c.strokeRect(10, 10, inset, inset)
  c.fillText('aperture (2.56 mm)', 10, inset + 14)

  // Profile along the horizontal axis, with theory for the laser.
  const P = L.profile
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(P.x, P.y + P.h)
  c.lineTo(P.x + P.w, P.y + P.h)
  c.stroke()
  const lam = (p.light === 'laser' ? p.lambda : 550) / 1000
  const range = p.range / 1000
  const n = Math.max(2, Math.round(P.w))
  const Y = (v: number) => P.y + P.h - (p.scale === 'log' ? Math.max(0, 1 + Math.log10(Math.max(v, 1e-12)) / 4) : v) * P.h
  c.strokeStyle = col.series[0]
  c.lineWidth = 2
  c.beginPath()
  for (let i = 0; i <= n; i++) {
    const sx = (i / n - 0.5) * 2 * range
    const v = sample(intensity.value, sx / lam, 0)
    if (i) c.lineTo(P.x + (i / n) * P.w, Y(v))
    else c.moveTo(P.x, Y(v))
  }
  c.stroke()
  c.strokeStyle = col.series[1]
  c.setLineDash([4, 4])
  c.lineWidth = 1.5
  c.beginPath()
  for (let i = 0; i <= n; i++) {
    const sx = (i / n - 0.5) * 2 * range
    const v = theory(geometry.value, sx / lam)
    if (i) c.lineTo(P.x + (i / n) * P.w, Y(v))
    else c.moveTo(P.x, Y(v))
  }
  c.stroke()
  c.setLineDash([])
  c.fillStyle = col.muted
  c.textBaseline = 'top'
  c.fillText(`intensity across the centre${p.light === 'white' ? ' (at 550 nm)' : ''}`, P.x, P.y - 12)
  c.fillStyle = col.series[1]
  c.textAlign = 'right'
  c.fillText('theory', P.x + P.w, P.y - 12)
  c.textAlign = 'left'
  c.fillStyle = col.muted
  c.fillText(`−${p.range} mm`, P.x, P.y + P.h + 3)
  c.textAlign = 'right'
  c.fillText(`+${p.range} mm`, P.x + P.w, P.y + P.h + 3)
  c.textAlign = 'center'
  c.fillText('0', P.x + P.w / 2, P.y + P.h + 3)
  c.textAlign = 'left'
}

function step(dt: number) {
  if (!p.sweep || p.light !== 'laser') return
  let nm = p.lambda + sweepDir * dt * 60
  if (nm >= 700) {
    nm = 700
    sweepDir = -1
  } else if (nm <= 400) {
    nm = 400
    sweepDir = 1
  }
  p.lambda = Math.round(nm)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function reset() {
  resetParams()
}

// Readouts: where the features land on a screen 1 m away (mm = mrad).
const lamUm = computed(() => (p.light === 'laser' ? p.lambda : 550) / 1000)
const firstZero = computed(() => {
  const k = p.shape === 'circle' ? AIRY_FIRST_ZERO : 1
  return (k * lamUm.value * 1000) / p.a
})
const fringe = computed(() => (lamUm.value * 1000) / p.d)
const shapeLabels = { slit: 'Single slit', double: 'Double slit', grating: 'Grating (N slits)', circle: 'Round hole', square: 'Square hole' }
const lightLabels = { laser: 'Laser (one wavelength)', white: 'White light' }
const scaleLabels = { eye: 'As the eye sees it', log: 'Logarithmic (faint detail)' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Diffraction and interference"
    lede="Shine light through slits or a small hole and look at a distant screen. The pattern is the Fourier transform of the aperture: one 2D FFT gives it for every colour at once. Change the slits, switch to white light, or sweep the laser through the spectrum."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main diffraction"
      role="img"
      :aria-label="`Far-field diffraction pattern of a ${shapeLabels[p.shape].toLowerCase()} in ${p.light === 'laser' ? `${p.lambda} nm laser light` : 'white light'}, with the intensity profile across the centre.`"
    />

    <template #readouts>
      <span>λ = <b>{{ p.light === 'laser' ? `${p.lambda} nm` : '400–700 nm' }}</b></span>
      <span v-if="p.shape === 'circle'">first dark ring 1.22 λ/D = <b>{{ firstZero.toFixed(2) }} mm</b> at 1 m</span>
      <span v-else>envelope's first zero λ/a = <b>{{ firstZero.toFixed(2) }} mm</b> at 1 m</span>
      <span v-if="p.shape === 'double' || p.shape === 'grating'">orders every λ/d = <b>{{ fringe.toFixed(2) }} mm</b><template v-if="p.d % p.a === 0">; order {{ p.d / p.a }} is missing (d = {{ p.d / p.a }}a)</template></span>
      <span v-if="p.shape === 'grating'">resolving power N m = <b>{{ p.slits }}</b> in first order (Δλ ≈ {{ Math.round((p.light === 'laser' ? p.lambda : 550) / p.slits) }} nm)</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.shape" label="Aperture" :options="diffractionSpecs.shape.options" :labels="shapeLabels" />
      <RangeControl v-model="p.a" :label="p.shape === 'circle' ? 'Hole diameter D' : p.shape === 'square' ? 'Hole side a' : 'Slit width a'" unit="µm" :spec="diffractionSpecs.a" />
      <RangeControl v-if="p.shape === 'double' || p.shape === 'grating'" v-model="p.d" label="Slit spacing d" unit="µm" :spec="diffractionSpecs.d" />
      <RangeControl v-if="p.shape === 'grating'" v-model="p.slits" label="Number of slits N" :spec="diffractionSpecs.slits" />
      <ChoiceControl v-model="p.light" label="Light" :options="diffractionSpecs.light.options" :labels="lightLabels" />
      <RangeControl v-if="p.light === 'laser'" v-model="p.lambda" label="Wavelength λ" unit="nm" :spec="diffractionSpecs.lambda" />
      <ToggleControl v-if="p.light === 'laser'" v-model="p.sweep" label="Sweep the wavelength" />
      <RangeControl v-model="p.range" label="Screen half-width (1 m away)" unit="mm" :spec="diffractionSpecs.range" />
      <ChoiceControl v-model="p.scale" label="Brightness" :options="diffractionSpecs.scale.options" :labels="scaleLabels" />
    </template>

    <template #explainer>
      <p>
        Every point of the aperture sends out a wavelet (Huygens' principle). Far away, the wavelets that
        reach the direction <TexMath expr="\theta" /> differ in phase by an amount proportional to their
        position across the aperture, so the field there is a sum of
        <TexMath expr="e^{-2\pi i x \sin\theta/\lambda}" /> over the open area: the Fourier transform of the
        aperture's transmission <TexMath expr="t(x, y)" />,
      </p>
      <TexMath display expr="I(\theta_x, \theta_y) \propto \left| \iint t(x, y)\, e^{-2\pi i (x \sin\theta_x + y \sin\theta_y)/\lambda}\, dx\, dy \right|^2." />
      <p>
        A slit of width <TexMath expr="a" /> gives <TexMath expr="\mathrm{sinc}^2(\pi a \sin\theta/\lambda)" />
        with zeros at <TexMath expr="\sin\theta = m\lambda/a" />. Two slits a distance
        <TexMath expr="d" /> apart multiply it by <TexMath expr="\cos^2(\pi d \sin\theta/\lambda)" />,
        and <TexMath expr="N" /> slits by
        <TexMath expr="\left[\frac{\sin(N\pi d\sin\theta/\lambda)}{N\sin(\pi d\sin\theta/\lambda)}\right]^2" />,
        whose orders at <TexMath expr="\sin\theta = m\lambda/d" /> sharpen as <TexMath expr="N" /> grows. A
        round hole of diameter <TexMath expr="D" /> gives the Airy pattern
        <TexMath expr="[2J_1(x)/x]^2" /> with <TexMath expr="x = \pi D \sin\theta/\lambda" />, whose first
        dark ring at <TexMath expr="1.22\,\lambda/D" /> limits the resolution of every telescope and camera.
      </p>
      <h3>How it is computed</h3>
      <p>
        The aperture is a 512 × 512 grid of 10 µm cells (5.12 mm across), each holding the open fraction of
        its area. One 2D FFT gives <TexMath expr="|T(f_x, f_y)|^2" /> as a function of spatial frequency;
        each wavelength then only rescales it, <TexMath expr="f = \sin\theta/\lambda" />, so white light is
        16 wavelengths read from the same transform. The dashed curve is the formula above, and the solid
        curve is the computed pattern.
      </p>
      <p>
        The tests check the FFT against a direct DFT and Parseval's theorem; the single slit's sinc² to
        1e-3 with zeros at <TexMath expr="m\lambda/a" /> and a first side lobe of 4.7 %; double-slit fringes
        and missing orders; a grating's orders and the zero at <TexMath expr="\lambda/Nd" />; and the Airy
        disc's first dark ring at <TexMath expr="1.22\,\lambda/D" /> within 2 %.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.diffraction {
  aspect-ratio: 16 / 10;
  max-height: 620px;
}
@media (max-width: 600px) {
  .diffraction {
    aspect-ratio: 4 / 5;
  }
}
</style>
