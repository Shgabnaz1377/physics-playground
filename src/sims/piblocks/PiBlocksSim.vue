<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { advanceTo, angle, finished, predictedCount, setup, type Blocks } from '@/physics/piblocks'
import { piBlocksSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(piBlocksSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const phase = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: fctx, size: fsize } = useCanvas2D(phase, () => invalidate())

let b: Blocks = setup(p.digits)
const count = ref(0)
const done = ref(false)
/** States after each collision in (√m₁v₁, √m₂v₂), thinned to at most MAXPTS. */
const MAXPTS = 4000
let pts: number[] = []
let every = 1

function start() {
  b = setup(p.digits)
  count.value = 0
  done.value = false
  every = Math.max(1, Math.ceil(predictedCount(1, b.m2) / MAXPTS))
  pts = [0, -Math.sqrt(b.m2)]
  invalidate()
}

function step(dt: number) {
  if (b.x2 > 40) return
  const target = b.t + dt * p.speed
  // Step event by event so the phase-space trace can record each collision.
  let guard = 0
  while (b.t < target && guard < 400000) {
    const before = b.collisions
    advanceTo(b, target, 1)
    if (b.collisions === before) break
    guard++
    if (b.collisions % every === 0) pts.push(b.v1, b.v2 * Math.sqrt(b.m2))
  }
  count.value = b.collisions
  done.value = finished(b)
}

function draw() {
  drawScene()
  drawPhase()
}

function drawScene() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const span = 9
  const s = (w - 40) / span
  const X = (x: number) => 30 + x * s
  const floor = h - 40
  c.fillStyle = col.muted
  c.fillRect(X(0) - 8, 20, 8, floor - 20)
  c.fillRect(X(0) - 8, floor, w, 3)
  // The small block, and the big one drawn larger as it gets heavier.
  const big = Math.min(2.2, 0.7 + 0.3 * (p.digits - 1))
  c.fillStyle = col.accent
  c.fillRect(X(b.x1), floor - b.w1 * s, b.w1 * s, b.w1 * s)
  c.fillStyle = col.series[1]!
  c.fillRect(X(b.x2), floor - big * s, big * s, big * s)
  c.fillStyle = col.bg
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  if (b.w1 * s > 32) c.fillText('1 kg', X(b.x1 + b.w1 / 2), floor - (b.w1 * s) / 2 + 4)
  c.fillText(massLabel.value, X(b.x2) + (big * s) / 2, floor - (big * s) / 2 + 4)
  // Velocity arrows.
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  const arrow = (x: number, y: number, v: number) => {
    if (Math.abs(v) < 1e-3) return
    const len = Math.max(-80, Math.min(80, v * 30))
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + len, y)
    c.lineTo(x + len - Math.sign(len) * 6, y - 4)
    c.moveTo(x + len, y)
    c.lineTo(x + len - Math.sign(len) * 6, y + 4)
    c.stroke()
  }
  arrow(X(b.x1 + b.w1 / 2), floor - b.w1 * s - 10, b.v1)
  arrow(X(b.x2 + big / 2), floor - big * s - 10, b.v2)
  // The counter.
  c.fillStyle = col.fg
  c.textAlign = 'right'
  c.font = `bold ${Math.round(Math.min(56, h * 0.2))}px ui-monospace, monospace`
  c.fillText(count.value.toLocaleString('en-US'), w - 16, 64)
  c.font = '12px system-ui, sans-serif'
  c.fillStyle = col.muted
  c.fillText(done.value ? 'collisions, and no more to come' : 'collisions', w - 16, 82)
}

