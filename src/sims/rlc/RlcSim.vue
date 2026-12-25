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
  currentAmplitude,
  halfPower,
  impedance,
  meanPower,
  phase,
  qualityFactor,
  resonance,
  rk4,
  type Circuit,
  type CircuitState,
} from '@/physics/rlc'
import { rlcSpecs } from './params'
import { experiments } from './experiments'

const V0 = 10
const F_MIN = 20
const F_MAX = 3000
const { values: p, resetParams } = useUrlParams(rlcSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const circuit = computed<Circuit>(() => ({ R: p.R, L: p.L / 1000, C: p.C / 1e6 }))
const w = computed(() => 2 * Math.PI * p.freq)
const f0 = computed(() => resonance(circuit.value) / (2 * Math.PI))

// The full circuit, switched on from rest; the screen shows one drive cycle a second.
const s: CircuitState = { q: 0, i: 0, t: 0 }
/** Recent samples: time, source, i, V_C. */
let hist: [number, number, number, number][] = []
/** Charge that has flowed round the loop, for the moving dots. */
let flowed = 0

function restart() {
  s.q = 0
  s.i = 0
  s.t = 0
  hist = []
  flowed = 0
  invalidate()
}

function step(dt: number) {
  const c = circuit.value
  const T = 1 / p.freq
  const run = Math.min(dt, 1 / 30) * T
  const n = Math.max(4, Math.ceil(run / (T / 400)))
  for (let k = 0; k < n; k++) {
    rk4(s, run / n, c, w.value, V0)
    flowed += s.i * (run / n)
    if (k % 4 === 0) hist.push([s.t, V0 * Math.cos(w.value * s.t), s.i, s.q / c.C])
  }
  const keep = s.t - 3 * T
  while (hist.length && hist[0]![0] < keep) hist.shift()
}

function drawCircuit(c: CanvasRenderingContext2D, ox: number, oy: number, w0: number, h: number) {
  const col = colors.value
  const pad = 34
  const x0 = ox + pad
  const x1 = ox + w0 - pad
  const y0 = oy + pad + 6
  const y1 = oy + h - pad
  c.strokeStyle = col.fg
  c.lineWidth = 2
  c.lineJoin = 'round'
  const midX = (x0 + x1) / 2
  const midY = (y0 + y1) / 2
  // Wires, leaving gaps for the parts.
  const seg = (a: [number, number], b: [number, number]) => {
    c.beginPath()
    c.moveTo(a[0], a[1])
    c.lineTo(b[0], b[1])
    c.stroke()
  }
  seg([x0, midY - 18], [x0, y0])
  seg([x0, y0], [midX - 30, y0])
  seg([midX + 30, y0], [x1, y0])
  seg([x1, y0], [x1, midY - 26])
  seg([x1, midY + 26], [x1, y1])
  seg([x1, y1], [midX + 5, y1])
  seg([midX - 5, y1], [x0, y1])
  seg([x0, y1], [x0, midY + 18])
  // Source.
  c.beginPath()
  c.arc(x0, midY, 18, 0, 2 * Math.PI)
  c.stroke()
  c.beginPath()
  for (let k = 0; k <= 20; k++) {
    const x = x0 - 10 + k
    const y = midY - 6 * Math.sin((k / 20) * 2 * Math.PI)
    if (k) c.lineTo(x, y)
    else c.moveTo(x, y)
  }
  c.stroke()
  // Resistor.
  c.beginPath()
  c.moveTo(midX - 30, y0)
  for (let k = 0; k < 6; k++) c.lineTo(midX - 25 + k * 10, y0 + (k % 2 ? 7 : -7))
  c.lineTo(midX + 30, y0)
  c.stroke()
  // Inductor.
  c.beginPath()
  for (let k = 0; k < 4; k++) c.arc(x1, midY - 19.5 + k * 13, 6.5, -Math.PI / 2, Math.PI / 2)
  c.stroke()
  // Capacitor, its plates tinted by their charge.
  const qn = Math.max(-1, Math.min(1, s.q / (circuit.value.C * V0 * Math.max(1, qualityFactor(circuit.value)))))
  const plus = col.series[1]
  const minus = col.series[0]
  c.lineWidth = 4
  c.strokeStyle = qn >= 0 ? plus : minus
  c.globalAlpha = 0.35 + 0.65 * Math.abs(qn)
  seg([midX - 5, y1 - 16], [midX - 5, y1 + 16])
  c.strokeStyle = qn >= 0 ? minus : plus
  seg([midX + 5, y1 - 16], [midX + 5, y1 + 16])
  c.globalAlpha = 1
  // Labels.
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText(`R = ${p.R} Ω`, midX, y0 - 14)
  c.fillText(`C = ${p.C} µF`, midX, y1 + 30)
  const roomRight = ox + w0 - x1 > 70
  c.textAlign = roomRight ? 'left' : 'right'
  c.fillText(`L = ${p.L} mH`, roomRight ? x1 + 10 : x1 - 12, midY + 4)
  c.textAlign = 'left'
  c.fillText(`${V0} V, ${p.freq} Hz`, x0 + 26, midY + 4)
  // Charges flowing round the loop: dots spaced along the wire, moved by the current.
  const per = 2 * (x1 - x0) + 2 * (y1 - y0)
  const spacing = 26
  const scaleQ = 1 / (currentAmplitude(circuit.value, resonance(circuit.value), V0) / p.freq / 2)
  const shift = (((flowed * scaleQ * spacing * 3) % spacing) + spacing) % spacing
  c.fillStyle = col.accent
  for (let d = shift; d < per; d += spacing) {
    let x: number
    let y: number
    // Clockwise from the top-left corner.
    if (d < x1 - x0) {
      x = x0 + d
      y = y0
    } else if (d < x1 - x0 + (y1 - y0)) {
      x = x1
      y = y0 + (d - (x1 - x0))
    } else if (d < 2 * (x1 - x0) + (y1 - y0)) {
      x = x1 - (d - (x1 - x0) - (y1 - y0))
      y = y1
    } else {
      x = x0
      y = y1 - (d - 2 * (x1 - x0) - (y1 - y0))
    }
    if (Math.abs(x - midX) < 8 && Math.abs(y - y1) < 4) continue
    c.beginPath()
    c.arc(x, y, 2.6, 0, 2 * Math.PI)
    c.fill()
  }
}

function drawPhasors(c: CanvasRenderingContext2D, ox: number, oy: number, w0: number, h: number) {
  const col = colors.value
  const cc = circuit.value
  const I = currentAmplitude(cc, w.value, V0)
  const vr = I * cc.R
  const vl = I * w.value * cc.L
  const vc = I / (w.value * cc.C)
  const big = Math.max(V0, vr, vl, vc)
  const sc = (Math.min(w0, h) * 0.38) / big
  const cx = ox + w0 / 2
  const cy = oy + h / 2 + 8
  // Everything rotates with the drive; the current phasor is at angle ωt − φ.
  const a = w.value * s.t - phase(cc, w.value)
  const arrow = (x0: number, y0: number, len: number, ang: number, colour: string, label: string) => {
    const x1 = x0 + len * sc * Math.cos(ang)
    const y1 = y0 - len * sc * Math.sin(ang)
    c.strokeStyle = colour
    c.fillStyle = colour
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
    const hx = Math.cos(ang)
    const hy = -Math.sin(ang)
    c.beginPath()
    c.moveTo(x1, y1)
    c.lineTo(x1 - 9 * hx - 4 * hy, y1 - 9 * hy + 4 * hx)
    c.lineTo(x1 - 9 * hx + 4 * hy, y1 - 9 * hy - 4 * hx)
    c.fill()
    labels.push({ text: label, x: x1 + 18 * hx, y: y1 + 18 * hy + 4, colour })
    return [x1, y1] as const
  }
  const labels: { text: string; x: number; y: number; colour: string }[] = []
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.arc(cx, cy, V0 * sc, 0, 2 * Math.PI)
  c.stroke()
  // Head to tail: V_R along the current, V_L 90° ahead, V_C 90° behind; they add up to the source.
  const [ax, ay] = arrow(cx, cy, vr, a, col.series[0], 'V_R')
  const [bx, by] = arrow(ax, ay, vl, a + Math.PI / 2, col.series[2], 'V_L')
  arrow(bx, by, vc, a - Math.PI / 2, col.series[3], 'V_C')
  arrow(cx, cy, V0, w.value * s.t, col.fg, 'source')
  // Labels last, nudged apart where arrow tips meet.
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  // The title is placed first; each label then takes the nearest free line above or below its arrow tip.
  const titleY = oy + 14
  const placed: { x: number; y: number; hw: number }[] = [{ x: cx, y: titleY, hw: 70 }]
  for (const l of labels) {
    const hw = c.measureText(l.text).width / 2 + 3
    const free = (y: number) =>
      y >= titleY + 12 && y <= oy + h - 2 && !placed.some((q) => Math.abs(q.x - l.x) < q.hw + hw && Math.abs(q.y - y) < 14)
    l.y += [0, 14, -14, 28, -28, 42, -42, 56, -56].find((dy) => free(l.y + dy)) ?? 0
    placed.push({ x: l.x, y: l.y, hw })
    c.fillStyle = l.colour
    c.fillText(l.text, l.x, l.y)
  }
  c.fillStyle = col.fg
  c.font = '600 12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('phasors (steady state)', cx, titleY)
}

function drawTraces(c: CanvasRenderingContext2D, ox: number, oy: number, w0: number, h: number) {
  const col = colors.value
  const L = 40
  const R = 12
  const T = 24
  const B = 20
  const cc = circuit.value
  const span = 3 / p.freq
  const Iscale = Math.max(currentAmplitude(cc, w.value, V0), ...hist.map((r) => Math.abs(r[2]))) || 1
  const Vscale = Math.max(V0, ...hist.map((r) => Math.abs(r[3])))
  const X = (t: number) => ox + L + (1 - (s.t - t) / span) * (w0 - L - R)
  const Y = (u: number) => oy + T + (0.5 - u / 2.2) * (h - T - B)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(ox + L, Y(0))
  c.lineTo(ox + w0 - R, Y(0))
  c.stroke()
  const line = (k: 1 | 2 | 3, scale: number, colour: string) => {
    c.strokeStyle = colour
    c.lineWidth = 2
    c.beginPath()
    hist.forEach((r, i) => (i ? c.lineTo(X(r[0]), Y(r[k] / scale)) : c.moveTo(X(r[0]), Y(r[k] / scale))))
    c.stroke()
  }
  line(1, Vscale, col.muted)
  line(3, Vscale, col.series[3])
  line(2, Iscale, col.series[0])
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillStyle = col.muted
  c.fillText('source V', ox + L + 4, oy + h - 6)
  c.fillStyle = col.series[3]
  c.fillText('capacitor V_C', ox + L + 70, oy + h - 6)
  c.fillStyle = col.series[0]
  c.fillText('current (own scale)', ox + L + 170, oy + h - 6)
  c.fillStyle = col.fg
  c.font = '600 12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('the last three cycles', ox + w0 / 2, oy + 14)
}

function drawResonance(c: CanvasRenderingContext2D, ox: number, oy: number, w0: number, h: number) {
  const col = colors.value
  const L = 40
  const R = 12
  const T = 24
  const B = 30
  const cc = circuit.value
  const lf0 = Math.log(F_MIN)
  const lf1 = Math.log(F_MAX)
  const Imax = V0 / cc.R
  const X = (f: number) => ox + L + ((Math.log(f) - lf0) / (lf1 - lf0)) * (w0 - L - R)
  const Y = (i: number) => oy + T + (1 - i / (Imax * 1.08)) * (h - T - B)
  const [lo, hi] = halfPower(cc)
  c.fillStyle = col.dark ? 'rgba(120,170,255,0.12)' : 'rgba(40,90,200,0.08)'
  const a = Math.max(F_MIN, lo / (2 * Math.PI))
  const b = Math.min(F_MAX, hi / (2 * Math.PI))
  if (b > a) c.fillRect(X(a), oy + T, X(b) - X(a), h - T - B)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  for (const f of [20, 50, 100, 200, 500, 1000, 2000]) {
    c.beginPath()
    c.moveTo(X(f), oy + T)
    c.lineTo(X(f), oy + h - B)
    c.stroke()
    c.fillText(f >= 1000 ? `${f / 1000}k` : String(f), X(f), oy + h - B + 13)
  }
  c.fillText('drive frequency, Hz', ox + L + (w0 - L - R) / 2, oy + h - 3)
  c.strokeStyle = col.accent
  c.lineWidth = 2
  c.beginPath()
  for (let k = 0; k <= 300; k++) {
    const f = Math.exp(lf0 + ((lf1 - lf0) * k) / 300)
    const y = Y(currentAmplitude(cc, 2 * Math.PI * f, V0))
    if (k) c.lineTo(X(f), y)
    else c.moveTo(X(f), y)
  }
  c.stroke()
  c.fillStyle = col.series[1]
  c.beginPath()
  c.arc(X(p.freq), Y(currentAmplitude(cc, w.value, V0)), 5.5, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.fg
  c.font = '600 12px system-ui, sans-serif'
  c.fillText('current amplitude against frequency', ox + w0 / 2, oy + 14)
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const W = size.width
  const H = size.height
  c.fillStyle = colors.value.bg
  c.fillRect(0, 0, W, H)
  if (W > 640) {
    const lw = Math.round(W * 0.42)
    drawCircuit(c, 0, 0, lw, H * 0.5)
    drawPhasors(c, 0, H * 0.5, lw, H * 0.5)
    drawTraces(c, lw, 0, W - lw, H * 0.5)
    drawResonance(c, lw, H * 0.5, W - lw, H * 0.5)
  } else {
    const q = H / 4
    drawCircuit(c, 0, 0, W, q)
    drawPhasors(c, 0, q, W, q)
    drawTraces(c, 0, 2 * q, W, q)
    drawResonance(c, 0, 3 * q, W, q)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.R, p.L, p.C, p.freq], () => invalidate())
restart()

function reset() {
  resetParams()
  restart()
}

const ph = computed(() => (phase(circuit.value, w.value) * 180) / Math.PI)
const I = computed(() => currentAmplitude(circuit.value, w.value, V0))
const VC = computed(() => I.value / (w.value * circuit.value.C))
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="AC circuits: RLC resonance"
    lede="Drive a resistor, coil and capacitor with alternating voltage and tune the frequency. Watch the current rise to a peak at resonance, swing ahead of or behind the voltage, and the phasors that explain it."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A series RLC circuit driven at ${p.freq} Hz; it resonates at ${f0.toFixed(0)} Hz and the current amplitude is ${I.toFixed(2)} A.`"
    />

    <template #readouts>
      <span>resonates at <b>{{ f0.toFixed(0) }} Hz</b>, Q = <b>{{ qualityFactor(circuit).toFixed(1) }}</b></span>
      <span>impedance <b>{{ impedance(circuit, w).toFixed(1) }} Ω</b></span>
      <span>current <b>{{ I.toFixed(3) }} A</b> peak, {{ Math.abs(ph) < 0.5 ? 'in step with the voltage' : `${ph > 0 ? 'lagging' : 'leading'} by ${Math.abs(ph).toFixed(0)}°` }}</span>
      <span>capacitor voltage <b>{{ VC.toFixed(1) }} V</b> peak</span>
      <span>power <b>{{ meanPower(circuit, w, V0).toFixed(2) }} W</b></span>
    </template>

    <template #controls>
      <RangeControl v-model="p.freq" label="Drive frequency" unit="Hz" :spec="rlcSpecs.freq" />
      <RangeControl v-model="p.R" label="Resistance" unit="Ω" :spec="rlcSpecs.R" />
      <RangeControl v-model="p.L" label="Inductance" unit="mH" :spec="rlcSpecs.L" />
      <RangeControl v-model="p.C" label="Capacitance" unit="µF" :spec="rlcSpecs.C" />
    </template>

    <template #explainer>
      <p>
        Round the loop the voltages add up to the source's (Kirchhoff), so the charge <TexMath expr="q" /> on the capacitor obeys
      </p>
      <TexMath display expr="L\ddot q + R\dot q + \frac{q}{C} = V_0\cos\omega t ," />
      <p>
        the equation of a driven, damped spring. After switch-on the free ringing dies away at <TexMath expr="R/2L" /> and the
        current settles to the drive's frequency with amplitude <TexMath expr="V_0/|Z|" />, where the impedance is
      </p>
      <TexMath display expr="Z = R + i\Big(\omega L - \frac{1}{\omega C}\Big), \qquad \omega_0 = \frac{1}{\sqrt{LC}}, \qquad Q = \frac{1}{R}\sqrt{\frac{L}{C}} ." />
      <p>
        At <TexMath expr="\omega_0" /> the coil's and the capacitor's voltages are equal and opposite, cancelling exactly, and
        the current is limited only by <TexMath expr="R" />: it peaks, in step with the voltage. Below resonance the capacitor
        wins and the current leads; above, the coil wins and it lags. The phasor diagram draws each voltage as a rotating arrow:
        <TexMath expr="V_R" /> along the current, <TexMath expr="V_L" /> a quarter turn ahead, <TexMath expr="V_C" /> a quarter
        turn behind, and placed head to tail they reach the source's arrow. The power halves at two frequencies
        <TexMath expr="R/L" /> apart, the shaded band, so <TexMath expr="Q = \omega_0 / \Delta\omega" />: the sharpness that lets a
        radio pick one station.
      </p>
      <p>
        The tests check the resonance frequency, the peak current and its phase, the half-power points and Q, that the voltages
        sum round the loop with the capacitor seeing Q times the source at resonance, that the full simulation settles onto the
        steady state, and the free ringing frequency.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(420px, 44vw, 540px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 640px) {
  .stage {
    height: 860px;
  }
}
</style>
