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
import { createLine, reflection, stepLine, voltage, vswr, type Line } from '@/physics/tline'
import { tlineSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(tlineSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const N = 150
const Z1 = 50
/** Generator EMF, volts. */
const VS = 1
const PULSE = 16
const loadR = computed(() => (p.load === 'open' ? Infinity : p.load === 'short' ? 0 : p.RL))
let line: Line = createLine(N, Z1, p.Z2, p.Rs, loadR.value)
const tick = ref(0)
/** The largest |V| seen lately, for the vertical scale. */
let scale = 1
const peak = new Float64Array(2 * N)

function restart() {
  line = createLine(N, Z1, p.Z2, p.Rs, loadR.value)
  scale = 1
  peak.fill(0)
  tick.value++
  invalidate()
}

function emf(t: number): number {
  if (p.source === 'step') return VS
  if (p.source === 'sine') return VS * Math.sin((2 * Math.PI * t) / p.period)
  // A smooth pulse, sent again every three round trips.
  const k = t % (6 * N)
  return k < PULSE ? 2 * VS * Math.sin((Math.PI * k) / PULSE) ** 2 : 0
}

function step() {
  for (let k = 0; k < p.speed; k++) stepLine(line, emf(line.t))
  let m = 0
  for (let i = 0; i < 2 * N; i++) {
    const v = Math.abs(voltage(line, i))
    m = Math.max(m, v)
    peak[i] = Math.max(peak[i]! * 0.999, v)
  }
  scale = Math.max(1, m * 1.1, scale * 0.995)
  tick.value++
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const x0 = 80
  const x1 = w - 60
  const X = (i: number) => x0 + ((i + 0.5) / (2 * N)) * (x1 - x0)
  const top = 30
  const mid = h * 0.4
  const amp = mid - top
  const Y = (v: number) => mid - (v / scale) * amp
  // Axis and the join.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x0, mid)
  c.lineTo(x1, mid)
  c.moveTo((X(N - 1) + X(N)) / 2, top - 10)
  c.lineTo((X(N - 1) + X(N)) / 2, mid + amp)
  c.stroke()
  c.font = '11px system-ui, sans-serif'
  c.fillStyle = col.muted
  c.textAlign = 'right'
  c.fillText(`+${scale.toFixed(2)} V`, x0 - 6, top + 4)
  c.fillText('0', x0 - 6, mid + 4)
  c.fillText(`−${scale.toFixed(2)} V`, x0 - 6, mid + amp + 4)
  const trace = (f: (i: number) => number, stroke: string, width: number, dash: number[] = []) => {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.setLineDash(dash)
    c.beginPath()
    for (let i = 0; i < 2 * N; i++) {
      if (i) c.lineTo(X(i), Y(f(i)))
      else c.moveTo(X(i), Y(f(i)))
    }
    c.stroke()
    c.setLineDash([])
  }
  if (p.source === 'sine') {
    trace((i) => peak[i]!, col.muted, 1, [3, 3])
    trace((i) => -peak[i]!, col.muted, 1, [3, 3])
  }
  if (p.parts) {
    trace((i) => line.a[i]!, col.dark ? 'rgba(255,170,90,0.8)' : 'rgba(220,110,20,0.75)', 1.2)
    trace((i) => line.b[i]!, col.dark ? 'rgba(120,170,255,0.85)' : 'rgba(40,100,220,0.75)', 1.2)
  }
  trace((i) => voltage(line, i), col.fg, 2.2)
  c.fillStyle = col.fg
  c.textAlign = 'left'
  c.font = '600 12px system-ui, sans-serif'
  c.fillText(
    w < 560 ? 'voltage on the line' : `voltage on the line${p.parts ? ' · orange: forward wave · blue: backward wave' : ''}${p.source === 'sine' ? ' · dashed: envelope' : ''}`,
    x0,
    16,
  )

  // The circuit: generator, line sections, load.
  const cyS = h * 0.84
  const gap = 10
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  // Generator.
  c.beginPath()
  c.arc(34, cyS, 13, 0, 2 * Math.PI)
  c.stroke()
  c.fillStyle = col.fg
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText(p.source === 'sine' ? '∿' : p.source === 'step' ? '⎍' : '⌒', 34, cyS + 4)
  c.font = '11px system-ui, sans-serif'
  c.fillText(`Rs ${p.Rs} Ω`, 34, cyS + 32)
  // Two wires per section; the second drawn closer together the lower its impedance.
  const wire = (xa: number, xb: number, sep: number, stroke: string) => {
    c.strokeStyle = stroke
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(xa, cyS - sep)
    c.lineTo(xb, cyS - sep)
    c.moveTo(xa, cyS + sep)
    c.lineTo(xb, cyS + sep)
    c.stroke()
  }
  const xm = (X(N - 1) + X(N)) / 2
  const sep2 = Math.max(3, Math.min(18, gap * Math.log(1 + p.Z2 / 25) / Math.log(3)))
  wire(x0, xm, gap, col.muted)
  wire(xm, x1, sep2, col.accent)
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(47, cyS)
  c.lineTo(x0, cyS - gap)
  c.moveTo(34, cyS + 13)
  c.lineTo(x0, cyS + gap)
  c.stroke()
  c.fillStyle = col.muted
  c.textAlign = 'center'
  c.fillText(`${Z1} Ω`, (x0 + xm) / 2, cyS + gap + 16)
  c.fillText(`${p.Z2} Ω`, (xm + x1) / 2, cyS + Math.max(gap, sep2) + 16)
  // Load.
  const xl = x1 + 18
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(x1, cyS - sep2)
  c.lineTo(xl, cyS - sep2)
  c.moveTo(x1, cyS + sep2)
  c.lineTo(xl, cyS + sep2)
  if (p.load === 'short') {
    c.moveTo(xl, cyS - sep2)
    c.lineTo(xl, cyS + sep2)
  } else if (p.load === 'resistor') {
    c.rect(xl - 5, cyS - sep2, 10, 2 * sep2)
  }
  c.stroke()
  c.fillStyle = col.fg
  c.textAlign = 'center'
  c.fillText(p.load === 'open' ? 'open' : p.load === 'short' ? 'short' : `${p.RL} Ω`, xl + 4, cyS + Math.max(gap, sep2) + 30)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.source, p.Rs, p.Z2, p.load, p.RL, p.period], restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const gLoad = computed(() => reflection(p.Z2, loadR.value))
const gJoin = computed(() => reflection(Z1, p.Z2))
const gSource = computed(() => reflection(Z1, p.Rs))
const settles = computed(() => (loadR.value === Infinity ? VS : (VS * loadR.value) / (p.Rs + loadR.value)))
const vLoad = computed(() => {
  void tick.value
  return voltage(line, 2 * N - 1)
})
const sourceLabels = { pulse: 'Pulses', step: 'A step (switch on a battery)', sine: 'A sine wave' }
const loadLabels = { resistor: 'A resistor', open: 'Open end', short: 'Short circuit' }
const fmt = (g: number) => (Math.abs(g) < 5e-4 ? '0' : g.toFixed(3))
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Transmission lines: echoes on a cable"
    lede="Send a pulse down a cable and part of it comes back from anything that changes the impedance: the far end, a join, the generator itself. Watch the forward and backward waves add up to what a probe would see."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`Voltage along a 50 Ω line joined to a ${p.Z2} Ω line, ending in ${p.load === 'resistor' ? `${p.RL} Ω` : p.load === 'open' ? 'an open end' : 'a short circuit'}, fed with ${p.source === 'sine' ? 'a sine wave' : p.source === 'step' ? 'a step' : 'pulses'}.`"
    />

    <template #readouts>
      <span>Γ at the load <b>{{ fmt(gLoad) }}</b></span>
      <span>at the join <b>{{ fmt(gJoin) }}</b></span>
      <span>at the generator <b>{{ fmt(gSource) }}</b></span>
      <span v-if="p.source === 'sine'">VSWR on the second section <b>{{ vswr(gLoad) === Infinity ? '∞' : vswr(gLoad).toFixed(2) }}</b></span>
      <span v-if="p.source === 'step'">settles to <b>{{ settles.toFixed(3) }} V</b>, load now {{ vLoad.toFixed(3) }} V</span>
      <span v-else>load voltage <b>{{ vLoad.toFixed(3) }} V</b></span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.source" label="Generator sends" :options="tlineSpecs.source.options" :labels="sourceLabels" />
      <RangeControl v-model="p.Rs" label="Generator resistance" unit="Ω" :spec="tlineSpecs.Rs" />
      <RangeControl v-model="p.Z2" label="Second section's impedance" unit="Ω" :spec="tlineSpecs.Z2" />
      <ChoiceControl v-model="p.load" label="End of the line" :options="tlineSpecs.load.options" :labels="loadLabels" />
      <RangeControl v-if="p.load === 'resistor'" v-model="p.RL" label="Load resistance" unit="Ω" :spec="tlineSpecs.RL" />
      <RangeControl v-if="p.source === 'sine'" v-model="p.period" label="Sine period (cells of line)" :spec="tlineSpecs.period" />
      <ToggleControl v-model="p.parts" label="Show forward and backward waves" />
      <RangeControl v-model="p.speed" label="Steps per frame" :spec="tlineSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        On a long cable a signal takes time to arrive, and voltage and current travel together as a wave. On a lossless line
        their ratio is fixed by the cable alone, its characteristic impedance Z = √(L/C), usually 50 or 75 Ω. Any voltage on
        the line splits into a wave going forwards and one going back,
      </p>
      <TexMath display expr="V = a + b, \qquad I = \frac{a - b}{Z} ," />
      <p>
        and each simply moves along unchanged. Where the line meets something with a different impedance, a resistor at the
        end, another cable, the generator, the current and voltage cannot both carry on as before, and part of the wave is
        sent back:
      </p>
      <TexMath display expr="\Gamma = \frac{R - Z}{R + Z}, \qquad T = 1 + \Gamma ." />
      <p>
        An open end reflects the pulse upright (Γ = +1), a short upside down (Γ = −1), and a matched load not at all. A sine
        wave and its echo make a standing wave whose peaks and dips are in the ratio VSWR = (1 + |Γ|)/(1 − |Γ|). A step from a
        battery bounces back and forth, and the stairs it climbs settle at the ordinary resistor divider.
      </p>
      <p>
        The line is stepped as two travelling waves, one cell per time step, which is exact for a lossless line; there is no
        loss or dispersion, so a mismatched generator and load can ring for ever. The tests check Γ, the shape-preserving pulse
        and its echo, the split at a join, the settled divider and the standing-wave ratio.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(300px, 32vw, 400px);
  display: block;
  border-radius: 8px;
}
</style>
