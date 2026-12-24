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
import { createSolids, energyA, exchange, lnOmega, splitProbabilities, temperature, type Solids } from '@/physics/einstein'
import { mulberry32 } from '@/lib/random'
import { einsteinSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(einsteinSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const plot = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: pctx, size: psize } = useCanvas2D(plot, () => invalidate())

let rnd = mulberry32(1)
let solids: Solids = createSolids(1, 1, 0, 0, rnd)
const qA = ref(0)
/** Swaps tried so far, per oscillator. */
const sweeps = ref(0)
let hist: number[] = []

const P = computed(() => splitProbabilities(p.NA, p.NB, p.q))
const likeliest = computed(() => {
  let best = 0
  for (let a = 0; a <= p.q; a++) if (P.value[a]! > P.value[best]!) best = a
  return best
})
const spread = computed(() => {
  let m = 0
  let m2 = 0
  for (let a = 0; a <= p.q; a++) {
    m += a * P.value[a]!
    m2 += a * a * P.value[a]!
  }
  return Math.sqrt(Math.max(0, m2 - m * m))
})
const startA = computed(() => (p.start === 'hot-a' ? p.q : p.start === 'hot-b' ? 0 : Math.round((p.q * p.NA) / (p.NA + p.NB))))
const S0 = computed(() => lnOmega(p.NA, startA.value) + lnOmega(p.NB, p.q - startA.value))
const S = computed(() => lnOmega(p.NA, qA.value) + lnOmega(p.NB, p.q - qA.value))
const TA = computed(() => temperature(p.NA, qA.value))
const TB = computed(() => temperature(p.NB, p.q - qA.value))
/** log₁₀ of the chance of finding all the energy back where it started (the hot side). */
const backChance = computed(() => {
  const a = p.start === 'hot-b' ? 0 : p.q
  return Math.log10(P.value[a]!)
})

function restart() {
  rnd = mulberry32(1)
  solids = createSolids(p.NA, p.NB, startA.value, p.q - startA.value, rnd)
  qA.value = energyA(solids)
  sweeps.value = 0
  hist = [0, qA.value]
  invalidate()
}

function step(dt: number) {
  const n = p.NA + p.NB
  const steps = Math.round(p.rate * Math.min(dt, 0.05) * 60)
  exchange(solids, steps, rnd, p.contact)
  sweeps.value += steps / n
  qA.value = energyA(solids)
  hist.push(sweeps.value, qA.value)
  if (hist.length > 4000) hist = hist.filter((_, i) => i % 4 < 2)
}

/** Colour for a number of quanta: dark for none, through red and orange to yellow. */
function heat(k: number): string {
  const dark = colors.value.dark
  if (k === 0) return dark ? '#1b202a' : '#e3e6ec'
  const v = Math.min(1, k / 6)
  const r = Math.round(150 + 105 * Math.min(1, v * 1.6))
  const g = Math.round(30 + 200 * v * v)
  const b = Math.round(40 + 40 * v)
  return `rgb(${r},${g},${b})`
}

function layout(n: number, w: number, h: number) {
  // Squares as large as fit n of them in a w × h box.
  let s = Math.sqrt((w * h) / n)
  while (s > 1 && Math.floor(w / s) * Math.floor(h / s) < n) s -= 0.25
  return { s, cols: Math.max(1, Math.floor(w / s)) }
}

function drawSolids() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const top = 26
  const gap = 18
  const half = (w - gap) / 2
  // Both solids are drawn with the same square size, so a bigger solid looks bigger.
  const n = Math.max(p.NA, p.NB)
  const { s } = layout(n, half - 16, h - top - 10)
  const sides = [
    { x0: 8, N: p.NA, off: 0, name: 'A' },
    { x0: half + gap + 8, N: p.NB, off: p.NA, name: 'B' },
  ]
  c.font = '600 12px system-ui, sans-serif'
  for (const side of sides) {
    const cols = Math.max(1, Math.floor((half - 16) / s))
    for (let i = 0; i < side.N; i++) {
      c.fillStyle = heat(solids.quanta[side.off + i] ?? 0)
      const x = side.x0 + (i % cols) * s
      const y = top + Math.floor(i / cols) * s
      c.fillRect(x + 0.5, y + 0.5, Math.max(1, s - 1), Math.max(1, s - 1))
    }
    const q = side.name === 'A' ? qA.value : p.q - qA.value
    c.fillStyle = col.fg
    c.textAlign = 'left'
    c.fillText(half < 230 ? `${side.name}: ${q} quanta` : `${side.name}: ${side.N} oscillators, ${q} quanta`, side.x0, 16)
  }
  // The wall between them.
  c.strokeStyle = p.contact ? col.muted : col.fg
  c.lineWidth = p.contact ? 1.5 : 5
  c.setLineDash(p.contact ? [5, 5] : [])
  c.beginPath()
  c.moveTo(half + gap / 2, top - 4)
  c.lineTo(half + gap / 2, h - 6)
  c.stroke()
  c.setLineDash([])
}

