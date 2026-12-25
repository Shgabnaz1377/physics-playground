<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { buildLut, DIVERGING_DARK, DIVERGING_LIGHT, lutIndex } from '@/lib/colormap'
import { besselZero, DrumBasis, type Mode } from '@/physics/drum'
import { drumSpecs, type View } from './params'
import { experiments } from './experiments'

/** Pixels across the drum image. */
const S = 150
const M_MAX = 6
const N_MAX = 5
/** Highest frequency ratio drawn in the spectrum. */
const F_MAX = 7

const { values: p, resetParams } = useUrlParams(drumSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const basis = new DrumBasis(M_MAX, N_MAX)
const K = basis.modes.length
const J01 = basis.modes[0]!.j
// Mode shapes on the drum image, tabulated once.
const pr = new Float64Array(S * S)
const pth = new Float64Array(S * S)
for (let j = 0; j < S; j++)
  for (let i = 0; i < S; i++) {
    const x = (2 * (i + 0.5)) / S - 1
    const y = 1 - (2 * (j + 0.5)) / S
    pr[j * S + i] = Math.hypot(x, y)
    pth[j * S + i] = Math.atan2(y, x)
  }
const tab = basis.tabulate(pr, pth)
const field = new Float32Array(S * S)
const image = document.createElement('canvas')
image.width = S
image.height = S
const imgCtx = image.getContext('2d')!
const img = imgCtx.createImageData(S, S)
const px = new Uint32Array(img.data.buffer)
const luts = { dark: buildLut(DIVERGING_DARK), light: buildLut(DIVERGING_LIGHT) }

/** sin(ω t) amplitudes of every mode, normalised to the largest. */
let amp: Float64Array = new Float64Array(K)
let t = 0
/** Colour scale of the membrane. */
let range = 0
const strikeVersion = ref(0)

function gamma(md: Mode): number {
  return p.damping * 0.02 * md.j * (md.j / J01)
}

function restart() {
  t = 0
  range = 0
  if (p.view === 'strike') {
    amp = basis.strike(p.r0, p.th, p.width)
  } else {
    amp = new Float64Array(K)
    const k = basis.modes.findIndex((md) => md.m === p.m && md.n === p.n && md.kind === 'c')
    if (k >= 0) amp[k] = 1
  }
  let big = 0
  for (const a of amp) big = Math.max(big, Math.abs(a))
  if (big > 0) for (let k = 0; k < K; k++) amp[k] = amp[k]! / big
  strikeVersion.value++
  invalidate()
}

function step(dt: number) {
  t += dt * p.speed * ((2 * Math.PI) / J01)
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const wide = w > h * 1.25
  const D = wide ? Math.min(h - 20, w * 0.55) : Math.min(w - 20, h * 0.6)
  const dx = wide ? 10 : (w - D) / 2
  const dy = 10
  // --- The membrane.
  const coef = new Float64Array(K)
  const isMode = p.view === 'mode'
  for (let k = 0; k < K; k++) {
    const md = basis.modes[k]!
    if (amp[k] === 0) continue
    // A single mode is shown undamped, swinging steadily.
    coef[k] = amp[k]! * Math.sin(md.j * t) * (isMode ? 1 : Math.exp(-gamma(md) * t))
  }
  const lut = col.dark ? luts.dark : luts.light
  const N = S * S
  const active: number[] = []
  for (let k = 0; k < K; k++) if (Math.abs(coef[k]!) > 1e-4) active.push(k)
  // Mode by mode over the whole image: the table is mode-major, so this reads it in order.
  field.fill(0)
  for (const k of active) {
    const a = coef[k]!
    const off = k * N
    for (let q = 0; q < N; q++) field[q] += a * tab[off + q]!
  }
  let peak = 0
  for (let q = 0; q < N; q++) {
    const u = Math.abs(field[q]!)
    if (u > peak) peak = u
  }
  // Colour range follows the motion: it jumps up to new peaks and relaxes slowly,
  // so a dying ring stays visible without the colours flickering every swing.
  range = Math.max(peak, range * 0.995, 1e-3)
  for (let q = 0; q < N; q++) px[q] = pr[q]! > 1 ? 0 : lut[lutIndex(field[q]!, -range, range)]!
  imgCtx.putImageData(img, 0, 0)
  c.imageSmoothingEnabled = true
  c.drawImage(image, dx, dy, D, D)
  const cx = dx + D / 2
  const cy = dy + D / 2
  const R = D / 2
  c.strokeStyle = col.fg
  c.lineWidth = 3
  c.beginPath()
  c.arc(cx, cy, R, 0, 2 * Math.PI)
  c.stroke()
  if (isMode) {
    // Nodal lines: m diameters and n − 1 circles, which never move.
    c.strokeStyle = col.fg
    c.lineWidth = 1.5
    c.setLineDash([4, 4])
    const jmn = besselZero(p.m, p.n)
    for (let i = 1; i < p.n; i++) {
      c.beginPath()
      c.arc(cx, cy, (R * besselZero(p.m, i)) / jmn, 0, 2 * Math.PI)
      c.stroke()
    }
    for (let i = 0; i < p.m; i++) {
      const a = (Math.PI / 2 + i * Math.PI) / p.m
      c.beginPath()
      c.moveTo(cx - R * Math.cos(a), cy + R * Math.sin(a))
      c.lineTo(cx + R * Math.cos(a), cy - R * Math.sin(a))
      c.stroke()
    }
    c.setLineDash([])
  } else {
    // Where the mallet hit.
    const sx = cx + R * p.r0 * Math.cos(p.th)
    const sy = cy - R * p.r0 * Math.sin(p.th)
    c.strokeStyle = col.fg
    c.lineWidth = 2
    c.beginPath()
    c.arc(sx, sy, Math.max(5, R * p.width), 0, 2 * Math.PI)
    c.stroke()
  }

  // --- Spectrum.
  const sx0 = wide ? dx + D + 30 : 16
  const sy0 = wide ? 30 : dy + D + 30
  const sw = wide ? w - sx0 - 14 : w - 30
  const sh = wide ? h - sy0 - 34 : h - sy0 - 30
  if (sw < 60 || sh < 40) return
  const X = (f: number) => sx0 + (f / F_MAX) * sw
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.strokeRect(sx0 + 0.5, sy0 + 0.5, sw - 1, sh - 1)
  c.setLineDash([2, 4])
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'top'
  for (let f = 1; f <= F_MAX; f++) {
    c.beginPath()
    c.moveTo(X(f), sy0)
    c.lineTo(X(f), sy0 + sh)
    c.stroke()
    c.fillText(`${f}×`, X(f), sy0 + sh + 4)
  }
  c.setLineDash([])
  const heights = soundWeights()
  let hmax = 0
  for (const v of heights) hmax = Math.max(hmax, Math.abs(v))
  const labelled = [...heights.keys()].sort((a, b) => Math.abs(heights[b]!) - Math.abs(heights[a]!)).slice(0, 5)
  for (let k = 0; k < K; k++) {
    const md = basis.modes[k]!
    const f = md.j / J01
    if (f > F_MAX || !hmax) continue
    const v = Math.abs(heights[k]!) / hmax
    if (v < 0.004) continue
    const bh = v * (sh - 24)
    c.fillStyle = md.m === 0 ? col.series[0] : col.series[1]
    c.fillRect(X(f) - 2.5, sy0 + sh - bh, 5, bh)
    if (labelled.includes(k) && v > 0.05) {
      c.fillStyle = col.fg
      c.textBaseline = 'bottom'
      c.fillText(`(${md.m},${md.n})`, X(f), sy0 + sh - bh - 2)
      c.textBaseline = 'top'
    }
  }
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.textBaseline = 'bottom'
  const long = 'mode loudness vs frequency ÷ fundamental (dotted: a string’s harmonics)'
  const short = 'mode loudness vs frequency ÷ fundamental'
  c.fillText(sx0 + c.measureText(long).width <= w - 4 ? long : sx0 + c.measureText(short).width <= w - 4 ? short : 'loudness vs frequency', sx0, sy0 - 4)
}

/**
 * How strongly each mode sounds: its velocity amplitude ω·A, times a rough
 * radiation efficiency. A round mode pushes air like a piston; a mode with m
 * nodal diameters has patches moving in opposite directions, which mostly
 * cancel at a distance.
 */
function soundWeights(): Float64Array {
  return Float64Array.from(basis.modes, (md, k) => (amp[k]! * md.j) / (1 + md.m) ** 1.5)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// --- Sound, synthesised from the modes when the drum is struck.
let audio: AudioContext | null = null
function play() {
  if (!p.sound || p.view !== 'strike' || typeof AudioContext === 'undefined') return
  audio ??= new AudioContext()
  const ac = audio
  void ac.resume()
  const sr = ac.sampleRate
  const dur = 3
  const buf = ac.createBuffer(1, Math.floor(sr * dur), sr)
  const data = buf.getChannelData(0)
  const wts = soundWeights()
  for (let k = 0; k < K; k++) {
    const md = basis.modes[k]!
    const a = wts[k]!
    if (Math.abs(a) < 1e-3) continue
    const f = (p.pitch * md.j) / J01
    if (f > sr / 2.2) continue
    const tau = 1.6 / (p.damping + 0.15) / (md.j / J01)
    // Recurrence for sin(ωn) keeps this fast: s_{n+1} = 2cos(ω) s_n − s_{n−1}.
    const om = (2 * Math.PI * f) / sr
    const c2 = 2 * Math.cos(om)
    let s0 = 0
    let s1 = Math.sin(om)
    const decay = Math.exp(-1 / (tau * sr))
    let env = 1
    for (let i = 0; i < data.length; i++) {
      data[i] = data[i]! + a * s0 * env
      const s2 = c2 * s1 - s0
      s0 = s1
      s1 = s2
      env *= decay
    }
  }
  let peak = 0
  for (const v of data) peak = Math.max(peak, Math.abs(v))
  const g = 0.35 / (peak || 1)
  // A 3 ms fade-in avoids a click.
  const fade = Math.floor(0.003 * sr)
  for (let i = 0; i < data.length; i++) data[i] = data[i]! * g * Math.min(1, i / fade)
  const src = ac.createBufferSource()
  src.buffer = buf
  src.connect(ac.destination)
  src.start()
}
onBeforeUnmount(() => {
  void audio?.close()
})

function hit() {
  p.view = 'strike'
  restart()
  play()
}

function onDown(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const w = rect.width
  const h = rect.height
  const wide = w > h * 1.25
  const D = wide ? Math.min(h - 20, w * 0.55) : Math.min(w - 20, h * 0.6)
  const dx = wide ? 10 : (w - D) / 2
  const x = (e.clientX - rect.left - dx - D / 2) / (D / 2)
  const y = -(e.clientY - rect.top - 10 - D / 2) / (D / 2)
  const r = Math.hypot(x, y)
  if (r > 1) return
  p.r0 = Math.round(Math.min(drumSpecs.r0.max, r) * 100) / 100
  p.th = Math.round(Math.atan2(y, x) * 100) / 100
  hit()
}

watch(() => [p.view, p.m, p.n, p.r0, p.th, p.width], restart)
restart()

function reset() {
  resetParams()
  restart()
}

const strongest = computed(() => {
  void strikeVersion.value
  const wts = soundWeights()
  const big = Math.max(...wts.map(Math.abs)) || 1
  return [...wts.keys()]
    .sort((a, b) => Math.abs(wts[b]!) - Math.abs(wts[a]!))
    .slice(0, 4)
    .map((k) => {
      const md = basis.modes[k]!
      return `(${md.m},${md.n}) ${((Math.abs(wts[k]!) / big) * 100).toFixed(0)}%`
    })
    .join(', ')
})
const roundOnly = computed(() => {
  void strikeVersion.value
  return basis.modes.every((md, k) => md.m === 0 || Math.abs(amp[k]!) < 1e-3)
})
const modeInfo = computed(() => {
  const j = besselZero(p.m, p.n)
  return { ratio: j / J01, hz: (p.pitch * j) / J01 }
})
const viewLabels: Record<View, string> = { strike: 'Strike the drum', mode: 'One mode' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="The sound of a drum"
    lede="Strike a drum and its skin rings in many shapes at once, each with its own frequency. Unlike a string, those frequencies are not whole multiples of the lowest one. Click the drum to hit it and hear the result."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main drum"
      role="img"
      :aria-label="p.view === 'mode' ? `Drum mode (${p.m}, ${p.n}) with its nodal lines.` : `Drum struck at radius ${p.r0}; strongest modes ${strongest}.`"
      @pointerdown="onDown"
    />

    <template #readouts>
      <template v-if="p.view === 'strike'">
        <span>struck at r = <b>{{ p.r0.toFixed(2) }}</b></span>
        <span>strongest modes <b>{{ strongest }}</b></span>
        <span v-if="roundOnly">only round modes (m = 0): a centre strike</span>
      </template>
      <template v-else>
        <span>mode ({{ p.m }}, {{ p.n }}): <b>{{ p.m }}</b> nodal diameter{{ p.m === 1 ? '' : 's' }}, <b>{{ p.n - 1 }}</b> nodal
          circle{{ p.n === 2 ? '' : 's' }}</span>
        <span>frequency <b>{{ modeInfo.ratio.toFixed(3) }}</b> × the fundamental ({{ modeInfo.hz.toFixed(0) }} Hz)</span>
      </template>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.view" label="Show" :options="drumSpecs.view.options" :labels="viewLabels" />
      <template v-if="p.view === 'mode'">
        <RangeControl v-model="p.m" label="Nodal diameters m" :spec="drumSpecs.m" />
        <RangeControl v-model="p.n" label="Mode number n" :spec="drumSpecs.n" />
      </template>
      <template v-else>
        <RangeControl v-model="p.r0" label="Strike distance from centre" :spec="drumSpecs.r0" />
        <RangeControl v-model="p.width" label="Mallet width (soft = wide)" :spec="drumSpecs.width" />
        <RangeControl v-model="p.damping" label="Damping" :spec="drumSpecs.damping" />
        <button type="button" class="btn" @click="hit">Hit the drum</button>
      </template>
      <RangeControl v-model="p.speed" label="Slow motion (periods per second)" :spec="drumSpecs.speed" />
      <RangeControl v-model="p.pitch" label="Fundamental pitch" unit="Hz" :spec="drumSpecs.pitch" />
      <ToggleControl v-model="p.sound" label="Sound when struck" />
    </template>

    <template #explainer>
      <p>
        A drum skin of radius <TexMath expr="a" />, fixed at its rim, obeys the wave equation
        <TexMath expr="\partial_t^2 u = c^2 \nabla^2 u" />. Its normal modes, the shapes that swing without changing form, are
      </p>
      <TexMath display expr="u_{mn}(r, \theta, t) = J_m\!\left(j_{mn} \tfrac{r}{a}\right) \cos(m\theta)\, \sin(\omega_{mn} t), \qquad \omega_{mn} = \frac{c\, j_{mn}}{a}," />
      <p>
        where <TexMath expr="J_m" /> is a Bessel function and <TexMath expr="j_{mn}" /> its <TexMath expr="n" />-th zero, so
        the rim stays still. Mode <TexMath expr="(m, n)" /> has <TexMath expr="m" /> nodal diameters and
        <TexMath expr="n - 1" /> nodal circles that never move. For <TexMath expr="m \ge 1" /> there is a second copy with
        <TexMath expr="\sin m\theta" />, turned by a quarter of the spacing between diameters.
      </p>
      <p>
        A string's overtones are exactly 2, 3, 4… times its fundamental, and the ear hears one note. A drum's are
        <TexMath expr="j_{mn}/j_{01}" /> = 1.59, 2.14, 2.30, 2.65, 2.92…, nowhere near whole numbers. Real timpani have
        a clearer pitch because the air in the kettle shifts the main modes close to the ratios 2 : 3 : 4; this
        simulation is the bare skin.
      </p>
      <p>
        A strike gives the skin a velocity bump. Projecting that bump onto the modes gives each one's amplitude, and the
        sound is synthesised by adding those decaying sine waves. Hitting the centre, where every mode with a nodal diameter
        is still, excites only the round modes. A wide, soft mallet cannot excite modes smaller than itself. The tests check
        the Bessel functions and zeros against tables, that every mode solves the wave equation and vanishes on the rim, that
        the modes are orthogonal, that projection recovers a known mix of modes, the selection rule for a centre strike, and
        the inharmonic ratios.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.drum {
  aspect-ratio: 16 / 9;
  max-height: 540px;
  cursor: pointer;
}
@media (max-width: 600px) {
  .drum {
    aspect-ratio: 3 / 4;
  }
}
</style>