function drawPhase() {
  const c = fctx.value
  if (!c || fsize.width < 10) return
  const w = fsize.width
  const h = fsize.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const R = Math.min(w, h) / 2 - 26
  const cx = w / 2
  const cy = h / 2
  const sc = R / Math.sqrt(b.m2)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.arc(cx, cy, R, 0, 2 * Math.PI)
  c.moveTo(cx - R - 10, cy)
  c.lineTo(cx + R + 10, cy)
  c.moveTo(cx, cy - R - 10)
  c.lineTo(cx, cy + R + 10)
  c.stroke()
  // The finishing region: both moving right, the big block faster.
  c.fillStyle = col.accent
  c.globalAlpha = 0.08
  c.beginPath()
  c.moveTo(cx, cy)
  const th = angle(1, b.m2)
  c.arc(cx, cy, R, -Math.PI / 2, -(Math.PI / 2 - th), false)
  c.closePath()
  c.fill()
  c.globalAlpha = 1
  c.strokeStyle = col.accent
  c.lineWidth = pts.length > 800 ? 0.6 : 1.2
  c.globalAlpha = pts.length > 800 ? 0.35 : 1
  c.beginPath()
  for (let i = 0; i < pts.length; i += 2) {
    const X = cx + pts[i]! * sc
    const Y = cy - pts[i + 1]! * sc
    if (i) c.lineTo(X, Y)
    else c.moveTo(X, Y)
  }
  c.stroke()
  c.globalAlpha = 1
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(cx + b.v1 * sc, cy - b.v2 * Math.sqrt(b.m2) * sc, 4, 0, 2 * Math.PI)
  c.fill()
  c.font = '11px system-ui, sans-serif'
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.fillText('√m₁ v₁ →', cx + R - 50, cy - 6)
  c.fillText('√m₂ v₂', cx + 6, cy - R - 2)
  c.fillText('energy is the circle', 8, 16)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => p.digits, start, { immediate: true })

function reset() {
  resetParams()
  start()
}

const ratio = computed(() => 100 ** (p.digits - 1))
const massLabel = computed(() => {
  const r = ratio.value
  return r < 1e5 ? `${r.toLocaleString('en-US')} kg` : `10^${Math.round(Math.log10(r))} kg`
})
const theta = computed(() => angle(1, ratio.value))
const predicted = computed(() => predictedCount(1, ratio.value))
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Counting π with colliding blocks"
    lede="A big block slides into a small one resting near a wall. Count the collisions: with masses in ratios of 100, the count spells out π."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A 1 kilogram block and a ${massLabel} block: ${count} collisions so far.`"
    />
    <canvas
      ref="phase"
      class="phase"
      role="img"
      :aria-label="`The blocks' state in phase space, stepping round a circle with each collision.`"
    />

    <template #readouts>
      <span>collisions <b>{{ count.toLocaleString('en-US') }}</b></span>
      <span>mass ratio <b>{{ ratio.toLocaleString('en-US') }}</b></span>
      <span>step angle θ <b>{{ theta < 0.001 ? theta.toExponential(3) : theta.toFixed(4) }}</b> rad</span>
      <span>π/θ predicts <b>{{ predicted.toLocaleString('en-US') }}</b></span>
      <span v-if="done"><b>finished</b>: both blocks drift away</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.digits" label="Digits of π" :spec="piBlocksSpecs.digits" />
      <RangeControl v-model="p.speed" label="Speed" unit="×" :spec="piBlocksSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        A small block rests between a wall and a big block sliding towards it. The floor has no friction and every
        collision is perfectly elastic. The small block shuttles back and forth, slowing the big one, until the big block
        turns round and both slide away. With equal masses there are 3 collisions. Make the big block 100 times heavier
        and there are 31; 10,000 times heavier, 314; ten billion, 314,159. Gregory Galperin found this in 2003.
      </p>
      <p>
        The reason is geometry. Use <TexMath expr="(\sqrt{m_1}\,v_1,\ \sqrt{m_2}\,v_2)" /> as coordinates and the kinetic
        energy is the radius of a circle. A wall bounce flips the small block's velocity, a reflection; a collision between
        the blocks also conserves momentum, a straight line in these coordinates, and works out as a reflection in a line at
        angle θ. Two reflections make a turn by 2θ, where
      </p>
      <TexMath display expr="\tan\theta = \sqrt{\frac{m_1}{m_2}} ." />
      <p>
        The collisions stop once the state lands in the thin wedge where both blocks move right and the big one is faster.
        That takes the largest N with Nθ &lt; π. For a ratio of 100^(k−1), θ is very nearly 10^(1−k), so N counts the
        first k digits of π.
      </p>
      <p>
        Collisions are handled exactly, event by event, so even the 314,159 crammed into a split second near the wall are
        all counted. The tests check the first six digits, the angle argument, energy conservation and the final state.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(240px, 24vw, 320px);
  display: block;
  border-radius: 8px;
}
.phase {
  width: 100%;
  height: 300px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
</style>