function drawPlot() {
  const c = pctx.value
  if (!c || psize.width < 10) return
  const w = psize.width
  const h = psize.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const ml = 46
  const mr = Math.min(110, w * 0.2)
  const mt = 22
  const mb = 24
  const tMax = Math.max(20, sweeps.value * 1.05)
  const X = (t: number) => ml + (t / tMax) * (w - ml - mr)
  const Y = (a: number) => h - mb - (a / p.q) * (h - mt - mb)
  c.font = '11px system-ui, sans-serif'
  c.strokeStyle = col.grid
  c.fillStyle = col.muted
  c.lineWidth = 1
  c.textAlign = 'right'
  for (const f of [0, 0.5, 1]) {
    c.beginPath()
    c.moveTo(ml, Y(f * p.q))
    c.lineTo(w - mr, Y(f * p.q))
    c.stroke()
    c.fillText(`${Math.round(f * p.q)}`, ml - 5, Y(f * p.q) + 4)
  }
  c.textAlign = 'center'
  c.fillText('swaps per oscillator', (ml + w - mr) / 2, h - 6)
  // The likeliest split, with its ±σ band.
  const L = likeliest.value
  const sg = spread.value
  c.fillStyle = col.dark ? 'rgba(120, 200, 190, 0.14)' : 'rgba(15, 118, 110, 0.10)'
  c.fillRect(ml, Y(L + sg), w - mr - ml, Y(L - sg) - Y(L + sg))
  c.strokeStyle = col.accent
  c.setLineDash([5, 4])
  c.beginPath()
  c.moveTo(ml, Y(L))
  c.lineTo(w - mr, Y(L))
  c.stroke()
  c.setLineDash([])
  // The run.
  c.strokeStyle = col.series[1]!
  c.lineWidth = 2
  c.beginPath()
  for (let i = 0; i < hist.length; i += 2) {
    if (i) c.lineTo(X(hist[i]!), Y(hist[i + 1]!))
    else c.moveTo(X(hist[i]!), Y(hist[i + 1]!))
  }
  c.stroke()
  // The counted distribution of the split, on its side.
  let pmax = 0
  for (let a = 0; a <= p.q; a++) pmax = Math.max(pmax, P.value[a]!)
  const bx = w - mr + 8
  const bw = mr - 14
  c.fillStyle = col.accent
  c.globalAlpha = 0.5
  c.beginPath()
  c.moveTo(bx, Y(0))
  for (let a = 0; a <= p.q; a++) c.lineTo(bx + (P.value[a]! / pmax) * bw, Y(a))
  c.lineTo(bx, Y(p.q))
  c.closePath()
  c.fill()
  c.globalAlpha = 1
  c.fillStyle = col.fg
  c.textAlign = 'left'
  c.fillText(w < 520 ? 'quanta in A' : 'quanta in A: this run, and the likeliest split ± its spread', ml, 14)
  if (w >= 420) {
    c.fillStyle = col.muted
    c.textAlign = 'right'
    c.fillText('ways, ΩA·ΩB', w - 4, 14)
  }
}

function draw() {
  drawSolids()
  drawPlot()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.NA, p.NB, p.q, p.start], restart, { immediate: true })
watch(() => [p.contact], () => invalidate())

