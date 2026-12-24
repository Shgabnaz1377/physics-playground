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
import { bateman, count, lambda, stepNuclei } from '@/physics/decay'
import { mulberry32 } from '@/lib/random'
import { decaySpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(decaySpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const plot = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: pctx, size: psize } = useCanvas2D(plot, () => invalidate())

const l1 = computed(() => lambda(p.T1))
const l2 = computed(() => lambda(p.T2))
const tMax = computed(() => 6 * (p.chain ? Math.max(p.T1, p.T2) : p.T1))
let species = new Uint8Array(0)
let rnd = mulberry32(1)
const t = ref(0)
const counts = ref<[number, number, number]>([0, 0, 0])
/** Sampled history: time and counts of A, B and C. */
let hist: number[] = []
let decays = 0
let expDecays = 0
let window1 = 0
const activity = ref(0)
/** What λN predicts, averaged over the same window as the measured activity. */
const expectedActivity = ref(0)

function restart() {
  species = new Uint8Array(p.N)
  rnd = mulberry32(1)
  t.value = 0
  hist = [0, p.N, 0, 0]
  decays = 0
  expDecays = 0
  window1 = 0
  activity.value = 0
  expectedActivity.value = p.N * l1.value
  counts.value = [p.N, 0, 0]
  invalidate()
}

function step(dt: number) {
  if (t.value >= tMax.value) return
  const T = dt * p.speed
  // Small steps keep 1 − e^(−λ dt) close to the true per-step chance.
  const n = Math.max(1, Math.ceil(T / 0.02))
  const [a0, b0] = counts.value
  expDecays += (l1.value * a0 + (p.chain ? l2.value * b0 : 0)) * T
  for (let i = 0; i < n; i++) {
    const [d1, d2] = stepNuclei(species, l1.value, l2.value, T / n, rnd, p.chain)
    decays += d1 + d2
  }
  t.value += T
  window1 += T
  if (window1 >= 1) {
    activity.value = decays / window1
    expectedActivity.value = expDecays / window1
    decays = 0
    expDecays = 0
    window1 = 0
  }
  counts.value = count(species)
  hist.push(t.value, ...counts.value)
}

function draw() {
  drawGrid()
  drawPlot()
}

function drawGrid() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const N = species.length
  const cols = Math.ceil(Math.sqrt((N * w) / h))
  const rows = Math.ceil(N / cols)
  const cw = w / cols
  const ch = h / rows
  const gap = cw > 5 ? 1 : 0
  const fills = [col.accent, col.series[1]!, col.dark ? '#262b36' : '#dfe3ea']
  for (let k = 2; k >= 0; k--) {
    c.fillStyle = fills[k]!
    for (let i = 0; i < N; i++) {
      if (species[i] !== k) continue
      c.fillRect((i % cols) * cw + gap, Math.floor(i / cols) * ch + gap, cw - 2 * gap, ch - 2 * gap)
    }
  }
}

function drawPlot() {
  const c = pctx.value
  if (!c || psize.width < 10) return
  const w = psize.width
  const h = psize.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const ml = 52
  const mr = 12
  const mt = 22
  const mb = 26
  const N = p.N
  const X = (s: number) => ml + (s / tMax.value) * (w - ml - mr)
  const Y = (n: number) => h - mb - (n / N) * (h - mt - mb)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'right'
  for (const f of [0, 0.25, 0.5, 1]) {
    c.beginPath()
    c.moveTo(ml, Y(f * N))
    c.lineTo(w - mr, Y(f * N))
    c.stroke()
    c.fillText(`${Math.round(f * N)}`, ml - 5, Y(f * N) + 4)
  }
  c.textAlign = 'center'
  const T1 = p.T1
  for (let k = 0; k * T1 <= tMax.value + 1e-9; k++) {
    c.beginPath()
    c.moveTo(X(k * T1), h - mb)
    c.lineTo(X(k * T1), h - mb + 4)
    c.stroke()
    c.fillText(k === 0 ? '0' : `${k}T½`, X(k * T1), h - mb + 15)
  }
  const series = p.chain ? [0, 1, 2] : [0, 2]
  const cols3 = [col.accent, col.series[1]!, col.muted]
  // Bateman's prediction, dashed.
  c.setLineDash([5, 4])
  c.lineWidth = 1.5
  for (const k of series) {
    c.strokeStyle = cols3[k]!
    c.beginPath()
    for (let i = 0; i <= 200; i++) {
      const s = (i / 200) * tMax.value
      const v = p.chain ? bateman(N, l1.value, l2.value, s)[k]! : k === 0 ? N * Math.exp(-l1.value * s) : N * (1 - Math.exp(-l1.value * s))
      if (i) c.lineTo(X(s), Y(v))
      else c.moveTo(X(s), Y(v))
    }
    c.stroke()
  }
  c.setLineDash([])
  // The dice.
  c.lineWidth = 2
  for (const k of series) {
    c.strokeStyle = cols3[k]!
    c.beginPath()
    for (let i = 0; i < hist.length; i += 4) {
      const x = X(hist[i]!)
      const y = Y(hist[i + 1 + k]!)
      if (i) c.lineTo(x, y)
      else c.moveTo(x, y)
    }
    c.stroke()
  }
  c.textAlign = 'left'
  c.fillStyle = col.fg
  const title =
    w < 560
      ? 'counted (solid), predicted (dashed)'
      : p.chain
        ? 'nuclei of A, B and C: counted (solid) and Bateman (dashed)'
        : 'nuclei left and decayed: counted (solid) and N₀e^(−λt) (dashed)'
  c.fillText(title, ml, 14)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.N, p.T1, p.T2, p.chain], restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const expected = computed(() => bateman(p.N, l1.value, p.chain ? l2.value : 1e9, t.value))
