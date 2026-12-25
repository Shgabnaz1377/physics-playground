<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { RollingSeries } from '@/lib/series'
import { G, coil, dragTable, fallStep, fluxSlope, lookup, tube, tubeDragLimit, type Conductor, type DragTable, type Fall } from '@/physics/induction'
import { inductionSpecs } from './params'
import { experiments } from './experiments'

/** Magnet: a 12 mm × 25 mm neodymium cylinder of about 21 g. */
const MASS = 0.021
const MAG_R = 0.006
const MAG_L = 0.025
const COIL_A = 0.015
const COIL_LEN = 0.04
const TUBE_A = 0.012
const TUBE_W = 1.5e-3
const TUBE_LEN = 0.5
const SIGMA = { copper: 5.96e7, aluminium: 3.5e7, plastic: 0 }
const DT = 2e-4

const { values: p, resetParams } = useUrlParams(inductionSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const conductor = computed<Conductor>(() =>
  p.scene === 'coil'
    ? coil(p.turns, COIL_LEN, 0, COIL_A, p.circuit === 'open' ? Infinity : p.R)
    : tube(-TUBE_LEN, 0, TUBE_A, SIGMA[p.material], TUBE_W),
)
const bottom = computed(() => (p.scene === 'coil' ? -0.3 : -TUBE_LEN - 0.08))
const table = shallowRef<DragTable>(dragTable(conductor.value, p.strength, bottom.value - 0.05, p.height + 0.05, 1500))
watch([conductor, () => p.strength, () => p.height], () => {
  table.value = dragTable(conductor.value, p.strength, bottom.value - 0.05, p.height + 0.05, 1500)
  restart()
})

let fall: Fall = { z: p.height, v: 0, t: 0, heat: 0 }
let pause = 0
const now = ref({ z: fall.z, v: 0, emf: 0, current: 0, heat: 0, lost: 0, t: 0 })
const peak = ref(0)
const runs = ref<{ t: number; vmax: number } | null>(null)
const SERIES = 700
const trace = new RollingSeries(SERIES)
const plotVersion = ref(0)
let sample = 0

function restart() {
  fall = { z: p.height, v: 0, t: 0, heat: 0 }
  pause = 0
  peak.value = 0
  trace.clear()
  plotVersion.value++
  update()
  invalidate()
}

function update() {
  const t = table.value
  const S = lookup(t, t.S, fall.z)
  const e = -fall.v * S
  const c = conductor.value
  now.value = {
    z: fall.z,
    v: fall.v,
    emf: e,
    current: c.kind === 'coil' && Number.isFinite(c.R) ? e / c.R : 0,
    heat: fall.heat,
    lost: MASS * G * (p.height - fall.z) - 0.5 * MASS * fall.v * fall.v,
    t: fall.t,
  }
}

function step(dt: number) {
  if (pause > 0) {
    pause -= dt
    if (pause <= 0) restart()
    return
  }
  const target = dt * p.slow
  const n = Math.max(1, Math.ceil(target / DT))
  const t = table.value
  const K = (z: number) => lookup(t, t.K, z)
  for (let i = 0; i < n; i++) fall = fallStep(fall, MASS, K, target / n)
  update()
  if (p.scene === 'coil') peak.value = Math.max(peak.value, Math.abs(now.value.emf))
  sample += target
  if (sample >= 0.004) {
    sample = 0
    trace.push(p.scene === 'coil' ? now.value.emf : -fall.v * 100)
    plotVersion.value++
  }
  if (fall.z < bottom.value) {
    runs.value = { t: fall.t, vmax: -fall.v }
    pause = 1.2
  }
}

/** Screen layout: a vertical strip for the apparatus. */
function view() {
  const { width: w, height: h } = size
  const zTop = p.height + MAG_L
  const zBot = bottom.value - 0.02
  const s = (h - 20) / (zTop - zBot)
  // Widths are stretched so the coil or tube is easy to see; the label says by how much.
  const a = p.scene === 'coil' ? COIL_A : TUBE_A
  const stretch = Math.max(1, Math.round(Math.min(w * 0.09, 70) / (a * s)))
  return { s, sx: s * stretch, stretch, cx: w / 2, Y: (z: number) => 10 + (zTop - z) * s }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  const { s, sx, stretch, cx, Y } = view()
  const zm = fall.z
  const m = p.strength
  const cond = conductor.value
  const R = (p.scene === 'coil' ? COIL_A : TUBE_A) * sx
  const hot = (x: number) => {
    // Diverging colour for the current around a loop: warm one way, cool the other.
    const a = Math.min(1, Math.abs(x))
    return x > 0 ? `rgba(240,110,60,${0.15 + 0.85 * a})` : `rgba(70,140,240,${0.15 + 0.85 * a})`
  }

  // Field lines of the dipole: r = C sin²θ, centred on the magnet.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  for (const C of [0.02, 0.035, 0.06, 0.1]) {
    for (const side of [-1, 1]) {
      c.beginPath()
      for (let i = 1; i < 90; i++) {
        const th = (i / 90) * Math.PI
        const r = C * Math.sin(th) ** 2
        const x = cx + side * r * Math.sin(th) * sx
        const y = Y(zm + r * Math.cos(th))
        if (i === 1) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      c.stroke()
    }
  }

  // The conductor, each loop coloured by its current.
  if (cond.kind === 'coil') {
    const top = Y(COIL_LEN / 2)
    const bot = Y(-COIL_LEN / 2)
    c.fillStyle = col.muted
    c.globalAlpha = 0.12
    c.fillRect(cx - R - 6, top - 4, 2 * R + 12, bot - top + 8)
    c.globalAlpha = 1
    const I = now.value.current
    const scale = 1 / Math.max(0.02, peakCurrent.value)
    const shown = Math.min(cond.z.length, 24)
    for (let k = 0; k < shown; k++) {
      const z = -COIL_LEN / 2 + (k / (shown - 1)) * COIL_LEN
      c.strokeStyle = p.circuit === 'open' ? col.muted : hot(I * scale)
      c.lineWidth = 2
      c.beginPath()
      c.ellipse(cx, Y(z), R + 4, Math.max(2, R * 0.18), 0, 0, 2 * Math.PI)
      c.stroke()
    }
  } else {
    const sigma = SIGMA[p.material]
    // Current density in each slice: −v Φ′ σ w / (2π a), shown relative to its largest value.
    const zs = cond.z
    let maxJ = 1e-12
    const J = new Float64Array(Math.min(zs.length, 300))
    for (let i = 0; i < J.length; i++) {
      const z = -((i + 0.5) / J.length) * TUBE_LEN
      J[i] = -fall.v * fluxSlope(m, TUBE_A, zm - z)
      maxJ = Math.max(maxJ, Math.abs(J[i]!))
    }
    const y0 = Y(0)
    const y1 = Y(-TUBE_LEN)
    const wall = Math.max(3, TUBE_W * sx)
    for (let i = 0; i < J.length; i++) {
      const ya = y0 + ((y1 - y0) * i) / J.length
      const hh = (y1 - y0) / J.length + 0.5
      c.fillStyle = sigma > 0 ? hot(J[i]! / maxJ) : col.muted
      c.fillRect(cx - R - wall, ya, wall, hh)
      c.fillRect(cx + R, ya, wall, hh)
    }
    c.fillStyle = col.muted
    c.font = '12px system-ui, sans-serif'
    c.textAlign = 'left'
    c.textBaseline = 'top'
    c.fillText(`${p.material} tube`, cx + R + wall + 8, y0)
  }

  // The magnet: north (red) on top.
  const mw = MAG_R * 2 * sx
  const mh = MAG_L * s
  const my = Y(zm)
  c.fillStyle = '#d9483b'
  c.fillRect(cx - mw / 2, my - mh / 2, mw, mh / 2)
  c.fillStyle = '#3b6fd9'
  c.fillRect(cx - mw / 2, my, mw, mh / 2)
  c.fillStyle = '#fff'
  c.font = `bold ${Math.max(8, Math.min(14, mw * 0.6, mh * 0.42))}px system-ui, sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('N', cx, my - mh / 4)
  c.fillText('S', cx, my + mh / 4)

  // A scale bar and the speed.
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.textBaseline = 'top'
  const bar = 0.05
  c.fillRect(12, h - 16, bar * s, 2)
  c.fillText(stretch > 1 ? `5 cm (widths ×${stretch})` : '5 cm', 12, h - 32)
  c.textAlign = 'right'
  c.fillText(`v = ${(-fall.v * 100).toFixed(1)} cm/s`, w - 12, 12)
  if (pause > 0) c.fillText('dropping again…', w - 12, 30)
}

const peakCurrent = computed(() => {
  const c = conductor.value
  if (c.kind !== 'coil' || !Number.isFinite(c.R)) return 0
  // Rough scale: the current at the free-fall speed through the coil's steepest point.
  const v = Math.sqrt(2 * G * p.height)
  let maxS = 0
  const t = table.value
  for (let i = 0; i < t.S.length; i++) maxS = Math.max(maxS, Math.abs(t.S[i]!))
  return (v * maxS) / c.R
})

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function reset() {
  resetParams()
  restart()
}

const terminal = computed(() => {
  if (p.scene !== 'tube' || p.material === 'plastic') return NaN
  return (MASS * G) / tubeDragLimit(p.strength, TUBE_A, SIGMA[p.material], TUBE_W)
})
const freeFallTime = computed(() => {
  // From release to the bottom of the tube with no drag.
  const d = p.height + TUBE_LEN
  return Math.sqrt((2 * d) / G)
})

const series = computed<PlotSeries[]>(() => [{ label: p.scene === 'coil' ? 'EMF (V)' : 'speed (cm/s)', color: 1, get length() { return trace.length }, at: (i) => trace.at(i) }])
const plotRange = computed(() => {
  if (p.scene === 'coil') {
    const e = Math.max(0.05, peakCurrent.value * (Number.isFinite(conductor.value.R) ? conductor.value.R : 1) * 1.3, peak.value * 1.1)
    return { lo: -e, hi: e }
  }
  return { lo: 0, hi: Math.sqrt(2 * G * (p.height + TUBE_LEN)) * 100 * 1.05 }
})
const refLines = computed(() => (Number.isFinite(terminal.value) ? [{ y: terminal.value * 100, label: 'terminal speed' }] : []))
const sceneLabels = { coil: 'Through a coil', tube: 'Down a metal tube' }
const materialLabels = { copper: 'Copper', aluminium: 'Aluminium', plastic: 'Plastic (no current)' }
const circuitLabels = { closed: 'Closed (current flows)', open: 'Open (voltmeter only)' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Electromagnetic induction: a falling magnet"
    lede="Drop a magnet through a coil and it makes a voltage; close the circuit and the current pushes back. Down a copper tube the same effect slows it to a crawl. Lenz's law, with every joule accounted for."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main induction"
      role="img"
      :aria-label="`A magnet falling ${p.scene === 'coil' ? `through a coil of ${p.turns} turns` : `down a ${p.material} tube`}, now moving at ${(-now.v * 100).toFixed(1)} centimetres per second.`"
    />
    <LinePlot
      :series="series"
      :version="plotVersion"
      :title="p.scene === 'coil' ? 'Voltage across the coil (V) over the fall' : 'Speed of the magnet (cm/s) over the fall'"
      :y-min="plotRange.lo"
      :y-max="plotRange.hi"
      :ref-lines="refLines"
      :height="110"
    />

    <template #readouts>
      <span>speed <b>{{ (-now.v * 100).toFixed(1) }} cm/s</b></span>
      <template v-if="p.scene === 'coil'">
        <span>EMF <b>{{ now.emf.toFixed(3).replace('-', '−') }} V</b>, peak {{ peak.toFixed(3) }} V</span>
        <span v-if="p.circuit === 'closed'">current <b>{{ (now.current * 1000).toFixed(1).replace('-', '−') }} mA</b></span>
      </template>
      <template v-else>
        <span v-if="Number.isFinite(terminal)">terminal speed Mg/K = <b>{{ (terminal * 100).toFixed(1) }} cm/s</b></span>
        <span v-if="runs">last fall took <b>{{ runs.t.toFixed(2) }} s</b> (free fall {{ freeFallTime.toFixed(2) }} s)</span>
      </template>
      <span>energy lost {{ (now.lost * 1000).toFixed(2) }} mJ = heat in the metal {{ (now.heat * 1000).toFixed(2) }} mJ</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.scene" label="Set-up" :options="inductionSpecs.scene.options" :labels="sceneLabels" />
      <ChoiceControl v-if="p.scene === 'tube'" v-model="p.material" label="Tube" :options="inductionSpecs.material.options" :labels="materialLabels" />
      <ChoiceControl v-if="p.scene === 'coil'" v-model="p.circuit" label="Circuit" :options="inductionSpecs.circuit.options" :labels="circuitLabels" />
      <RangeControl v-if="p.scene === 'coil'" v-model="p.turns" label="Turns" :spec="inductionSpecs.turns" />
      <RangeControl v-if="p.scene === 'coil' && p.circuit === 'closed'" v-model="p.R" label="Circuit resistance" unit="Ω" :spec="inductionSpecs.R" />
      <RangeControl v-model="p.strength" label="Magnet strength m" unit="A·m²" :spec="inductionSpecs.strength" />
      <RangeControl v-model="p.height" label="Drop height" unit="m" :spec="inductionSpecs.height" />
      <RangeControl v-model="p.slow" label="Playback speed" :spec="inductionSpecs.slow" />
      <button class="btn" type="button" @click="restart">Drop again</button>
    </template>

    <template #explainer>
      <p>
        A small magnet acts like a dipole of moment <TexMath expr="m" />. The flux it sends through a coaxial
        loop of radius <TexMath expr="a" /> at distance <TexMath expr="z" /> is
      </p>
      <TexMath display expr="\Phi(z) = \frac{\mu_0 m a^2}{2\,(a^2 + z^2)^{3/2}}." />
      <p>
        When the magnet moves, Faraday's law gives each loop the EMF
        <TexMath expr="\mathcal{E} = -\,d\Phi/dt = -v\,\Phi'(z)" />. Through a coil of many turns these add:
        a pulse as the magnet enters, and one of the opposite sign as it leaves, each with area equal to the
        flux linked. The current that flows, <TexMath expr="I = \mathcal{E}/R" />, pushes back on the magnet
        with force <TexMath expr="I\,\Phi'" />: Lenz's law. That force is always against the motion,
        <TexMath expr="F = -v\,(\textstyle\sum\Phi')^2/R" />, and the power it takes is exactly the heat
        <TexMath expr="I^2 R" />.
      </p>
      <h3>The copper tube</h3>
      <p>
        A tube is a stack of rings, each its own circuit. Adding their drag for a long, thin-walled tube of
        conductivity <TexMath expr="\sigma" /> and wall thickness <TexMath expr="w" /> gives
      </p>
      <TexMath display expr="K = \frac{45\,\sigma w \mu_0^2 m^2}{1024\,a^4}, \qquad v_{\text{terminal}} = \frac{Mg}{K}," />
      <p>
        a few centimetres a second for a strong magnet in copper. The coloured rings show the eddy currents:
        one way just above the magnet, the other way just below.
      </p>
      <p>
        The tests check the flux against the dipole field integrated over the loop, energy against Joule heat
        to one part in a million, the two pulses' areas against the flux linked, free fall with the circuit
        open, and the terminal speed in a tube against the formula above. The coil's self-inductance is
        neglected; it only matters when L/R is comparable with the few milliseconds of a pulse.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.induction {
  aspect-ratio: 16 / 10;
  max-height: 560px;
}
@media (max-width: 600px) {
  .induction {
    aspect-ratio: 4 / 5;
  }
}
</style>