function reset() {
  resetParams()
  restart()
}

const startLabels = { 'hot-a': 'All in A (A hot, B cold)', 'hot-b': 'All in B', even: 'Already shared evenly' }
const fmtT = (x: number) => (x === 0 ? '0' : x.toFixed(2))
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Why heat flows from hot to cold"
    lede="Two solids made of quantum oscillators pass quanta of energy back and forth at random. Nothing pushes the energy one way, yet it flows from the hot solid to the cold one and stays shared: there are simply more ways for it to be."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`Solid A holds ${qA} quanta and solid B ${p.q - qA}; the likeliest split gives A ${likeliest}.`"
    />
    <canvas ref="plot" class="plot" role="img" aria-label="Quanta in solid A over time, with the likeliest split and the counted distribution." />

    <template #readouts>
      <span>A <b>{{ qA }}</b> quanta, kT = <b>{{ fmtT(TA) }} ε</b></span>
      <span>B <b>{{ p.q - qA }}</b> quanta, kT = <b>{{ fmtT(TB) }} ε</b></span>
      <span>likeliest split <b>{{ likeliest }} ± {{ spread.toFixed(1) }}</b> in A</span>
      <span>entropy S/k = ln Ω<sub>A</sub>Ω<sub>B</sub> = <b>{{ S.toFixed(1) }}</b> ({{ S >= S0 ? 'up' : 'down' }} {{ Math.abs(S - S0).toFixed(1) }} from the start)</span>
      <span v-if="p.start !== 'even'">chance of finding all the energy back in {{ p.start === 'hot-a' ? 'A' : 'B' }}: <b>10<sup>{{ backChance.toFixed(0) }}</sup></b></span>
      <span v-if="!p.contact">the wall insulates: no quanta cross</span>
    </template>

    <template #controls>
      <ToggleControl v-model="p.contact" label="Let the solids touch" />
      <ChoiceControl v-model="p.start" label="Start with" :options="einsteinSpecs.start.options" :labels="startLabels" />
      <RangeControl v-model="p.NA" label="Oscillators in A" :spec="einsteinSpecs.NA" />
      <RangeControl v-model="p.NB" label="Oscillators in B" :spec="einsteinSpecs.NB" />
      <RangeControl v-model="p.q" label="Quanta of energy" :spec="einsteinSpecs.q" />
      <RangeControl v-model="p.rate" label="Swaps per frame" :spec="einsteinSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        Einstein's model of a solid: N atoms, each a quantum oscillator that holds a whole number of quanta of energy ε.
        Here each square is an oscillator, brighter for more quanta. At every step a random oscillator hands one of its quanta, if
        it has any, to another picked at random. A move is exactly as likely as its reverse, so after a while every way of
        arranging the quanta is equally likely. The number of ways to put q quanta into N oscillators is
      </p>
      <TexMath display expr="\Omega(N, q) = \binom{q + N - 1}{q} ." />
      <p>
        With two solids in contact the split of the energy that turns up most is the one with the most arrangements,
        the peak of Ω<sub>A</sub>Ω<sub>B</sub>. For solids of hundreds of atoms that peak is so sharp that the split, once
        reached, practically never leaves it: the chance of all the energy going back is like 10 to the minus a hundred.
        That is the second law of thermodynamics. Entropy S = k ln Ω rises because there are more ways, not because
        anything drives it.
      </p>
      <p>The peak is where a quantum moved across changes neither entropy, which defines temperature:</p>
      <TexMath display expr="\frac{1}{T} = \frac{\partial S}{\partial E}, \qquad kT = \frac{\varepsilon}{\ln(1 + N/q)} ." />
      <p>
        Equal temperatures, not equal energies: a big solid ends up with more quanta than a small one at the same temperature.
        Small solids fluctuate visibly about the peak, by about its spread σ, and sometimes heat flows the wrong way for a
        moment.
      </p>
      <p>
        The tests check the counting against Pascal's rule, that the likeliest split shares the energy in proportion to size
        at equal temperatures, 1/T = dS/dq, that random swaps settle into the counted distribution, and that heat flows
        only when the solids touch.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(220px, 26vw, 320px);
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
