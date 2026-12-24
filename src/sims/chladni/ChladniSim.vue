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
import { amplitude, onNodes, relativeFrequency, shake } from '@/physics/chladni'
import { mulberry32 } from '@/lib/random'
import { chladniSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(chladniSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const N = 9000
const rnd = mulberry32(11)
const xs = new Float32Array(N)
const ys = new Float32Array(N)
const sign = computed<1 | -1>(() => (p.mix === 'plus' ? 1 : -1))
const settled = ref(0)
let frame = 0

function scatter() {
  for (let i = 0; i < N; i++) {
    xs[i] = rnd()
    ys[i] = rnd()
  }
  settled.value = onNodes(xs, ys, p.n, p.m, sign.value)
  invalidate()
}

function step() {
  // Two shakes a frame: the sand settles in a few seconds.
  shake(xs, ys, p.n, p.m, sign.value, p.shake, rnd)
  shake(xs, ys, p.n, p.m, sign.value, p.shake, rnd)
  if (++frame % 10 === 0) settled.value = onNodes(xs, ys, p.n, p.m, sign.value)
}

// The vibration's shape, drawn faintly under the sand: computed once per pattern.
const off = document.createElement('canvas')
let offKey = ''
function field(res: number) {
  const key = `${p.n},${p.m},${p.mix},${res},${colors.value.dark}`
  if (key === offKey) return
  offKey = key
  off.width = res
  off.height = res
  const g = off.getContext('2d')!
  const img = g.createImageData(res, res)
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const a = amplitude(p.n, p.m, sign.value, (i + 0.5) / res, (j + 0.5) / res) / 2
      const k = (j * res + i) * 4
      // Red where the plate moves up, blue where it moves down, dark at the nodes.
      img.data[k] = 46 + Math.max(0, a) * 90
      img.data[k + 1] = 50 + Math.abs(a) * 20
      img.data[k + 2] = 62 + Math.max(0, -a) * 110
      img.data[k + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  c.fillStyle = colors.value.bg
  c.fillRect(0, 0, w, h)
  const s = Math.min(w, h) - 24
  const x0 = (w - s) / 2
  const y0 = (h - s) / 2
  field(160)
  c.imageSmoothingEnabled = true
  c.drawImage(off, x0, y0, s, s)
  c.fillStyle = '#f3e6c4'
  const d = s > 500 ? 1.6 : 1.3
  for (let i = 0; i < N; i++) c.fillRect(x0 + xs[i]! * s - d / 2, y0 + ys[i]! * s - d / 2, d, d)
  c.strokeStyle = colors.value.muted
  c.lineWidth = 1.5
  c.strokeRect(x0, y0, s, s)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.n, p.m, p.mix], scatter, { immediate: true })
watch(() => p.shake, () => invalidate())

function reset() {
  resetParams()
  scatter()
}

const f = computed(() => relativeFrequency(p.n, p.m))
const f0 = relativeFrequency(1, 0)
const degenerate = computed(() => p.n !== p.m)
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Chladni figures: sand on a singing plate"
    lede="Bow a metal plate and sand on it dances off the parts that move and gathers where the plate stays still. Pick a mode and watch the grains draw its nodal lines."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`Sand on a square plate vibrating in the (${p.n}, ${p.m}) ${p.mix} pattern, ${Math.round(settled * 100)}% of it on the nodal lines.`"
    />

    <template #readouts>
      <span>pattern <b>({{ p.n }}, {{ p.m }}) {{ p.mix }}</b></span>
      <span>pitch <b>{{ (f / f0).toFixed(0) }}×</b> the (1, 0) note</span>
      <span>sand on the nodal lines <b>{{ Math.round(settled * 100) }}%</b></span>
      <span v-if="degenerate">shares its pitch with the ({{ p.m }}, {{ p.n }}) and the other mix</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.n" label="Waves across, n" :spec="chladniSpecs.n" />
      <RangeControl v-model="p.m" label="Waves down, m" :spec="chladniSpecs.m" />
      <ChoiceControl v-model="p.mix" label="Mix" :options="chladniSpecs.mix.options" :labels="{ plus: 'Plus', minus: 'Minus' }" />
      <RangeControl v-model="p.shake" label="Shake" :spec="chladniSpecs.shake" />
    </template>

    <template #explainer>
      <p>
        In 1787 Ernst Chladni scattered sand on a metal plate and drew a violin bow across its edge. The plate sang, and the sand
        leapt off the vibrating regions and settled on the lines that stayed still, the nodes of the standing wave. Here each
        grain hops a random distance proportional to how strongly the plate moves beneath it, so it can only rest on a node.
      </p>
      <p>
        A free square plate's modes have no simple formula. A good approximation, used by Rayleigh and Ritz, writes the low ones
        as sums of two standing waves turned through a right angle:
      </p>
      <TexMath display expr="A(x, y) = \cos n\pi x\,\cos m\pi y \;\pm\; \cos m\pi x\,\cos n\pi y ." />
      <p>
        The two waves have the same frequency, which in this model grows as <TexMath expr="n^2 + m^2" />, so the plate can
        vibrate in either mix: the same note can draw two different figures. The faint colours show where the plate moves up
        (red) and down (blue) at one instant; the sand finds the dark lines between them. The approximation catches the look of
        real figures but not their exact frequencies, which depend on how the plate is held and its stiffness.
      </p>
      <p>
        The tests check the figures' symmetries under the square's reflections, that the degenerate patterns are orthogonal,
        and that shaken sand gathers on the nodes, from 13% of it at random to nearly all.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(360px, 46vw, 560px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 640px) {
  .stage {
    height: 380px;
  }
}
</style>
