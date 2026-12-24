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
import { useCanvasColors } from '@/composables/useTheme'
import { colourTable, drainingThickness, reflectance, spectrumXYZ, xyzToSrgb, type Layers } from '@/physics/thinfilm'
import { wavelengthRgb } from '@/physics/rainbow'
import { thinfilmSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(thinfilmSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const DEG = Math.PI / 180
/** Thickest film in the pictures, nm, and the colour table's resolution. */
const D_MAX = { soap: 1600, rings: 2000, coating: 400 }
const N_LUT = 800
/** Rings: the lens radius, and the field of view's radius in mm. */
const LENS_R = 1
const RING_MM = 2
/** Soap film clock, seconds; the film is remade every cycle. */
let clock = 0
const CYCLE = 75

const layers = computed<Layers>(() => {
  const theta = p.angle * DEG
  if (p.mode === 'rings') return { nOut: 1.52, nFilm: 1, nSub: 1.52, theta }
  if (p.mode === 'coating') return { nOut: 1, nFilm: p.n, nSub: 1.52, theta }
  return { nOut: 1, nFilm: p.n, nSub: 1, theta }
})

/** Brightness gain so the faint reflections fill the screen: set by the brightest film colour. */
const gain = computed(() => {
  const L = layers.value
  let maxY = 0
  const dMax = D_MAX[p.mode]
  for (let k = 0; k <= 80; k++) maxY = Math.max(maxY, spectrumXYZ((l) => reflectance(l, (dMax * k) / 80, L))[1])
  return 0.75 / Math.max(maxY, 1e-6)
})
const lut = computed(() => colourTable(layers.value, D_MAX[p.mode], N_LUT, gain.value))

/** Top of the spectrum plot: just above the strongest reflection (a quarter-wave film, or bare glass). */
const yTop = computed(() => {
  const L = layers.value
  const st = (L.nOut * Math.sin(L.theta ?? 0)) / L.nFilm
  const qw = 550 / (4 * L.nFilm * Math.sqrt(Math.max(1e-6, 1 - st * st)))
  const peak = Math.max(reflectance(550, 0, L), reflectance(550, qw, L), 0.03)
  const step = peak < 0.08 ? 0.02 : peak < 0.17 ? 0.05 : 0.1
  return Math.ceil((peak * 1.12) / step) * step
})

/** Thickness at a point of the picture, nm: (u, v) in [0, 1]² for soap and coating, r in mm for rings. */
function soapThickness(u: number, v: number, t: number) {
  const swirl = 0.035 * Math.sin(6 * u + t * 0.25) * Math.sin(4 * v + t * 0.17) + 0.015 * Math.sin(13 * u - t * 0.4)
  return drainingThickness(v + swirl * Math.min(1, v * 4), t)
}
const ringThickness = (rmm: number) => ((rmm * 1e-3) ** 2 / (2 * LENS_R)) * 1e9
const coatingThickness = (u: number) => u * D_MAX.coating

const probeD = ref(0)
function updateProbe() {
  if (p.mode === 'soap') probeD.value = soapThickness(0.5, p.at, clock)
  else if (p.mode === 'rings') probeD.value = ringThickness(p.at * RING_MM)
  else probeD.value = coatingThickness(p.at)
}

function step(dt: number) {
  if (p.mode === 'soap' && p.drain) {
    clock += dt
    if (clock > CYCLE) clock = 0
  }
  updateProbe()
}

// Off-screen picture at low resolution, scaled up smoothly.
const off = document.createElement('canvas')
let img: ImageData | null = null
function picture(W: number, H: number) {
  if (!img || img.width !== W || img.height !== H) {
    off.width = W
    off.height = H
    img = new ImageData(W, H)
  }
  const px = img.data
  const L = lut.value
  const dMax = D_MAX[p.mode]
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let d: number
      if (p.mode === 'soap') d = soapThickness(x / (W - 1), y / (H - 1), clock)
      else if (p.mode === 'rings') d = ringThickness(Math.hypot(x - (W - 1) / 2, y - (H - 1) / 2) * ((2 * RING_MM) / (W - 1)))
      else d = coatingThickness(x / (W - 1))
      const k = Math.min(N_LUT, Math.max(0, Math.round((d / dMax) * N_LUT))) * 3
      const i = (y * W + x) * 4
      px[i] = L[k]!
      px[i + 1] = L[k + 1]!
      px[i + 2] = L[k + 2]!
      px[i + 3] = 255
    }
  }
  off.getContext('2d')!.putImageData(img, 0, 0)
}

