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
import {
  collectedFraction,
  frequency,
  H_EV,
  maxKinetic,
  METALS,
  photonEnergy,
  photonRate,
  stepElectron,
  thresholdWavelength,
} from '@/physics/photoelectric'
import { wavelengthRGB } from '@/physics/diffraction'
import { mulberry32 } from '@/lib/random'
import { photoelectricSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(photoelectricSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const plots = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: pctx, size: psize } = useCanvas2D(plots, () => invalidate())

const metal = computed(() => METALS[p.metal])
const E = computed(() => photonEnergy(p.nm))
const kMax = computed(() => maxKinetic(p.nm, metal.value.phi))
/** Each photon that can free an electron does so with this chance, for the picture. */
const YIELD = 0.6
/** Photons drawn per second at full power and 400 nm. */
const RATE = 90
const photonsPerSecond = computed(() => RATE * photonRate(p.power / 100, p.nm))
const expected = computed(() => (kMax.value > 0 ? photonsPerSecond.value * YIELD * collectedFraction(p.V, kMax.value) : 0))

const rnd = mulberry32(3)
interface Photon {
  f: number
  y: number
}
interface El {
  x: number
  v: number
  y: number
  vy: number
}
let photons: Photon[] = []
let electrons: El[] = []
let owed = 0
let arrived = 0
let clock = 0
const measured = ref(0)

function clear() {
  photons = []
  electrons = []
  arrived = 0
  clock = 0
  measured.value = 0
  invalidate()
}

function step(dt: number) {
  owed += photonsPerSecond.value * dt
  while (owed >= 1) {
    owed -= 1
    photons.push({ f: 0, y: 0.15 + 0.7 * rnd() })
  }
  const keepP: Photon[] = []
  for (const ph of photons) {
    ph.f += dt * 2.2
    if (ph.f < 1) keepP.push(ph)
    else if (kMax.value > 0 && rnd() < YIELD) {
      // Energies spread evenly up to hf − φ, aimed straight out with a little sideways scatter.
      electrons.push({ x: 0, v: Math.sqrt(kMax.value * rnd()), y: ph.y, vy: 0.08 * (rnd() - 0.5) })
    }
  }
  photons = keepP
  const keepE: El[] = []
  for (const e of electrons) {
    const s = { x: e.x, v: e.v }
    stepElectron(s, p.V, dt)
    e.x = s.x
    e.v = s.v
    e.y += e.vy * dt
    if (e.x >= 1) arrived++
    else if (e.x >= 0) keepE.push(e)
  }
  electrons = keepE.length > 1500 ? keepE.slice(-1500) : keepE
  clock += dt
  if (clock >= 1) {
    // A one-second ammeter, smoothed.
    measured.value = measured.value * 0.5 + (arrived / clock) * 0.5
    arrived = 0
    clock = 0
  }
}

function lightColour(alpha: number) {
  if (p.nm < 380) return `rgba(176, 150, 255, ${alpha})`
  if (p.nm > 780) return `rgba(170, 60, 60, ${alpha})`
  const [r, g, b] = wavelengthRGB(p.nm)
  return `rgba(${Math.round(255 * r)}, ${Math.round(255 * g)}, ${Math.round(255 * b)}, ${alpha})`
}

function drawTube() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const x0 = w * 0.3
  const x1 = w * 0.78
  const yT = h * 0.16
  const yB = h * 0.76
  // Glass tube.
  c.strokeStyle = col.grid
  c.lineWidth = 2
  c.beginPath()
  c.roundRect(x0 - 40, yT - 20, x1 - x0 + 80, yB - yT + 40, 30)
  c.stroke()
  // Plates.
  c.fillStyle = col.muted
  c.fillRect(x0 - 8, yT, 8, yB - yT)
  c.fillRect(x1, yT, 8, yB - yT)
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillStyle = col.fg
  c.fillText(metal.value.name, x0 - 4, yB + 34)
  c.fillText('collector', x1 + 4, yB + 34)
  // The lamp and its beam.
  // The lamp shines in through the top of the tube onto the emitter's inner face.
  const lx = x0 + (x1 - x0) * 0.42
  const ly = 14
  if (p.power > 0) {
    c.fillStyle = lightColour(0.06 + 0.1 * (p.power / 100))
    c.beginPath()
    c.moveTo(lx - 8, ly)
    c.lineTo(lx + 8, ly)
    c.lineTo(x0, yB)
    c.lineTo(x0, yT)
    c.closePath()
    c.fill()
  }
  c.fillStyle = lightColour(1)
  c.beginPath()
  c.arc(lx, ly, 9, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.fillText(`${p.nm} nm${p.nm < 380 ? ' (ultraviolet)' : p.nm > 750 ? ' (infrared)' : ''}`, lx + 16, ly + 4)
  // Photons as short wave packets along the beam.
  c.strokeStyle = lightColour(0.95)
  c.lineWidth = 1.4
  const waves = Math.max(2, Math.min(8, 1600 / p.nm))
  for (const ph of photons) {
    const tx = x0
    const ty = yT + ph.y * (yB - yT)
    const px = lx + (tx - lx) * ph.f
    const py = ly + (ty - ly) * ph.f
    const ang = Math.atan2(ty - ly, tx - lx)
    c.beginPath()
    for (let i = 0; i <= 16; i++) {
      const u = i / 16
      const along = -16 * u
      const side = 3.5 * Math.sin(u * waves * Math.PI)
      const X = px + along * Math.cos(ang) - side * Math.sin(ang)
      const Y = py + along * Math.sin(ang) + side * Math.cos(ang)
      if (i) c.lineTo(X, Y)
      else c.moveTo(X, Y)
    }
    c.stroke()
  }
  // Electrons.
  c.fillStyle = col.accent
  for (const e of electrons) {
    const X = x0 + e.x * (x1 - x0)
    const Y = yT + Math.max(0.02, Math.min(0.98, e.y)) * (yB - yT)
    c.fillRect(X - 1.8, Y - 1.8, 3.6, 3.6)
  }
  // The circuit: battery and ammeter below the tube.
  const yc = h - 8
  c.strokeStyle = col.muted
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(x0 - 4, yB)
  c.lineTo(x0 - 4, yB + 18)
  c.moveTo(x1 + 4, yB)
  c.lineTo(x1 + 4, yB + 18)
  c.stroke()
  c.fillStyle = col.fg
  c.textAlign = 'center'
  c.fillText(
    `${p.V > 0 ? '+' : ''}${p.V.toFixed(2)} V on the collector · ${measured.value.toFixed(0)} electrons/s arriving`,
    (x0 + x1) / 2,
    yc,
  )
  // Field direction hint.
  if (Math.abs(p.V) > 0.01) {
    c.fillStyle = col.muted
    c.fillText(p.V < 0 ? '← field pushes electrons back' : 'field pulls electrons across →', (x0 + x1) / 2, yB + 14)
  }
}

function drawPlots() {
  const c = pctx.value
  if (!c || psize.width < 10) return
  const w = psize.width
  const h = psize.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const wide = w > 620
  const boxes = wide
    ? [
        [0, 0, w / 2, h],
        [w / 2, 0, w / 2, h],
      ]
    : [
        [0, 0, w, h / 2],
        [0, h / 2, w, h / 2],
      ]
  c.font = '11px system-ui, sans-serif'
  // Current against voltage.
  {
    const [bx, by, bw, bh] = boxes[0]!
    const ml = bx + 40
    const mr = bx + bw - 12
    const mt = by + 24
    const mb = by + bh - 26
    const sat = RATE * photonRate(1, 800) * YIELD
    const X = (V: number) => ml + ((V + 6) / 10) * (mr - ml)
    const Y = (I: number) => mb - (I / sat) * (mb - mt)
    axes(c, ml, mr, mt, mb, col)
    c.fillStyle = col.muted
    c.textAlign = 'center'
    for (const V of [-6, -4, -2, 0, 2, 4]) c.fillText(`${V}`, X(V), mb + 14)
    c.fillText('collector voltage (V)', (ml + mr) / 2, by + bh - 2)
    c.textAlign = 'left'
    c.fillStyle = col.fg
    c.fillText('current: electrons per second', ml, by + 14)
    c.strokeStyle = col.accent
    c.lineWidth = 2
    c.beginPath()
    for (let i = 0; i <= 200; i++) {
      const V = -6 + (i / 200) * 10
      const I = kMax.value > 0 ? photonsPerSecond.value * YIELD * collectedFraction(V, kMax.value) : 0
      if (i) c.lineTo(X(V), Y(I))
      else c.moveTo(X(V), Y(I))
    }
    c.stroke()
    if (kMax.value > 0 && kMax.value < 6) {
      c.strokeStyle = col.series[1]!
      c.setLineDash([4, 4])
      c.beginPath()
      c.moveTo(X(-kMax.value), mt)
      c.lineTo(X(-kMax.value), mb)
      c.stroke()
      c.setLineDash([])
      c.fillStyle = col.series[1]!
      c.textAlign = 'left'
      c.fillText(`stopping −${kMax.value.toFixed(2)} V`, X(-kMax.value) + 4, mt + 12)
    }
    c.fillStyle = col.fg
    c.beginPath()
    c.arc(X(p.V), Y(expected.value), 5, 0, 2 * Math.PI)
    c.fill()
  }
  // Millikan: stopping voltage against frequency, for every metal.
  {
    const [bx, by, bw, bh] = boxes[1]!
    const ml = bx + 40
    const mr = bx + bw - 12
    const mt = by + 24
    const mb = by + bh - 26
    const fMax = 2.0e15
    const X = (f: number) => ml + (f / fMax) * (mr - ml)
    const Y = (V: number) => mb - (V / 8) * (mb - mt)
    axes(c, ml, mr, mt, mb, col)
    c.fillStyle = col.muted
    c.textAlign = 'center'
    for (const f of [0, 0.5, 1, 1.5, 2]) c.fillText(`${f}`, X(f * 1e15), mb + 14)
    c.fillText('light frequency (10¹⁵ Hz)', (ml + mr) / 2, by + bh - 2)
    c.textAlign = 'right'
    for (const V of [0, 2, 4, 6, 8]) c.fillText(`${V}`, ml - 5, Y(V) + 4)
    c.textAlign = 'left'
    c.fillStyle = col.fg
    c.fillText('stopping voltage (V): slope h/e', ml, by + 14)
    for (const [key, m] of Object.entries(METALS)) {
      const f0 = frequency(thresholdWavelength(m.phi))
      const mine = key === p.metal
      c.strokeStyle = mine ? col.accent : col.grid
      c.lineWidth = mine ? 2 : 1
      c.beginPath()
      c.moveTo(X(f0), Y(0))
      c.lineTo(X(fMax), Y(H_EV * fMax - m.phi))
      c.stroke()
    }
    const f = frequency(p.nm)
    if (f <= fMax) {
      c.fillStyle = kMax.value > 0 ? col.fg : col.muted
      c.beginPath()
      c.arc(X(f), Y(Math.min(8, kMax.value)), 5, 0, 2 * Math.PI)
      c.fill()
    }
  }
}

function axes(c: CanvasRenderingContext2D, ml: number, mr: number, mt: number, mb: number, col: { grid: string }) {
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(ml, mt)
  c.lineTo(ml, mb)
  c.lineTo(mr, mb)
  c.stroke()
}

function draw() {
  drawTube()
  drawPlots()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.metal, p.nm, p.power, p.V], () => invalidate())
