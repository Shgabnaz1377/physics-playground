<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import {
  comptonEdge,
  electronAngle,
  electronBeta,
  HC,
  kleinNishina,
  RE2_BARN,
  sampleAngle,
  scatteredEnergy,
  THOMSON,
  totalCrossSection,
} from '@/physics/compton'
import { mulberry32 } from '@/lib/random'
import { comptonSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(comptonSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const spec = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: sctx, size: ssize } = useCanvas2D(spec, () => invalidate())

const BINS = 60
/** Counts of electron kinetic energy and scattered photon energy, each in BINS bins over 0..E. */
let electronHist = new Float64Array(BINS)
let photonHist = new Float64Array(BINS)
/** Counts by scattering angle, 0..180° in 18 bins, for the polar plot. */
const ANG = 18
let angleHist = new Float64Array(ANG)
const scattered = ref(0)
const back = ref(0)
const last = ref<{ theta: number; Ep: number; T: number } | null>(null)
interface Flyer {
  /** Direction, radians from the beam (positive is up on screen). */
  dir: number
  /** Speed as a fraction of c. */
  beta: number
  /** Distance flown, in px. */
  r: number
  photon: boolean
  /** Energy kept, as a fraction of E (photons). */
  keep: number
}
let flyers: Flyer[] = []
let rnd = mulberry32(1)
let due = 0
let clock = 0

function restart() {
  electronHist = new Float64Array(BINS)
  photonHist = new Float64Array(BINS)
  angleHist = new Float64Array(ANG)
  scattered.value = 0
  back.value = 0
  last.value = null
  flyers = []
  rnd = mulberry32(1)
  due = 0
  invalidate()
}

function scatter() {
  const E = p.energy
  const theta = sampleAngle(E, rnd)
  const Ep = scatteredEnergy(E, theta)
  const T = E - Ep
  const side = rnd() < 0.5 ? 1 : -1
  photonHist[Math.min(BINS - 1, Math.floor((Ep / E) * BINS))]!++
  electronHist[Math.min(BINS - 1, Math.floor((T / E) * BINS))]!++
  angleHist[Math.min(ANG - 1, Math.floor((theta / Math.PI) * ANG))]!++
  scattered.value++
  if (theta > Math.PI / 2) back.value++
  last.value = { theta, Ep, T }
  if (flyers.length < 500) {
    flyers.push({ dir: side * theta, beta: 1, r: 0, photon: true, keep: Ep / E })
    flyers.push({ dir: -side * electronAngle(E, theta), beta: electronBeta(T), r: 0, photon: false, keep: 0 })
  }
}

const C_PX = 260 // pixels per second at the speed of light
function step(dt: number) {
  clock += dt
  due += dt * p.rate
  while (due >= 1) {
    due -= 1
    scatter()
  }
  const reach = Math.hypot(size.width, size.height)
  for (const f of flyers) f.r += f.beta * C_PX * dt
  flyers = flyers.filter((f) => f.r < reach)
}

/** Colour of a scattered photon by the share of energy it kept: blue when it kept it all, red when little. */
const photonColour = (keep: number) => `hsl(${10 + 200 * keep}, 85%, ${colors.value.dark ? 62 : 48}%)`

function drawScene() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const cx = w * 0.5
  const cy = h / 2
  // Incoming beam: a wavy line flowing into the electron.
  c.strokeStyle = photonColour(1)
  c.lineWidth = 2
  c.beginPath()
  const lam = 14
  for (let x = 0; x <= cx - 8; x += 2) {
    const y = cy + 4 * Math.sin(((x - clock * C_PX) / lam) * 2 * Math.PI)
    if (x === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  c.stroke()
  // The Klein–Nishina pattern: distance from the electron ∝ dσ/dΩ, mirrored above and below the beam.
  const R = Math.min(w * 0.45, h * 0.46)
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  c.beginPath()
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * 2 * Math.PI
    const th = a <= Math.PI ? a : 2 * Math.PI - a
    const r = R * kleinNishina(p.energy, th)
    const x = cx + r * Math.cos(a)
    const y = cy - r * Math.sin(a)
    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  c.stroke()
  // Scattered photons and recoiling electrons, batched into one path per colour.
  const SHADES = 12
  const shade: Path2D[] = Array.from({ length: SHADES }, () => new Path2D())
  const rings = new Path2D()
  for (const f of flyers) {
    const x = cx + f.r * Math.cos(f.dir)
    const y = cy - f.r * Math.sin(f.dir)
    if (x < -4 || x > w + 4 || y < -4 || y > h + 4) continue
    if (f.photon) {
      const path = shade[Math.min(SHADES - 1, Math.floor(f.keep * SHADES))]!
      path.moveTo(x + 3, y)
      path.arc(x, y, 3, 0, 2 * Math.PI)
    } else {
      rings.moveTo(x + 2.5, y)
      rings.arc(x, y, 2.5, 0, 2 * Math.PI)
    }
  }
  c.strokeStyle = col.muted
  c.lineWidth = 1.5
  c.stroke(rings)
  shade.forEach((path, i) => {
    c.fillStyle = photonColour((i + 0.5) / SHADES)
    c.fill(path)
  })
  // What has been counted so far, on the same scale: the counts in each band of angle, turned
  // into dσ/dΩ by dividing by the solid angle of the band.
  if (scattered.value > 50) {
    const sigma = totalCrossSection(p.energy)
    c.fillStyle = col.fg
    for (let b = 0; b < ANG; b++) {
      const t1 = (b / ANG) * Math.PI
      const t2 = ((b + 1) / ANG) * Math.PI
      const dOmega = 2 * Math.PI * (Math.cos(t1) - Math.cos(t2))
      const est = (angleHist[b]! / scattered.value / dOmega) * sigma
      const r = R * est
      const th = (t1 + t2) / 2
      for (const s of [1, -1]) {
        c.fillRect(cx + r * Math.cos(th) - 3, cy - s * r * Math.sin(th) - 3, 6, 6)
      }
    }
  }
  c.fillStyle = col.accent
  c.beginPath()
  c.arc(cx, cy, 5, 0, 2 * Math.PI)
  c.fill()
  c.font = '11px system-ui, sans-serif'
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.fillText(`${p.energy} keV photons →`, 8, cy - 14)
  c.fillText(w < 500 ? 'line: theory · squares: counted · rings: electrons' : 'line: Klein–Nishina dσ/dΩ · squares: counted · dots: photons, blue to red as they lose energy · rings: electrons', 8, h - 8)
}

let specKey = ''
function drawSpectrum() {
  const c = sctx.value
  if (!c || ssize.width < 10) return
  const w = ssize.width
  const h = ssize.height
  const col = colors.value
  const key = `${scattered.value},${w},${h},${ssize.dpr},${col.bg},${col.fg},${p.energy}`
  if (key === specKey) return
  specKey = key
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const ml = 12
  const mr = 12
  const top = 22
  const bottom = h - 24
  const X = (frac: number) => ml + frac * (w - ml - mr)
  let max = 1
  for (let i = 0; i < BINS; i++) max = Math.max(max, electronHist[i]!, photonHist[i]!)
  const bw = (w - ml - mr) / BINS
  const bar = (hist: Float64Array, fill: string) => {
    c.fillStyle = fill
    for (let i = 0; i < BINS; i++) {
      const v = hist[i]!
      if (!v) continue
      const bh = (v / max) * (bottom - top)
      c.fillRect(X(i / BINS) + 0.5, bottom - bh, bw - 1, bh)
    }
  }
  bar(photonHist, col.dark ? 'rgba(120,170,255,0.55)' : 'rgba(40,100,220,0.45)')
  bar(electronHist, col.dark ? 'rgba(255,170,90,0.75)' : 'rgba(220,110,20,0.6)')
  // The Compton edge.
  const edge = comptonEdge(p.energy) / p.energy
  c.strokeStyle = col.fg
  c.setLineDash([4, 3])
  c.beginPath()
  c.moveTo(X(edge), top - 4)
  c.lineTo(X(edge), bottom)
  c.stroke()
  c.setLineDash([])
  c.strokeStyle = col.muted
  c.beginPath()
  c.moveTo(ml, bottom)
  c.lineTo(w - mr, bottom)
  c.stroke()
  c.font = '11px system-ui, sans-serif'
  c.fillStyle = col.fg
  c.textAlign = edge > 0.6 ? 'right' : 'left'
  c.fillText(`Compton edge ${kev(comptonEdge(p.energy))} keV`, X(edge) + (edge > 0.6 ? -4 : 4), top + 6)
  c.textAlign = 'left'
  c.fillText(w < 500 ? 'energy: electrons (orange), photons (blue)' : 'energy after scattering: electrons (orange), scattered photons (blue)', ml, 13)
  c.fillStyle = col.muted
  const ticks = w < 500 ? 4 : 6
  for (let k = 0; k <= ticks; k++) {
    c.textAlign = k === 0 ? 'left' : k === ticks ? 'right' : 'center'
    const v = (p.energy * k) / ticks
    c.fillText(`${v < 10 && v > 0 ? v.toFixed(1) : Math.round(v)}${k === ticks ? ' keV' : ''}`, X(k / ticks), bottom + 15)
  }
}

function draw() {
  drawScene()
  drawSpectrum()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => p.energy, restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const sigmaRatio = computed(() => totalCrossSection(p.energy) / THOMSON)
const backTheory = computed(() => {
  let s = 0
  const n = 600
  for (let i = 0; i < n; i++) {
    const th = Math.PI / 2 + ((i + 0.5) / n) * (Math.PI / 2)
    s += kleinNishina(p.energy, th) * 2 * Math.PI * Math.sin(th) * (Math.PI / 2 / n)
  }
  return s / totalCrossSection(p.energy)
})
/** keV with enough decimals to show small energies. */
const kev = (x: number) => x.toFixed(x < 10 ? 2 : 1)
const deg = (r: number) => `${((r * 180) / Math.PI).toFixed(0)}°`
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Compton scattering: light bouncing off electrons"
    lede="Fire photons at a free electron. Each one bounces off at a random angle and pays the electron for the recoil, so it comes out with a longer wavelength. The harder the photon, the more it pays and the more it heads forwards."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`${p.energy} keV photons scattering off an electron, with the Klein–Nishina angular pattern.`"
    />
    <canvas ref="spec" class="spec" role="img" :aria-label="`Energy spectrum of electrons and scattered photons, with the Compton edge at ${comptonEdge(p.energy).toFixed(0)} keV.`" />

    <template #readouts>
      <span v-if="last">last: θ <b>{{ deg(last.theta) }}</b>, photon keeps <b>{{ kev(last.Ep) }} keV</b>, electron gets {{ kev(last.T) }} keV</span>
      <span v-else>no photons yet</span>
      <span>λ <b>{{ (HC / p.energy).toFixed(3) }} pm</b>, back-scattered λ {{ (HC / scatteredEnergy(p.energy, Math.PI)).toFixed(3) }} pm</span>
      <span>Compton edge <b>{{ kev(comptonEdge(p.energy)) }} keV</b></span>
      <span>σ <b>{{ (totalCrossSection(p.energy) * RE2_BARN).toFixed(3) }} b</b> = {{ sigmaRatio.toFixed(3) }} × Thomson</span>
      <span>sent backwards <b>{{ scattered ? ((100 * back) / scattered).toFixed(1) : '0' }}%</b> (Klein–Nishina {{ (100 * backTheory).toFixed(1) }}%) of {{ scattered }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.energy" label="Photon energy (keV)" :spec="comptonSpecs.energy" />
      <RangeControl v-model="p.rate" label="Photons per second" :spec="comptonSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        In 1923 Arthur Compton shone X-rays on graphite and found the scattered rays had longer wavelengths, more so the
        further they were turned. Treat light as particles with energy E and momentum E/c, let one hit a free electron at
        rest, and conserving energy and momentum gives the shift exactly:
      </p>
      <TexMath display expr="\lambda' - \lambda = \frac{h}{m_e c}\,(1 - \cos\theta), \qquad E' = \frac{E}{1 + \frac{E}{m_e c^2}(1 - \cos\theta)} ." />
      <p>
        The Compton wavelength h/mₑc is 2.43 pm, so the shift only matters for X-rays and gamma rays. The energy the photon loses
        goes to the electron, which flies off below the beam when the photon goes above it. The most it can take is when the
        photon comes straight back: the Compton edge seen in every gamma-ray detector.
      </p>
      <p>Which angle the photon takes is random, with the odds given by the Klein–Nishina formula, one of the first results of quantum electrodynamics:</p>
      <TexMath display expr="\frac{d\sigma}{d\Omega} = \frac{r_e^2}{2} \left(\frac{E'}{E}\right)^2 \left(\frac{E'}{E} + \frac{E}{E'} - \sin^2\theta\right) ." />
      <p>
        For soft photons E' ≈ E and this is the classical Thomson pattern, (1 + cos²θ)/2, equally forwards and back. Hard photons
        go mostly forwards and scatter less overall. The drawing traces dσ/dΩ around the electron; the squares are the counted
        photons in each band of angle, divided by its solid angle, and settle onto the curve.
      </p>
      <p>
        The electron is free and at rest; in real matter electrons are bound and moving, which blurs the lines a little at low
        energies. The tests check the wavelength shift, momentum conservation, the 477 keV edge of caesium-137, the Thomson limit,
        the 0.256 barn cross-section at 662 keV and the sampled angles.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(280px, 34vw, 420px);
  display: block;
  border-radius: 8px;
}
.spec {
  width: 100%;
  height: 180px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
</style>