const halves = computed(() => t.value / p.T1)
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Radioactive decay and half-lives"
    lede="Every nucleus rolls its own dice each moment, with no memory. Together they fall along a perfect exponential. Add a daughter that decays too and watch Bateman's chain."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`${counts[0]} of ${p.N} parent nuclei left after ${t.toFixed(1)} seconds.`"
    />
    <canvas ref="plot" class="plot" role="img" :aria-label="`Counts of each kind of nucleus over time, with the predicted curves.`" />

    <template #readouts>
      <span>time <b>{{ t.toFixed(1) }} s</b> ({{ halves.toFixed(2) }} half-lives)</span>
      <span>parent left <b>{{ counts[0] }}</b> (expected {{ expected[0].toFixed(0) }})</span>
      <span v-if="p.chain">daughter <b>{{ counts[1] }}</b> (expected {{ expected[1].toFixed(0) }})</span>
      <span>activity over the last second <b>{{ activity.toFixed(0) }}</b> decays/s (λN gives {{ expectedActivity.toFixed(0) }})</span>
    </template>

    <template #controls>
      <ToggleControl v-model="p.chain" label="Daughter decays too (A → B → C)" />
      <RangeControl v-model="p.T1" label="Parent half-life" unit="s" :spec="decaySpecs.T1" />
      <RangeControl v-if="p.chain" v-model="p.T2" label="Daughter half-life" unit="s" :spec="decaySpecs.T2" />
      <RangeControl v-model="p.N" label="Nuclei" :spec="decaySpecs.N" />
      <RangeControl v-model="p.speed" label="Speed" unit="×" :spec="decaySpecs.speed" />
    </template>

    <template #explainer>
      <p>
        An unstable nucleus has a fixed chance of decaying in each second, λ, whatever its age: a nucleus that has survived a
        thousand years is no more likely to go than a fresh one. Here every square is a nucleus rolling that die many times
        a second. Individually they are unpredictable; together their number falls as
      </p>
      <TexMath display expr="N(t) = N_0 e^{-\lambda t} = N_0 \left(\tfrac12\right)^{t/T_{1/2}}, \qquad T_{1/2} = \frac{\ln 2}{\lambda} ." />
      <p>
        The counted curve wanders around the smooth one by about √N, so a few nuclei give a lumpy curve and thousands a
        clean one. The activity, decays per second, is λN, and falls in step.
      </p>
      <p>
        Many daughters are radioactive too. For a chain A → B → C, Harry Bateman's 1910 solution gives
      </p>
      <TexMath display expr="N_B(t) = N_0\frac{\lambda_A}{\lambda_B - \lambda_A}\left(e^{-\lambda_A t} - e^{-\lambda_B t}\right) ," />
      <p>
        which rises, peaks at t = ln(λ_B/λ_A)/(λ_B − λ_A), and falls. If the parent lives much longer than the daughter,
        the daughter soon decays as fast as it is made, λ_B N_B = λ_A N_A: secular equilibrium, which keeps short-lived
        radon present wherever there is long-lived radium in the rock.
      </p>
      <p>
        The tests check halving each half-life, that Bateman's curves keep the total and peak where predicted, secular
        equilibrium, and that forty thousand memoryless dice follow the curves to within their statistical spread.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(240px, 26vw, 340px);
  display: block;
  border-radius: 8px;
}
.plot {
  width: 100%;
  height: 220px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
</style>