/** Where the picture sits on the canvas, for clicks. */
let pic = { x: 0, y: 0, w: 1, h: 1 }

function drawPicture(c: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
  const col = colors.value
  const pad = 16
  let pw = w - 2 * pad
  let ph = h - 2 * pad - 18
  if (p.mode === 'rings') pw = ph = Math.min(pw, ph)
  if (p.mode === 'coating') ph = Math.min(ph, pw * 0.5)
  const x0 = ox + (w - pw) / 2
  const y0 = oy + pad + 18 + (h - 2 * pad - 18 - ph) / 2
  pic = { x: x0, y: y0, w: pw, h: ph }
  const res = p.mode === 'coating' ? [200, 8] : p.mode === 'rings' ? [220, 220] : [Math.round(pw / 4), Math.round(ph / 4)]
  picture(Math.max(8, res[0]!), Math.max(8, res[1]!))
  c.save()
  c.beginPath()
  if (p.mode === 'soap') c.ellipse(x0 + pw / 2, y0 + ph / 2, pw / 2, ph / 2, 0, 0, 2 * Math.PI)
  else if (p.mode === 'rings') c.arc(x0 + pw / 2, y0 + ph / 2, pw / 2, 0, 2 * Math.PI)
  else c.rect(x0, y0, pw, ph)
  c.clip()
  c.imageSmoothingEnabled = true
  c.drawImage(off, x0, y0, pw, ph)
  c.restore()
  c.strokeStyle = col.muted
  c.lineWidth = p.mode === 'soap' ? 3 : 1.5
  c.beginPath()
  if (p.mode === 'soap') c.ellipse(x0 + pw / 2, y0 + ph / 2, pw / 2, ph / 2, 0, 0, 2 * Math.PI)
  else if (p.mode === 'rings') c.arc(x0 + pw / 2, y0 + ph / 2, pw / 2, 0, 2 * Math.PI)
  else c.rect(x0, y0, pw, ph)
  c.stroke()
  // The probe.
  let px: number
  let py: number
  if (p.mode === 'soap') {
    px = x0 + pw / 2
    py = y0 + p.at * ph
  } else if (p.mode === 'rings') {
    px = x0 + pw / 2 + (p.at * pw) / 2
    py = y0 + ph / 2
  } else {
    px = x0 + p.at * pw
    py = y0 + ph / 2
  }
  c.strokeStyle = '#fff'
  c.lineWidth = 2.5
  c.beginPath()
  c.arc(px, py, 7, 0, 2 * Math.PI)
  c.stroke()
  c.strokeStyle = '#000'
  c.lineWidth = 1
  c.beginPath()
  c.arc(px, py, 9, 0, 2 * Math.PI)
  c.stroke()
  c.fillStyle = col.fg
  c.font = '600 13px system-ui, sans-serif'
  c.textAlign = 'center'
  const title =
    p.mode === 'soap' ? 'a vertical soap film in white light' : p.mode === 'rings' ? "a lens on flat glass: Newton's rings" : 'a coating on glass, getting thicker to the right'
  c.fillText(title, ox + w / 2, oy + pad + 4)
  c.font = '11px system-ui, sans-serif'
  c.fillStyle = col.muted
  if (p.mode === 'coating') {
    c.textAlign = 'left'
    c.fillText('0 nm (bare glass)', x0, y0 + ph + 16)
    c.textAlign = 'right'
    c.fillText(`${D_MAX.coating} nm`, x0 + pw, y0 + ph + 16)
  } else if (p.mode === 'rings') {
    c.textAlign = 'center'
    c.fillText(`${2 * RING_MM} mm across, lens radius ${LENS_R} m`, ox + w / 2, Math.min(oy + h - 4, y0 + ph + 16))
  } else {
    c.textAlign = 'left'
    c.fillText(p.drain ? `${clock.toFixed(0)} s after it was made` : 'not draining', ox + 10, oy + h - 8)
  }
}