watch(() => [p.metal, p.nm], clear)

function reset() {
  resetParams()
  clear()
}

const threshold = computed(() => thresholdWavelength(metal.value.phi))
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="The photoelectric effect"
    lede="Shine light on a metal and electrons fly off, but only if the light's colour is right, never because it is bright. Change the wavelength, brightness and voltage, and find Planck's constant."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`${p.nm} nanometre light on ${metal.name}: ${kMax > 0 ? `electrons leave with up to ${kMax.toFixed(2)} electronvolts` : 'no electrons are freed'}.`"
    />
    <canvas
      ref="plots"
      class="plots"
      role="img"
      :aria-label="`Current against collector voltage, and stopping voltage against frequency for six metals.`"
    />

    <template #readouts>
      <span>photon energy <b>{{ E.toFixed(2) }} eV</b></span>
      <span>{{ metal.name }} work function <b>{{ metal.phi.toFixed(2) }} eV</b></span>
      <span v-if="kMax > 0">fastest electrons <b>{{ kMax.toFixed(2) }} eV</b>, stopped by <b>−{{ kMax.toFixed(2) }} V</b></span>
      <span v-else>no electrons: light must be shorter than <b>{{ threshold.toFixed(0) }} nm</b></span>
      <span>current <b>{{ expected.toFixed(1) }}</b> electrons/s</span>
    </template>

    <template #controls>
      <ChoiceControl
        v-model="p.metal"
        label="Metal"
        :options="photoelectricSpecs.metal.options"
        :labels="{ caesium: 'Caesium', sodium: 'Sodium', potassium: 'Potassium', zinc: 'Zinc', copper: 'Copper', platinum: 'Platinum' }"
      />
      <RangeControl v-model="p.nm" label="Wavelength" unit="nm" :spec="photoelectricSpecs.nm" />
      <RangeControl v-model="p.power" label="Brightness" unit="%" :spec="photoelectricSpecs.power" />
      <RangeControl v-model="p.V" label="Collector voltage" unit="V" :spec="photoelectricSpecs.V" />
    </template>

    <template #explainer>
      <p>
        In 1887 Heinrich Hertz noticed that ultraviolet light helped sparks jump. Philipp Lenard then found that light frees
        electrons from metals in a way waves could not explain: making the light brighter gave more electrons, but never
        faster ones, and below a certain frequency there were none at all, however bright the light.
      </p>
      <p>
        In 1905 Einstein proposed that light comes in packets of energy hf. One photon frees one electron, which must pay
        the metal's work function φ to escape and keeps the rest:
      </p>
      <TexMath display expr="K_\text{max} = hf - \varphi = eV_\text{stop} ." />
      <p>
        Make the collector negative and only electrons with more than eV of energy reach it; at the stopping voltage even
        the fastest turn back. Robert Millikan set out to disprove Einstein and spent ten years measuring V_stop against f
        for different metals. He found straight lines, all with slope h/e, and the best value of Planck's constant of his
        time. Einstein's Nobel Prize was for this law, not for relativity.
      </p>
      <p>
        Here electrons leave the plate with energies spread evenly up to K_max and cross a gap with a uniform field, so the
        current falls in a straight line to zero at the stopping voltage. Real tubes round the corner off, because electrons
        come out at all angles and from below the surface. At fixed power, red light carries more photons than blue, which
        is why the saturated current grows with wavelength.
      </p>
      <p>
        The tests check the photon energies and thresholds, that red light frees nothing from zinc at any brightness, the
        slope h/e and intercept −φ of Millikan's lines, and that a simulated electron crosses exactly when its energy beats
        the retarding voltage.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(300px, 32vw, 420px);
  display: block;
  border-radius: 8px;
}
.plots {
  width: 100%;
  height: 230px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
@media (max-width: 640px) {
  .stage {
    height: 300px;
  }
  .plots {
    height: 420px;
  }
}
</style>
