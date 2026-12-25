<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { airMass, chromaticity, cosAngle, depth, phase, skyRadiance, transmitted } from '@/physics/sky'
import { daylight, spectrumXYZ, xyzToSrgb } from '@/physics/thinfilm'
import { wavelengthRGB } from '@/physics/diffraction'
import { skySpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(skySpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const plot = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: pctx, size: psize } = useCanvas2D(plot, () => invalidate())

// The sky panorama: azimuth −180°…180° from the Sun across, elevation 0°…90° up, at low resolution.
const W = 144
const H = 54
const img = document.createElement('canvas')
img.width = W
img.height = H
const g = img.getContext('2d')!
const exposure = ref(1)
const sunRgb = ref('rgb(255,255,255)')
/** Zenith sky luminance at this setting compared with a 60° Sun in Earth's air. */
const brightness = ref(1)

let refY = 0
function zenithY(el: number, law: 'rayleigh' | 'grey', th: number) {
  return spectrumXYZ((l) => skyRadiance(l, 90, el, cosAngle(90, 0, el, 0), law, th))[1]
}

function render() {
  if (!refY) refY = zenithY(60, 'rayleigh', 1)
  const el = p.elevation
  const xyz: [number, number, number][] = []
  let max = 0
  // The radiance is the phase function P(θ) times a spectrum that depends only on the
  // elevation looked at, so each row needs one spectral integral, not one per pixel.
  const p0 = phase(0)
  for (let j = 0; j < H; j++) {
    const e = 90 * (1 - (j + 0.5) / H)
    const row = spectrumXYZ((l) => skyRadiance(l, e, el, 0, p.law, p.thickness))
    for (let i = 0; i < W; i++) {
      const a = -180 + (360 * (i + 0.5)) / W
      const k = phase(cosAngle(e, a, el, 0)) / p0
      const v: [number, number, number] = [row[0] * k, row[1] * k, row[2] * k]
      xyz.push(v)
      max = Math.max(max, v[1])
    }
  }
  // Auto-exposure, like a camera: the brightest patch of sky maps to near white.
  const gain = 0.92 / max
  exposure.value = gain
  const data = g.createImageData(W, H)
  xyz.forEach((v, n) => {
    const [r, gg, b] = xyzToSrgb([v[0] * gain, v[1] * gain, v[2] * gain])
    data.data[4 * n] = r * 255
    data.data[4 * n + 1] = gg * 255
    data.data[4 * n + 2] = b * 255
    data.data[4 * n + 3] = 255
  })
  g.putImageData(data, 0, 0)
  const s = spectrumXYZ((l) => transmitted(l, el, p.law, p.thickness))
  const rgb = xyzToSrgb([s[0] / s[1], 1, s[2] / s[1]])
  const m = Math.max(...rgb)
  sunRgb.value = `rgb(${rgb.map((v) => Math.round((v / m) * 255)).join(',')})`
  brightness.value = zenithY(el, p.law, p.thickness) / refY
  invalidate()
}

function drawSky() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  const skyH = h * 0.86
  c.imageSmoothingEnabled = true
  c.drawImage(img, 0, 0, w, skyH)
  // Ground, lit by the sky and the Sun.
  c.fillStyle = col.dark ? '#1f2a20' : '#40553f'
  c.fillRect(0, skyH, w, h - skyH)
  // The Sun, in the middle of the panorama.
  const sy = skyH * (1 - p.elevation / 90)
  const glow = c.createRadialGradient(w / 2, sy, 2, w / 2, sy, 40)
  glow.addColorStop(0, sunRgb.value)
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = glow
  c.beginPath()
  c.arc(w / 2, sy, 40, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = sunRgb.value
  c.beginPath()
  c.arc(w / 2, sy, 9, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = 'rgba(255,255,255,0.75)'
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  const marks: [number, string][] = [
    [-180, 'away from the Sun'],
    [180, 'away from the Sun'],
  ]
  // The quarter marks only where they clear the end labels.
  if (w > 760) marks.push([-90, '90° from the Sun'], [90, '90° from the Sun'])
  for (const [a, label] of marks) {
    const x = ((a + 180) / 360) * w
    c.textAlign = a === -180 ? 'left' : a === 180 ? 'right' : 'center'
    c.fillText(label, a === -180 ? 6 : a === 180 ? w - 6 : x, skyH + 16)
  }
  c.textAlign = 'right'
  c.fillText('zenith', w - 6, 14)
}

function drawPlot() {
  const c = pctx.value
  if (!c || psize.width < 10) return
  const w = psize.width
  const h = psize.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const ml = 36
  const mr = 12
  const mt = 22
  const mb = 26
  const X = (l: number) => ml + ((l - 380) / 400) * (w - ml - mr)
  const Y = (v: number) => h - mb - v * (h - mt - mb)
  // A strip of spectral colours along the axis.
  for (let l = 380; l < 780; l += 4) {
    const s = wavelengthRGB(l + 2)
    c.fillStyle = `rgb(${s.map((u) => Math.round(u * 255)).join(',')})`
    c.fillRect(X(l), h - mb + 2, X(l + 4) - X(l) + 1, 5)
  }
  const curve = (f: (l: number) => number, stroke: string, dash: number[] = []) => {
    let max = 0
    for (let l = 380; l <= 780; l += 5) max = Math.max(max, f(l))
    c.strokeStyle = stroke
    c.lineWidth = 2
    c.setLineDash(dash)
    c.beginPath()
    for (let l = 380; l <= 780; l += 5) {
      if (l === 380) c.moveTo(X(l), Y(f(l) / max))
      else c.lineTo(X(l), Y(f(l) / max))
    }
    c.stroke()
    c.setLineDash([])
  }
  curve(daylight, col.muted, [5, 4])
  curve((l) => daylight(l) * transmitted(l, p.elevation, p.law, p.thickness), '#f0a030')
  curve((l) => daylight(l) * skyRadiance(l, 90, p.elevation, cosAngle(90, 0, p.elevation, 0), p.law, p.thickness), '#5aa0ff')
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  for (const l of [400, 500, 600, 700]) c.fillText(`${l} nm`, X(l), h - 6)
  c.textAlign = 'left'
  c.fillStyle = col.fg
  c.fillText('spectra, each scaled to its peak:', ml, 14)
  const legend: [string, string][] = [
    [col.muted, 'sunlight above the air'],
    ['#f0a030', 'the Sun seen from the ground'],
    ['#5aa0ff', 'the sky overhead'],
  ]
  let x = ml + 190
  for (const [cl, t] of legend) {
    if (x + 150 > w) break
    c.fillStyle = cl
    c.fillRect(x, 6, 10, 10)
    c.fillStyle = col.fg
    c.fillText(t, x + 14, 15)
    x += c.measureText(t).width + 30
  }
}

function draw() {
  drawSky()
  drawPlot()
}

/** Playing sets the Sun, a degree a second, and stops once it reaches the horizon. */
function step(dt: number) {
  const next = p.elevation - dt
  if (next <= 0) {
    p.elevation = 0
    running.value = false
  } else p.elevation = Math.round(next * 1000) / 1000
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.elevation, p.law, p.thickness], render, { immediate: true })

function reset() {
  resetParams()
}

const mass = computed(() => airMass(p.elevation))
const blueThrough = computed(() => 100 * transmitted(450, p.elevation, p.law, p.thickness))
const redThrough = computed(() => 100 * transmitted(650, p.elevation, p.law, p.thickness))
const skyXy = computed(() =>
  chromaticity((l) => skyRadiance(l, 90, p.elevation, cosAngle(90, 0, p.elevation, 0), p.law, p.thickness)),
)
const tau550 = computed(() => depth(550, p.law, p.thickness))
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Why the sky is blue and sunsets are red"
    lede="Sunlight scattered by air molecules, computed colour by colour: a blue sky at noon, an orange Sun at sunset, and a white sky if every colour scattered alike."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`The whole sky with the Sun ${p.elevation} degrees above the horizon, coloured by ${p.law === 'rayleigh' ? 'Rayleigh' : 'colour-blind'} scattering.`"
    />
    <canvas ref="plot" class="plot" role="img" :aria-label="`Spectra of sunlight above the air, the Sun from the ground, and the sky overhead.`" />

    <template #readouts>
      <span>air the sunlight crosses <b>{{ mass.toFixed(1) }}×</b> straight up</span>
      <span>blue (450 nm) getting through <b>{{ blueThrough.toFixed(0) }}%</b>, red (650 nm) <b>{{ redThrough.toFixed(0) }}%</b></span>
      <span>sky overhead <b>{{ (brightness * 100).toFixed(0) }}%</b> as bright as with the Sun at 60°</span>
      <span>zenith colour x, y <b>{{ skyXy[0].toFixed(3) }}, {{ skyXy[1].toFixed(3) }}</b> (white is 0.313, 0.329)</span>
      <span>optical depth at 550 nm <b>{{ tau550.toFixed(3) }}</b></span>
    </template>

    <template #controls>
      <RangeControl v-model="p.elevation" label="Sun's height" unit="°" :spec="skySpecs.elevation" />
      <ChoiceControl
        v-model="p.law"
        label="Scattering"
        :options="skySpecs.law.options"
        :labels="{ rayleigh: 'Rayleigh: 1/λ⁴', grey: 'Same for every colour' }"
      />
      <RangeControl v-model="p.thickness" label="Amount of air" unit="×" :spec="skySpecs.thickness" />
    </template>

    <template #explainer>
      <p>
        Air molecules are far smaller than a wavelength of light. The light's electric field shakes their electrons, which
        re-radiate as tiny antennas, and a small dipole radiates more strongly the faster it is shaken. Lord Rayleigh worked
        out in 1871 that the scattered power goes as
      </p>
      <TexMath display expr="\sigma \propto \frac{1}{\lambda^4} ," />
      <p>
        so violet-blue light at 450 nm is scattered about six times more than red at 700 nm. Sunlight crossing the
        atmosphere sheds some of its blue in every direction; that scattered light, reaching you from all over the sky, is
        the blue sky. Our eyes are weak in violet, and the Sun has less of it, so we see blue rather than violet.
      </p>
      <p>
        Near the horizon sunlight passes through almost forty times as much air as from overhead (the air mass, computed
        here with Kasten and Young's formula). So much blue is lost on the way that the Sun turns orange and red, and the
        sky near it glows warm. Clouds are white because their droplets are much larger than a wavelength and scatter
        every colour about equally: try the grey setting.
      </p>
      <p>
        Each point of the sky is computed by single scattering in a flat atmosphere: sunlight comes down, scatters once
        with Rayleigh's angular pattern (1 + cos²θ), and comes back to you, dimmed both ways. The spectrum is turned into a
        colour with the CIE colour-matching functions, and the picture is auto-exposed like a photograph. Real skies also
        have dust, multiple scattering and ozone, which deepens the twilight blue. The tests check the 1/λ⁴ ratio, the air
        mass, that the noon sky is bluer than white and the setting Sun redder, and that grey scattering gives white.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(260px, 30vw, 380px);
  display: block;
  border-radius: 8px;
}
.plot {
  width: 100%;
  height: 200px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
</style>
