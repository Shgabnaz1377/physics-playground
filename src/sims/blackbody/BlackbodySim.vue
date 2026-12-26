<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { mulberry32 } from '@/lib/random'
import {
  EV,
  bandFraction,
  blackbodyRGB,
  blackbodyXYZ,
  exitance,
  meanPhotonEnergy,
  peakWavelength,
  planck,
  rayleighJeans,
  samplePhotonWavelength,
  totalRadiance,
} from '@/physics/blackbody'
import { wavelengthRGB } from '@/physics/diffraction'
import { blackbodySpecs } from './params'
import { experiments } from './experiments'

const SUN_T = 5772
const BINS = 64
const MAX_DOTS = 260

const { values: p, resetParams } = useUrlParams(blackbodySpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const rnd = mulberry32(1)

/** Right edge of the spectrum, m: five peak wavelengths, and never less than the visible band. */
const xMax = computed(() => Math.max(5 * peakWavelength(p.T), 1000e-9))

// Energy-weighted histogram of sampled photon wavelengths, scaled to compare with B_λ.
const hist = new Float64Array(BINS)
let weightAll = 0
const photons = ref(0)
function clearHist() {
  hist.fill(0)
  weightAll = 0
  photons.value = 0
}
watch(() => [p.T, xMax.value], clearHist)

// Photons in flight from the opening of the furnace.
interface Dot {
  x: number
  y: number
  vx: number
  vy: number
  nm: number
}
const dots: Dot[] = []
let carry = 0
let spawnCarry = 0

function step(dt: number) {
  carry += p.rate * dt
  const n = Math.floor(carry)
  carry -= n
  const dl = xMax.value / BINS
  for (let i = 0; i < n; i++) {
    const l = samplePhotonWavelength(p.T, rnd)
    // Weight by photon energy (∝ 1/λ) so the histogram estimates power, like B_λ.
    const w = 1 / l
    weightAll += w
    const b = Math.floor(l / dl)
    if (b < BINS) hist[b] += w
  }
  photons.value += n
  // A few of them are drawn leaving the furnace.
  spawnCarry += Math.min(n, 90 * dt)
  while (spawnCarry >= 1 && dots.length < MAX_DOTS) {
    spawnCarry -= 1
    const a = (rnd() - 0.5) * 1.3
    const sp = 0.35 + 0.1 * rnd()
    dots.push({ x: 0, y: (rnd() - 0.5) * 0.06, vx: sp * Math.cos(a), vy: sp * Math.sin(a), nm: samplePhotonWavelength(p.T, rnd) * 1e9 })
  }
  if (spawnCarry > 1) spawnCarry = 1
  for (const d of dots) {
    d.x += d.vx * dt
    d.y += d.vy * dt
  }
  for (let i = dots.length - 1; i >= 0; i--) if (dots[i]!.x > 1.2 || Math.abs(dots[i]!.y) > 0.8) dots.splice(i, 1)
}

/** Relative brightness of the glow: luminance against the Sun's, compressed like the eye. */
const SUN_Y = blackbodyXYZ(SUN_T)[1]
const glow = computed(() => {
  const Y = blackbodyXYZ(p.T)[1] / SUN_Y
  return Math.min(1, Math.max(0, Y) ** 0.1)
})
const glowRGB = computed(() => blackbodyRGB(p.T))

function photonColour(nm: number): string | null {
  if (nm < 380 || nm > 780) return null
  const [r, g, b] = wavelengthRGB(nm)
  return `rgb(${Math.round(Math.max(0, r) * 255)},${Math.round(Math.max(0, g) * 255)},${Math.round(Math.max(0, b) * 255)})`
}

function fmtLambda(m: number): string {
  const nm = m * 1e9
  return nm >= 3000 ? `${(nm / 1000).toFixed(nm >= 30_000 ? 0 : 1)} µm` : `${Math.round(nm)} nm`
}

function layout() {
  const { width: w, height: h } = size
  const narrow = w < 560
  if (narrow) {
    const fh = h * 0.36
    return { furnace: { x: 0, y: 0, w, h: fh }, plot: { x: 46, y: fh + 22, w: w - 60, h: h - fh - 58 } }
  }
  const fw = w * 0.34
  return { furnace: { x: 0, y: 0, w: fw, h }, plot: { x: fw + 54, y: 26, w: w - fw - 70, h: h - 66 } }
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

  // ---- Furnace with an opening, and photons leaving it.
  const F = L.furnace
  const bw = Math.min(F.w * 0.42, F.h * 0.6)
  const bx = F.x + F.w * 0.08
  const by = F.y + F.h / 2 - bw / 2
  const [gr, gg, gb] = glowRGB.value
  const k = glow.value
  c.fillStyle = col.muted
  c.fillRect(bx - 8, by - 8, bw + 16, bw + 16)
  c.fillStyle = `rgb(${Math.round(gr * k * 255)},${Math.round(gg * k * 255)},${Math.round(gb * k * 255)})`
  c.fillRect(bx, by, bw, bw)
  // The opening in the right-hand wall.
  const hx = bx + bw + 8
  const hy = F.y + F.h / 2
  c.fillRect(bx + bw, hy - bw * 0.06, 8, bw * 0.12)
  const span = F.w - (hx - F.x)
  c.save()
  c.beginPath()
  c.rect(F.x, F.y, F.w, F.h)
  c.clip()
  for (const d of dots) {
    const x = hx + d.x * span
    const y = hy + d.y * span
    if (x > F.x + F.w) continue
    const cc = photonColour(d.nm)
    if (cc) {
      c.fillStyle = cc
      c.beginPath()
      c.arc(x, y, 2.6, 0, 2 * Math.PI)
      c.fill()
    } else {
      c.strokeStyle = col.muted
      c.lineWidth = 1
      c.beginPath()
      c.arc(x, y, 2.2, 0, 2 * Math.PI)
      c.stroke()
    }
  }
  c.restore()
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.textBaseline = 'top'
  c.fillText(`cavity at ${Math.round(p.T).toLocaleString('en-GB')} K`, bx - 8, by + bw + 14)
  c.fillText('● visible   ○ infrared or ultraviolet', bx - 8, by + bw + 30)

  // ---- Spectrum.
  const P = L.plot
  const T = p.T
  const xm = xMax.value
  const peak = planck(peakWavelength(T), T)
  let yMax = peak
  if (p.sun) yMax = Math.max(yMax, planck(Math.min(peakWavelength(SUN_T), xm), SUN_T))
  yMax *= 1.15
  const X = (l: number) => P.x + (l / xm) * P.w
  const Y = (b: number) => P.y + P.h - Math.min(1.02, b / yMax) * P.h
  const N = Math.max(60, Math.round(P.w / 2))

  // The visible band, filled under the curve in its own colours.
  const v1 = X(380e-9)
  const v2 = X(750e-9)
  if (v1 < P.x + P.w) {
    const grad = c.createLinearGradient(v1, 0, v2, 0)
    for (let i = 0; i <= 12; i++) {
      const nm = 380 + (370 * i) / 12
      const [r, g, b] = wavelengthRGB(nm)
      grad.addColorStop(i / 12, `rgb(${Math.round(Math.max(0, r) * 255)},${Math.round(Math.max(0, g) * 255)},${Math.round(Math.max(0, b) * 255)})`)
    }
    c.save()
    c.beginPath()
    c.moveTo(v1, P.y + P.h)
    for (let i = 0; i <= 60; i++) {
      const l = 380e-9 + (370e-9 * i) / 60
      c.lineTo(X(l), Y(planck(l, T)))
    }
    c.lineTo(v2, P.y + P.h)
    c.closePath()
    c.globalAlpha = 0.55
    c.fillStyle = grad
    c.fill()
    c.restore()
    c.globalAlpha = 0.06
    c.fillStyle = grad
    c.fillRect(v1, P.y, v2 - v1, P.h)
    c.globalAlpha = 1
  }

  // Histogram of the sampled photons.
  if (weightAll > 0) {
    const dl = xm / BINS
    const scale = totalRadiance(T) / (weightAll * dl)
    c.fillStyle = col.series[1]
    c.globalAlpha = 0.35
    for (let b = 0; b < BINS; b++) {
      const v = hist[b]! * scale
      const y = Y(v)
      c.fillRect(X(b * dl) + 0.5, y, Math.max(1, X(dl) - P.x - 1), P.y + P.h - y)
    }
    c.globalAlpha = 1
  }

  // Axes.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(P.x, P.y)
  c.lineTo(P.x, P.y + P.h)
  c.lineTo(P.x + P.w, P.y + P.h)
  c.stroke()
  c.fillStyle = col.muted
  c.textAlign = 'center'
  c.textBaseline = 'top'
  const tickStep = niceStep(xm / Math.max(2, Math.min(5, P.w / 90)))
  for (let l = tickStep; l < xm - 0.4 * tickStep; l += tickStep) {
    c.fillText(fmtLambda(l), X(l), P.y + P.h + 4)
    c.strokeStyle = col.grid
    c.beginPath()
    c.moveTo(X(l), P.y + P.h)
    c.lineTo(X(l), P.y + P.h + 3)
    c.stroke()
  }
  c.textAlign = 'right'
  c.fillText('wavelength λ', P.x + P.w, P.y + P.h + 20)
  c.save()
  c.translate(P.x - 10, P.y + P.h / 2)
  c.rotate(-Math.PI / 2)
  c.textAlign = 'center'
  c.textBaseline = 'bottom'
  c.fillText('spectral radiance B_λ', 0, 0)
  c.restore()

  const curve = (f: (l: number) => number) => {
    c.beginPath()
    let started = false
    for (let i = 1; i <= N; i++) {
      const l = (i / N) * xm
      const v = f(l)
      if (!Number.isFinite(v)) continue
      const y = Y(v)
      if (!started) {
        c.moveTo(X(l), y)
        started = true
      } else c.lineTo(X(l), y)
    }
    c.stroke()
  }
  if (p.sun) {
    c.strokeStyle = col.series[2]
    c.setLineDash([2, 4])
    c.lineWidth = 2
    curve((l) => planck(l, SUN_T))
  }
  if (p.rj) {
    c.strokeStyle = col.series[3]
    c.setLineDash([6, 4])
    c.lineWidth = 2
    curve((l) => rayleighJeans(l, T))
  }
  c.setLineDash([])
  c.strokeStyle = col.fg
  c.lineWidth = 2.5
  curve((l) => planck(l, T))

  // Peak marker.
  const lp = peakWavelength(T)
  c.strokeStyle = col.accent
  c.lineWidth = 1
  c.setLineDash([3, 3])
  c.beginPath()
  c.moveTo(X(lp), Y(peak))
  c.lineTo(X(lp), P.y + P.h)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = col.fg
  c.textAlign = X(lp) > P.x + P.w * 0.7 ? 'right' : 'left'
  c.textBaseline = 'bottom'
  c.fillText(`peak ${fmtLambda(lp)}`, X(lp) + (c.textAlign === 'left' ? 6 : -6), Y(peak) - 4)

  // Legend.
  c.textAlign = 'right'
  c.textBaseline = 'top'
  let ly = P.y
  const legend = (text: string, color: string) => {
    c.fillStyle = color
    c.fillText(text, P.x + P.w, ly)
    ly += 16
  }
  legend('Planck’s law', col.fg)
  legend('sampled photons (energy)', col.series[1])
  if (p.rj) legend('Rayleigh–Jeans (classical)', col.series[3])
  if (p.sun) legend('the Sun, 5772 K', col.series[2])
}

function niceStep(x: number): number {
  const e = 10 ** Math.floor(Math.log10(x))
  const m = x / e
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function reset() {
  resetParams()
  dots.length = 0
  clearHist()
}

const lp = computed(() => peakWavelength(p.T))
const band = computed(() => {
  const nm = lp.value * 1e9
  return nm < 380 ? 'ultraviolet' : nm <= 750 ? 'visible' : 'infrared'
})
const power = computed(() => {
  const m = exitance(p.T)
  if (m >= 1e9) return `${(m / 1e9).toFixed(2)} GW/m²`
  if (m >= 1e6) return `${(m / 1e6).toFixed(2)} MW/m²`
  if (m >= 1e3) return `${(m / 1e3).toFixed(1)} kW/m²`
  return `${m.toFixed(0)} W/m²`
})
const fractions = computed(() => {
  const vis = bandFraction(380e-9, 750e-9, p.T)
  const uv = bandFraction(1e-12, 380e-9, p.T)
  return { vis, uv, ir: Math.max(0, 1 - vis - uv) }
})
const pct = (f: number) => (f >= 0.1 ? (100 * f).toFixed(0) : f >= 0.001 ? (100 * f).toFixed(1) : f > 0 ? '< 0.1' : '0')
const meanEV = computed(() => meanPhotonEnergy(p.T) / EV)
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Black-body radiation"
    lede="Heat a cavity and look through a small hole. The light that comes out depends only on the temperature: Planck’s law. Photons are drawn one at a time from the quantum distribution, and their histogram builds the curve."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main blackbody"
      role="img"
      :aria-label="`Spectrum of a black body at ${Math.round(p.T)} K, peaking at ${fmtLambda(lp)} in the ${band}, with a histogram of ${photons} sampled photons.`"
    />

    <template #readouts>
      <span>T = <b>{{ Math.round(p.T).toLocaleString('en-GB') }} K</b></span>
      <span>peak b/T = <b>{{ fmtLambda(lp) }}</b> ({{ band }})</span>
      <span>emitted σT⁴ = <b>{{ power }}</b></span>
      <span>visible <b>{{ pct(fractions.vis) }} %</b>, infrared {{ pct(fractions.ir) }} %, ultraviolet {{ pct(fractions.uv) }} %</span>
      <span>mean photon 2.70 kT = <b>{{ meanEV < 0.1 ? `${(meanEV * 1000).toFixed(0)} meV` : `${meanEV.toFixed(2)} eV` }}</b></span>
      <span>photons sampled: {{ photons.toLocaleString('en-GB') }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.T" label="Temperature T" unit="K" :spec="blackbodySpecs.T" />
      <ToggleControl v-model="p.rj" label="Show the classical prediction (Rayleigh–Jeans)" />
      <ToggleControl v-model="p.sun" label="Compare with the Sun (5772 K)" />
      <RangeControl v-model="p.rate" label="Photons sampled per second" :spec="blackbodySpecs.rate" />
    </template>

    <template #explainer>
      <p>
        Light inside a closed, hot cavity comes into equilibrium with the walls, whatever they are made of. A
        small hole lets a sample out, and its spectrum depends only on the temperature. Classical physics gives
        every standing-wave mode an average energy <TexMath expr="kT" />; the number of modes grows as
        <TexMath expr="1/\lambda^4" />, so the predicted radiance diverges at short wavelengths, the
        &ldquo;ultraviolet catastrophe&rdquo;. Planck fixed it in 1900 by letting a mode of frequency
        <TexMath expr="\nu" /> hold energy only in steps of <TexMath expr="h\nu" />:
      </p>
      <TexMath display expr="B_\lambda(T) = \frac{2hc^2}{\lambda^5}\,\frac{1}{e^{hc/\lambda k T} - 1}." />
      <p>
        Its peak moves as <TexMath expr="\lambda_{\max} = b/T" /> with
        <TexMath expr="b = 2.898\ \text{mm K}" /> (Wien's law), and the total power from each square metre is
        <TexMath expr="\sigma T^4" /> (Stefan–Boltzmann). At long wavelengths it reduces to the classical
        <TexMath expr="2ckT/\lambda^4" />.
      </p>
      <h3>Drawing photons</h3>
      <p>
        In terms of <TexMath expr="x = h\nu/kT" />, photon numbers follow
        <TexMath expr="x^2/(e^x - 1) = \sum_n x^2 e^{-nx}" />. So each photon picks a term
        <TexMath expr="n" /> with probability <TexMath expr="1/(n^3\zeta(3))" /> and then a gamma-distributed
        <TexMath expr="x" />: an exact sampler with no rejections. Weighting each by its energy builds the
        histogram that converges on the curve. The glow of the cavity is the spectrum seen through the CIE
        colour-matching functions.
      </p>
      <p>
        The tests check σ and b against their measured values, that the curve integrates to
        <TexMath expr="\sigma T^4/\pi" />, the tabulated fractions below <TexMath expr="\lambda T" />, the
        Rayleigh–Jeans and Wien limits, the photon sampler's mean of <TexMath expr="2.701\,kT" />, energy
        histograms against band integrals, and the colours against the Planckian locus.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.blackbody {
  aspect-ratio: 16 / 9;
  max-height: 600px;
}
@media (max-width: 600px) {
  .blackbody {
    aspect-ratio: 4 / 5;
  }
}
</style>
