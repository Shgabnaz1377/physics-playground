<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { RollingSeries } from '@/lib/series'
import { arrivalTime, heardFrequency, machAngle, sourceX, type Source } from '@/physics/doppler'
import { HALF_X, HALF_Y, dopplerSpecs } from './params'
import { experiments } from './experiments'

const TONE = 330 // Hz the emitted frequency is played at

const { values: p, resetParams } = useUrlParams(dopplerSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const source = computed<Source>(() => ({ x0: -HALF_X * 0.9, v: p.mach, f: p.f, c: 1 }))
const t = ref(0)
const measured = new RollingSeries(500)
const theory = new RollingSeries(500)
const emitted = new RollingSeries(500)
const plotVersion = ref(0)
const heard = ref({ measured: Number.NaN, theory: Number.NaN, arrived: 0 })

/** Time for the source to leave the strip. */
const exitTime = computed(() => (p.mach > 0 ? (2 * HALF_X * 0.9 + 2) / p.mach : Infinity))
const boomTime = computed(() => {
  if (p.mach <= 1) return Number.NaN
  let best = Infinity
  const n = Math.ceil((exitTime.value + 4 * HALF_X) * p.f)
  for (let k = 0; k <= n; k++) best = Math.min(best, arrivalTime(source.value, k, p.ox, p.oy))
  return best
})
/** Length of one pass: subsonic, until the last waves clear the microphone; supersonic, just after the boom. */
const cycle = computed(() => {
  if (p.mach === 0) return Infinity
  if (p.mach < 1) return Math.min(600, exitTime.value + 2 * HALF_X)
  return Math.max(exitTime.value + 4, (Number.isFinite(boomTime.value) ? boomTime.value : 0) + 8)
})

function restart() {
  t.value = 0
  measured.clear()
  theory.clear()
  emitted.clear()
  heard.value = { measured: Number.NaN, theory: Number.NaN, arrived: 0 }
  plotVersion.value++
  invalidate()
}

function measure() {
  const s = source.value
  const now = t.value
  const n = Math.floor(now * s.f)
  let arrived = 0
  let last = -Infinity
  let prev = -Infinity
  let inWindow = 0
  const W = 3 / s.f
  for (let k = 0; k <= n; k++) {
    const a = arrivalTime(s, k, p.ox, p.oy)
    if (a > now) continue
    arrived++
    if (a > now - W) inWindow++
    if (a > last) {
      prev = last
      last = a
    } else if (a > prev) prev = a
  }
  let m = Number.NaN
  if (p.mach < 1) {
    // Subsonic: wavefronts arrive in order, so the gap between the last two is one heard period.
    if (arrived >= 2) m = 1 / (last - prev)
  } else if (arrived > 0) {
    // Supersonic: two branches can arrive at once; count arrivals in a short window instead.
    m = inWindow / W
  }
  const th = p.mach < 1 ? heardFrequency(s, now, p.ox, p.oy) : Number.NaN
  heard.value = { measured: m, theory: th, arrived }
  if (Number.isFinite(m)) {
    measured.push(m)
    theory.push(Number.isFinite(th) ? th : m)
    emitted.push(s.f)
    plotVersion.value++
  }
}

function step(dt: number) {
  t.value += dt * p.speed
  if (t.value > cycle.value) restart()
  measure()
  updateSound()
}

function view() {
  const { width: w, height: h } = size
  const s = Math.min(w / (2 * HALF_X), h / (2 * HALF_Y))
  return { s, cx: w / 2, cy: h / 2 }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const { s, cx, cy } = view()
  const X = (x: number) => cx + x * s
  const Y = (y: number) => cy + y * s
  const src = source.value
  const now = t.value
  const xs = sourceX(src, now)
  const maxR = Math.hypot(w, h) / s + 2 * HALF_X

  // Path of the source.
  c.strokeStyle = col.grid
  c.setLineDash([4, 6])
  c.beginPath()
  c.moveTo(0, Y(0))
  c.lineTo(w, Y(0))
  c.stroke()
  c.setLineDash([])

  // Wavefronts: one circle per emission, centred where it was emitted.
  c.strokeStyle = col.accent
  c.lineWidth = 1.4
  const n = Math.floor(now * src.f)
  for (let k = n; k >= 0; k--) {
    const te = k / src.f
    // floor(now·f)/f can land a rounding error after now: never a negative radius.
    const r = Math.max(0, now - te)
    if (r > maxR) break
    c.globalAlpha = Math.max(0.25, 1 - r / (2 * HALF_X))
    c.beginPath()
    c.arc(X(sourceX(src, te)), Y(0), r * s, 0, 2 * Math.PI)
    c.stroke()
  }
  c.globalAlpha = 1

  // Mach cone.
  const alpha = machAngle(src)
  if (Number.isFinite(alpha)) {
    c.strokeStyle = col.series[3]
    c.lineWidth = 2
    const len = 40
    c.beginPath()
    c.moveTo(X(xs - len * Math.cos(alpha)), Y(len * Math.sin(alpha)))
    c.lineTo(X(xs), Y(0))
    c.lineTo(X(xs - len * Math.cos(alpha)), Y(-len * Math.sin(alpha)))
    c.stroke()
  }

  // Source.
  c.fillStyle = col.series[1]
  c.beginPath()
  c.arc(X(xs), Y(0), 7, 0, 2 * Math.PI)
  c.fill()

  // Microphone, flashing at the boom.
  const boom = Number.isFinite(boomTime.value) && now >= boomTime.value && now < boomTime.value + 1.5
  c.fillStyle = boom ? col.series[3] : col.fg
  c.beginPath()
  c.arc(X(p.ox), Y(p.oy), boom ? 11 : 7, 0, 2 * Math.PI)
  c.fill()
  c.strokeStyle = col.bg
  c.lineWidth = 2
  c.beginPath()
  c.arc(X(p.ox), Y(p.oy), 3, 0, 2 * Math.PI)
  c.stroke()
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  const label = boom ? 'BOOM' : 'microphone (drag me)'
  const right = X(p.ox) + 12 + c.measureText(label).width < w - 4
  c.textAlign = right ? 'left' : 'right'
  c.fillText(label, X(p.ox) + (right ? 12 : -12), Y(p.oy) - 6)
  c.textAlign = 'left'
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Drag the microphone, or click to put it somewhere.
let dragId: number | null = null
function place(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const { s, cx, cy } = view()
  const x = (e.clientX - rect.left - cx) / s
  const y = (e.clientY - rect.top - cy) / s
  p.ox = Math.round(Math.max(-HALF_X, Math.min(HALF_X, x)) * 10) / 10
  p.oy = Math.round(Math.max(-HALF_Y, Math.min(HALF_Y, y)) * 10) / 10
}
function onDown(e: PointerEvent) {
  dragId = e.pointerId
  canvas.value?.setPointerCapture(e.pointerId)
  place(e)
}
function onMove(e: PointerEvent) {
  if (dragId === e.pointerId) place(e)
}
function onUp(e: PointerEvent) {
  if (dragId === e.pointerId) dragId = null
}

// Keyboard: arrows move the microphone (Shift for bigger steps).
function onKey(e: KeyboardEvent) {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  if (!d || e.ctrlKey || e.metaKey || e.altKey) return
  e.preventDefault()
  const step = e.shiftKey ? 1 : 0.2
  p.ox = Math.round(Math.max(-HALF_X, Math.min(HALF_X, p.ox + d[0]! * step)) * 10) / 10
  p.oy = Math.round(Math.max(-HALF_Y, Math.min(HALF_Y, p.oy + d[1]! * step)) * 10) / 10
}

// Sound: a tone at the heard pitch, scaled so the emitted frequency plays at TONE Hz.
let audio: { ctx: AudioContext; osc: OscillatorNode; gain: GainNode } | null = null
let lastBoom = -1
function updateSound() {
  if (!audio) return
  const { ctx: a, osc, gain } = audio
  const m = heard.value.measured
  const on = p.sound && running.value && Number.isFinite(m) && p.mach < 1
  osc.frequency.setTargetAtTime(Math.min(4000, TONE * (Number.isFinite(m) ? m / p.f : 1)), a.currentTime, 0.02)
  gain.gain.setTargetAtTime(on ? 0.05 : 0, a.currentTime, 0.03)
  if (p.sound && Number.isFinite(boomTime.value) && t.value >= boomTime.value && lastBoom !== boomTime.value) {
    lastBoom = boomTime.value
    const thud = a.createOscillator()
    const g = a.createGain()
    thud.type = 'sine'
    thud.frequency.setValueAtTime(90, a.currentTime)
    thud.frequency.exponentialRampToValueAtTime(30, a.currentTime + 0.4)
    g.gain.setValueAtTime(0.4, a.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.5)
    thud.connect(g).connect(a.destination)
    thud.start()
    thud.stop(a.currentTime + 0.5)
  }
}
watch(
  () => p.sound,
  (on) => {
    if (on && !audio && typeof AudioContext !== 'undefined') {
      const a = new AudioContext()
      const osc = a.createOscillator()
      const gain = a.createGain()
      osc.type = 'triangle'
      gain.gain.value = 0
      osc.connect(gain).connect(a.destination)
      osc.start()
      audio = { ctx: a, osc, gain }
    }
    if (audio) void (on ? audio.ctx.resume() : audio.ctx.suspend())
  },
)
watch(running, () => updateSound())
onBeforeUnmount(() => {
  void audio?.ctx.close()
  audio = null
})

watch(() => [p.mach, p.f], restart)
watch(() => [p.ox, p.oy], () => {
  measured.clear()
  theory.clear()
  emitted.clear()
  lastBoom = -1
  invalidate()
})

function reset() {
  resetParams()
  restart()
}

restart()

const series = computed<PlotSeries[]>(() => {
  const out: PlotSeries[] = [
    { label: 'heard (counted)', color: 0, get length() { return measured.length }, at: (i) => measured.at(i) },
    { label: 'emitted f', color: 2, get length() { return emitted.length }, at: (i) => emitted.at(i) },
  ]
  if (p.mach < 1) out.splice(1, 0, { label: 'Doppler formula', color: 1, get length() { return theory.length }, at: (i) => theory.at(i) })
  return out
})
const yMax = computed(() => (p.mach < 1 ? Math.min(12, (p.f / (1 - p.mach)) * 1.15) : p.f * 8))
function fmt(x: number): string {
  return Number.isFinite(x) ? x.toFixed(3) : '…'
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Doppler effect and sonic booms"
    lede="A source moving through still air sends out circular wavefronts, each centred where it was emitted. Ahead of the source they crowd together and the pitch rises; behind it they spread out. Faster than sound they pile into a cone: a sonic boom."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main doppler"
      role="img"
      tabindex="0"
      :aria-label="`Wavefronts from a source moving at Mach ${p.mach}, with a microphone at (${p.ox}, ${p.oy}). Focus and use the arrow keys to move the microphone.`"
      @keydown="onKey"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
    <LinePlot :series="series" :version="plotVersion" title="Frequency at the microphone" :y-min="0" :y-max="yMax" :height="120" />

    <template #readouts>
      <span>Mach M = v/c = <b>{{ p.mach.toFixed(2) }}</b></span>
      <span>emitted f = <b>{{ p.f.toFixed(2) }}</b></span>
      <span>heard (counted) = <b>{{ fmt(heard.measured) }}</b><template v-if="p.mach < 1">, formula {{ fmt(heard.theory) }}</template></span>
      <span v-if="p.mach < 1">ahead f/(1 − M) = <b>{{ (p.f / (1 - p.mach)).toFixed(3) }}</b>, behind f/(1 + M) = <b>{{ (p.f / (1 + p.mach)).toFixed(3) }}</b></span>
      <span v-else-if="p.mach > 1">Mach cone half-angle asin(1/M) = <b>{{ ((machAngle(source) * 180) / Math.PI).toFixed(1) }}°</b></span>
      <span v-if="Number.isFinite(boomTime)">{{ t < boomTime ? `boom reaches the microphone at t = ${boomTime.toFixed(1)}` : 'boom has passed' }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.mach" label="Source speed (Mach number)" :spec="dopplerSpecs.mach" />
      <RangeControl v-model="p.f" label="Emitted frequency f" :spec="dopplerSpecs.f" />
      <RangeControl v-model="p.ox" label="Microphone x" :spec="dopplerSpecs.ox" />
      <RangeControl v-model="p.oy" label="Microphone y" :spec="dopplerSpecs.oy" />
      <RangeControl v-model="p.speed" label="Speed" :spec="dopplerSpecs.speed" />
      <ToggleControl v-model="p.sound" label="Sound (plays the heard pitch)" />
    </template>

    <template #explainer>
      <p>
        Waves travel at speed <TexMath expr="c" /> through the medium whatever the source is doing. The
        source, moving at <TexMath expr="v" />, emits a wavefront every <TexMath expr="1/f" />, and each one
        spreads as a circle from the point where it left. Ahead of the source the circles are squeezed
        together, so more of them reach a listener each second. The heard frequency is
      </p>
      <TexMath display expr="f' = \frac{f}{1 - M\cos\theta}, \qquad M = \frac{v}{c}," />
      <p>
        where <TexMath expr="\theta" /> is the angle between the velocity and the line to the listener at
        the moment the wavefront left, not where the source is now. Straight ahead it is
        <TexMath expr="f/(1-M)" />, straight behind <TexMath expr="f/(1+M)" />. The page counts the wavefronts
        reaching the microphone and plots the result against the formula: the familiar falling pitch of a
        passing siren.
      </p>
      <h3>Breaking the sound barrier</h3>
      <p>
        At <TexMath expr="M = 1" /> the source keeps up with its own wavefronts and they pile up in front of
        it. Faster still, the source outruns them and they form a cone whose half-angle satisfies
      </p>
      <TexMath display expr="\sin\alpha = \frac{1}{M}." />
      <p>
        Nothing is heard ahead of the cone. When it sweeps over the microphone, wavefronts emitted over a
        stretch of time arrive together: that is the sonic boom. After it, two sets of wavefronts arrive at
        once, from before and after the point where <TexMath expr="M\cos\theta = 1" />. The same cone is
        seen as the bow wave of a boat and as Cherenkov light from particles faster than light in water.
      </p>
      <p>
        The tests check <TexMath expr="f/(1\mp M)" /> by counting arrivals far ahead and behind, the
        formula at the retarded time off the axis, the smooth fall in pitch as the source passes, that every
        wavefront is tangent to the cone with <TexMath expr="\sin\alpha = 1/M" />, and that the boom comes
        from the emission where <TexMath expr="\cos\theta = 1/M" />.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.doppler {
  aspect-ratio: 12 / 7;
  max-height: 600px;
  touch-action: none;
  cursor: crosshair;
}
@media (max-width: 600px) {
  .doppler {
    aspect-ratio: 4 / 3;
  }
}
</style>
