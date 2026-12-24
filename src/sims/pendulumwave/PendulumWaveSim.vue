<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { evolve, lengths, stretch } from '@/physics/pendulumwave'
import { pendulumWaveSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(pendulumWaveSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const L = computed(() => lengths(p.N, p.cycle, p.n0))
const th0 = computed(() => (p.amp * Math.PI) / 180)
let theta: number[] = []
let omega: number[] = []
const t = ref(0)

function release() {
  theta = L.value.map(() => th0.value)
  omega = L.value.map(() => 0)
  t.value = 0
  invalidate()
}

function step(dt: number) {
  const T = dt * p.speed
  for (let n = 0; n < theta.length; n++) [theta[n], omega[n]] = evolve(theta[n]!, omega[n]!, L.value[n]!, T, 1 / 300)
  t.value += T
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const N = theta.length
  const Lmax = L.value[0]!
  // Side view, looking along the row from slightly above: the far pendulums sit higher and to the right.
  const sideH = h * 0.6
  const S = Math.min((sideH - 30) / (Lmax * 1.45), w / (Lmax * 3.2))
  const depth = (n: number) => n / Math.max(1, N - 1) - 0.5
  const px = (n: number) => w * 0.5 + depth(n) * Lmax * S * 1.1
  const py = (n: number) => 20 + (0.5 - depth(n)) * Lmax * S * 0.35
  c.strokeStyle = col.muted
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(px(0) - 10, py(0))
  c.lineTo(px(N - 1) + 10, py(N - 1))
  c.stroke()
  for (let n = N - 1; n >= 0; n--) {
    const x0 = px(n)
    const y0 = py(n)
    const l = L.value[n]!
    const bx = x0 + Math.sin(theta[n]!) * l * S
    const by = y0 + Math.cos(theta[n]!) * l * S
    c.strokeStyle = col.grid
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(bx, by)
    c.stroke()
    c.fillStyle = col.accent
    c.beginPath()
    c.arc(bx, by, 4 + 4 * (0.5 - depth(n)), 0, 2 * Math.PI)
    c.fill()
  }
  // From above: each pendulum's sideways position, the view where the snakes show.
  const top = sideH + 10
  const bh = h - top - 10
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText('seen from above', 10, top + 12)
  const cx = w / 2
  const half = Math.min(w * 0.42, Math.sin(Math.min(th0.value, Math.PI / 2)) * Lmax * S * 2.2)
  c.strokeStyle = col.grid
  c.beginPath()
  c.moveTo(cx, top + 18)
  c.lineTo(cx, top + bh)
  c.stroke()
  const dy = (bh - 26) / Math.max(1, N - 1)
  for (let n = 0; n < N; n++) {
    const off = (Math.sin(theta[n]!) / Math.sin(Math.max(th0.value, 1e-3))) * half
    c.fillStyle = col.accent
    c.beginPath()
    c.arc(cx + off, top + 22 + n * dy, Math.max(2.5, Math.min(6, dy * 0.4)), 0, 2 * Math.PI)
    c.fill()
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.N, p.cycle, p.n0, p.amp], release, { immediate: true })

function reset() {
  resetParams()
  release()
}

const k = computed(() => stretch(th0.value))
const realign = computed(() => p.cycle * k.value)
const into = computed(() => (t.value % realign.value) / realign.value)
const stepDeg = computed(() => {
  const f = into.value
  return 360 * Math.min(f, 1 - f)
})
const pattern = computed(() => {
  const f = into.value
  for (const q of [1, 2, 3, 4, 5, 6]) {
    for (let a = 1; a < q; a++) if (Math.abs(f - a / q) < 0.015) return q === 2 ? 'two lines' : `${q} lines`
  }
  if (f < 0.015 || f > 0.985) return 'one line'
  return f < 0.12 || f > 0.88 ? 'a travelling wave' : 'mixed'
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Pendulum waves"
    lede="Fifteen pendulums, each a little shorter than the last, released together. They dance through waves, snakes and apparent chaos, and fall back in line on cue."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`${p.N} pendulums, ${t.toFixed(0)} seconds after release, forming ${pattern}.`"
    />

    <template #readouts>
      <span>time <b>{{ t.toFixed(1) }} s</b></span>
      <span>back in line every <b>{{ realign.toFixed(1) }} s</b></span>
      <span>neighbours out of step by <b>{{ stepDeg.toFixed(0) }}°</b></span>
      <span>pattern <b>{{ pattern }}</b></span>
      <span>swing <b>{{ ((k - 1) * 100).toFixed(1) }}%</b> slower than a small one</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.N" label="Pendulums" :spec="pendulumWaveSpecs.N" />
      <RangeControl v-model="p.cycle" label="Cycle" unit="s" :spec="pendulumWaveSpecs.cycle" />
      <RangeControl v-model="p.n0" label="Swings of the longest per cycle" :spec="pendulumWaveSpecs.n0" />
      <RangeControl v-model="p.amp" label="Release angle" unit="°" :spec="pendulumWaveSpecs.amp" />
      <RangeControl v-model="p.speed" label="Speed" unit="×" :spec="pendulumWaveSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        A pendulum's swing time depends on its length. Here the lengths are chosen so that, in one cycle time T, the longest
        makes n₀ swings, the next n₀ + 1, and so on:
      </p>
      <TexMath display expr="L_n = g\left(\frac{T}{2\pi (n_0 + n)}\right)^2 ." />
      <p>
        At time t each pendulum is ahead of its neighbour by a fraction t/T of a swing. Early on that is a small, steady
        shift, a wave rolling down the row. At t = T/2 neighbours are half a swing apart and the row splits into two lines;
        at T/3 into three. In between, the pattern looks random, until at t = T every pendulum has made a whole number of
        swings and the line re-forms. Nothing is coordinating them: each one simply keeps its own time.
      </p>
      <p>
        That timekeeping is only exact for small swings. A pendulum released at angle θ₀ takes longer, by a factor
      </p>
      <TexMath display expr="\frac{2}{\pi} K\!\left(\sin\frac{\theta_0}{2}\right)," />
      <p>
        where K is the complete elliptic integral, computed here with Gauss's arithmetic–geometric mean. Since every pendulum
        is released at the same angle, all slow by the same factor and the line still re-forms, later. Each pendulum is
        integrated with the full sin θ equation.
      </p>
      <p>
        The tests check K against its known values, that the integrated swings keep the exact period at small and large
        angles, that the tuned lengths give n₀ + n swings, and that the row splits in two at half a cycle and re-forms at the
        stretched cycle time.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(420px, 48vw, 620px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 640px) {
  .stage {
    height: 460px;
  }
}
</style>