function drawSpectrum(c: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
  const col = colors.value
  const Lm = 46
  const Rm = 14
  const T = 34
  const B = 48
  const L = layers.value
  const d = probeD.value
  const R = (l: number) => reflectance(l, d, L)
  const yMax = yTop.value
  const X = (l: number) => ox + Lm + ((l - 380) / 400) * (w - Lm - Rm)
  const Y = (r: number) => oy + T + (1 - r / yMax) * (h - T - B)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  const tick = yMax <= 0.1 ? 0.02 : yMax <= 0.2 ? 0.05 : yMax <= 0.5 ? 0.1 : 0.2
  const ticks: number[] = []
  for (let r = 0; r <= yMax + 1e-9; r += tick) ticks.push(r)
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'right'
  for (const r of ticks) {
    c.beginPath()
    c.moveTo(X(380), Y(r))
    c.lineTo(X(780), Y(r))
    c.stroke()
    c.fillText(`${Math.round(r * 100)}%`, X(380) - 6, Y(r) + 4)
  }
  // Rainbow strip under the axis.
  for (let l = 380; l < 780; l += 2) {
    const [r, g, b] = wavelengthRgb(l)
    c.fillStyle = `rgb(${r * 255},${g * 255},${b * 255})`
    c.fillRect(X(l), Y(0) + 2, X(l + 2) - X(l) + 0.5, 8)
  }
  c.fillStyle = col.muted
  c.textAlign = 'center'
  for (const l of [400, 500, 600, 700]) c.fillText(String(l), X(l), Y(0) + 24)
  c.fillText('wavelength, nm', ox + Lm + (w - Lm - Rm) / 2, Y(0) + 38)
  // Bare glass for comparison.
  if (p.mode === 'coating') {
    const bare = reflectance(550, 0, L)
    c.strokeStyle = col.muted
    c.setLineDash([5, 4])
    c.beginPath()
    c.moveTo(X(380), Y(bare))
    c.lineTo(X(780), Y(bare))
    c.stroke()
    c.setLineDash([])
    c.textAlign = 'left'
    c.fillText('bare glass', X(390), Y(bare) - 5)
  }
  // The spectrum, filled with its own colours.
  c.save()
  c.beginPath()
  c.moveTo(X(380), Y(0))
  for (let l = 380; l <= 780; l += 2) c.lineTo(X(l), Y(Math.min(yMax, R(l))))
  c.lineTo(X(780), Y(0))
  c.closePath()
  c.clip()
  for (let l = 380; l < 780; l += 2) {
    const [r, g, b] = wavelengthRgb(l)
    c.fillStyle = `rgba(${r * 255},${g * 255},${b * 255},0.5)`
    c.fillRect(X(l), oy + T, X(l + 2) - X(l) + 0.5, h - T - B)
  }
  c.restore()
  c.strokeStyle = col.fg
  c.lineWidth = 2
  c.beginPath()
  for (let l = 380; l <= 780; l += 2) {
    const y = Y(Math.min(yMax, R(l)))
    if (l === 380) c.moveTo(X(l), y)
    else c.lineTo(X(l), y)
  }
  c.stroke()
  // The colour the eye sees, with the same gain as the picture.
  const [X0, Y0, Z0] = spectrumXYZ(R)
  const g = gain.value
  const [r, gg, b] = xyzToSrgb([X0 * g, Y0 * g, Z0 * g])
  const sw = 26
  c.fillStyle = `rgb(${r * 255},${gg * 255},${b * 255})`
  c.fillRect(ox + w - Rm - sw, oy + 4, sw, sw)
  c.strokeStyle = col.muted
  c.lineWidth = 1
  c.strokeRect(ox + w - Rm - sw, oy + 4, sw, sw)
  c.fillStyle = col.fg
  c.font = '600 13px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText(`reflected at ${d.toFixed(0)} nm thick`, ox + Lm, oy + 16)
  c.font = '11px system-ui, sans-serif'
  c.fillStyle = col.muted
  c.textAlign = 'right'
  c.fillText('seen as', ox + w - Rm - sw - 6, oy + 21)
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  c.fillStyle = colors.value.bg
  c.fillRect(0, 0, w, h)
  if (w > 640) {
    const lw = Math.round(w * 0.52)
    drawPicture(c, 0, 0, lw, h)
    drawSpectrum(c, lw, 0, w - lw, h)
  } else {
    const th = Math.round(h * 0.55)
    drawPicture(c, 0, 0, w, th)
    drawSpectrum(c, 0, th, w, h - th)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(
  () => [p.mode, p.n, p.angle, p.at, p.drain],
  () => {
    updateProbe()
    invalidate()
  },
  { immediate: true },
)

function onPointer(e: PointerEvent) {
  if (!(e.buttons & 1) && e.type === 'pointermove') return
  const rect = canvas.value!.getBoundingClientRect()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top
  if (x < pic.x - 10 || x > pic.x + pic.w + 10 || y < pic.y - 10 || y > pic.y + pic.h + 10) return
  const clamp = (u: number) => Math.round(Math.min(1, Math.max(0, u)) * 200) / 200
  if (p.mode === 'soap') p.at = clamp((y - pic.y) / pic.h)
  else if (p.mode === 'rings') p.at = clamp(Math.hypot(x - pic.x - pic.w / 2, y - pic.y - pic.h / 2) / (pic.w / 2))
  else p.at = clamp((x - pic.x) / pic.w)
}

function reset() {
  resetParams()
  clock = 0
  updateProbe()
}

const modeLabels = { soap: 'Soap film', rings: "Newton's rings", coating: 'Lens coating' }
const R550 = computed(() => reflectance(550, probeD.value, layers.value))
const brightest = computed(() => {
  let best = 0
  let bl = 0
  for (let l = 400; l <= 700; l++) {
    const r = reflectance(l, probeD.value, layers.value)
    if (r > best) {
      best = r
      bl = l
    }
  }
  return best < 1e-4 ? '–' : `${bl} nm`
})
const avgVisible = computed(() => {
  let s = 0
  for (let l = 400; l <= 700; l += 5) s += reflectance(l, probeD.value, layers.value)
  return s / 61
})
const order = computed(() => {
  // Half-waves of optical path: 2 n d cos θ_t / λ at 550 nm.
  const L = layers.value
  const st = (L.nOut * Math.sin(L.theta ?? 0)) / L.nFilm
  if (st >= 1) return Number.NaN
  return (2 * L.nFilm * probeD.value * Math.sqrt(1 - st * st)) / 550
})
/** Critical angle in the outer medium, degrees: beyond it nothing enters the film. */
const tirAngle = computed(() => {
  const L = layers.value
  return L.nFilm < L.nOut ? Math.asin(L.nFilm / L.nOut) / DEG : 90
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Thin films: soap bubbles and coated lenses"
    lede="A film thinner than a hair reflects light from its front and back, and the two waves interfere. Watch a soap film drain through its colours, make Newton's rings, and see why coated lenses glint purple."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`${modeLabels[p.mode]}: interference colours, and the reflected spectrum where the film is ${probeD.toFixed(0)} nanometres thick.`"
      @pointerdown="onPointer"
      @pointermove="onPointer"
    />

    <template #readouts>
      <span>thickness at the probe <b>{{ probeD.toFixed(0) }} nm</b></span>
      <template v-if="Number.isFinite(order)">
        <span>path difference <b>{{ order.toFixed(2) }} λ</b> at 550 nm</span>
      </template>
      <span v-else>past {{ tirAngle.toFixed(1) }}° the light is totally reflected inside the glass, so the fringes vanish</span>
      <span>reflects <b>{{ (R550 * 100).toFixed(2) }}%</b> of green light</span>
      <span>brightest at <b>{{ brightest }}</b></span>
      <span v-if="p.mode === 'coating'">average over the visible <b>{{ (avgVisible * 100).toFixed(2) }}%</b> (bare glass 4.26%)</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.mode" label="Film" :options="thinfilmSpecs.mode.options" :labels="modeLabels" />
      <RangeControl v-if="p.mode !== 'rings'" v-model="p.n" label="Film refractive index" :spec="thinfilmSpecs.n" :hint="p.mode === 'soap' ? 'soapy water 1.33' : 'magnesium fluoride 1.38, √1.52 = 1.23 is ideal'" />
      <RangeControl v-model="p.angle" label="Viewing angle" unit="°" :spec="thinfilmSpecs.angle" hint="from straight on" />
      <RangeControl v-model="p.at" label="Probe position" :spec="thinfilmSpecs.at" hint="or click the picture" />
      <ToggleControl v-if="p.mode === 'soap'" v-model="p.drain" label="Let the film drain" />
    </template>

    <template #explainer>
      <p>
        Light meeting a film of index <TexMath expr="n" /> and thickness <TexMath expr="d" /> is partly reflected at the front and
        partly at the back. The back reflection has travelled further, by an optical path
      </p>
      <TexMath display expr="\Delta = 2 n d \cos\theta_t ," />
      <p>
        and for a soap film in air the front reflection is also flipped by half a wave. Where <TexMath expr="\Delta" /> is a
        whole number of wavelengths the two cancel; half-way between they add. Summing every bounce inside the film gives the
        exact (Airy) reflectance with the Fresnel coefficients <TexMath expr="r_1, r_2" /> of the two faces,
      </p>
      <TexMath display expr="R = \frac{r_1^2 + r_2^2 + 2 r_1 r_2 \cos 2\delta}{1 + r_1^2 r_2^2 + 2 r_1 r_2 \cos 2\delta}, \qquad 2\delta = \frac{2\pi \Delta}{\lambda} ," />
      <p>
        worked out for both polarisations and averaged. Each wavelength comes and goes at a different thickness, so white light
        comes back coloured. The colours here come from integrating the reflected spectrum of daylight against the CIE colour
        matching functions of the eye and converting to the screen's sRGB, brightened because a soap film reflects at most 8%.
      </p>
      <p>
        A film far thinner than the light reflects nothing at all: the black film at the top of a soap film just before it
        bursts, only a few molecules thick. Newton's rings are the same effect in the air gap under a lens, whose thickness grows
        as <TexMath expr="r^2/2R" />, so the <TexMath expr="k" />-th dark ring has radius <TexMath expr="\sqrt{k\lambda R}" />. A
        quarter-wave coating of index <TexMath expr="\sqrt{n_\text{glass}}" /> cancels reflection exactly at its design
        wavelength; magnesium fluoride gets close, leaving the faint purple of a camera lens.
      </p>
      <p>
        The tests check the single-surface Fresnel limit, the black film, the quarter-wave maximum and the bound on it, the
        perfect and the magnesium fluoride coatings, the blue shift with angle, Brewster's angle, white and black colours, and the
        radii of Newton's dark rings.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(380px, 40vw, 500px);
  display: block;
  border-radius: 8px;
  cursor: crosshair;
}
@media (max-width: 640px) {
  .stage {
    height: 620px;
  }
}
</style>
