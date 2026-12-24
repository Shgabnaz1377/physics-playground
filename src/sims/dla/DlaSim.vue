<script setup lang="ts">
import { ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { addParticle, createCluster, gyration, massRadiusDimension, type Cluster } from '@/physics/dla'
import { mulberry32 } from '@/lib/random'
import { dlaSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(dlaSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => repaint())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const SIZE = 641
let cluster: Cluster = createCluster(SIZE)
let rnd = mulberry32(1)
const count = ref(1)
const radius = ref(0)
const dim = ref(NaN)
const full = ref(false)
const rg = ref(0)

const img = document.createElement('canvas')
img.width = SIZE
img.height = SIZE
const g = img.getContext('2d')!
let data = g.createImageData(SIZE, SIZE)
let painted = 0

/** Colour by arrival: early particles deep blue, late ones pale gold. */
function shade(i: number, n: number): [number, number, number] {
  const f = Math.min(1, i / Math.max(1, n))
  const a: [number, number, number] = [40, 90, 200]
  const b: [number, number, number] = [255, 214, 120]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}

function repaint() {
  data = g.createImageData(SIZE, SIZE)
  painted = 0
  paintNew()
  invalidate()
}

function paintNew() {
  for (; painted < cluster.count; painted++) {
    const [r, gr, b] = shade(painted, p.target)
    const k = (cluster.ys[painted]! * SIZE + cluster.xs[painted]!) * 4
    data.data[k] = r
    data.data[k + 1] = gr
    data.data[k + 2] = b
    data.data[k + 3] = 255
  }
  g.putImageData(data, 0, 0)
}

function restart() {
  cluster = createCluster(SIZE, 30000)
  rnd = mulberry32(1)
  count.value = 1
  radius.value = 0
  rg.value = 0
  dim.value = NaN
  full.value = false
  repaint()
}

function step() {
  if (cluster.count > p.target || full.value) return
  const t0 = performance.now()
  while (performance.now() - t0 < 9 && cluster.count <= p.target) {
    if (!addParticle(cluster, rnd, p.stick)) {
      full.value = true
      break
    }
  }
  count.value = cluster.count
  radius.value = cluster.rMax
  rg.value = gyration(cluster)
  if (cluster.count > 300 && (cluster.count % 5 === 0 || full.value || cluster.count > p.target)) dim.value = massRadiusDimension(cluster)
  paintNew()
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.dark ? '#07090e' : '#0d1220'
  c.fillRect(0, 0, w, h)
  // Zoom so the cluster fills the view as it grows.
  const view = Math.min(SIZE, Math.max(120, cluster.rMax * 2.3))
  const s = Math.min(w, h) / view
  const m = SIZE >> 1
  c.imageSmoothingEnabled = false
  c.drawImage(img, m - view / 2, m - view / 2, view, view, w / 2 - (view * s) / 2, h / 2 - (view * s) / 2, view * s, view * s)
  c.strokeStyle = 'rgba(255,255,255,0.15)'
  c.setLineDash([4, 5])
  c.beginPath()
  c.arc(w / 2, h / 2, (cluster.rMax + 5) * s, 0, 2 * Math.PI)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = 'rgba(255,255,255,0.6)'
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText('walkers start on the dashed circle', 10, h - 10)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.stick], restart, { immediate: true })
watch(() => p.target, () => repaint())

function reset() {
  resetParams()
  restart()
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Diffusion-limited aggregation"
    lede="Particles wander in at random and stick where they first touch. The cluster grows branching arms like frost or lightning, a fractal with dimension 1.7."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A diffusion-limited aggregate of ${count} particles, ${radius.toFixed(0)} sites across from the seed to its furthest tip.`"
    />

    <template #readouts>
      <span>particles <b>{{ count.toLocaleString('en-US') }}</b></span>
      <span>radius <b>{{ radius.toFixed(0) }}</b> sites</span>
      <span>radius of gyration <b>{{ rg.toFixed(1) }}</b></span>
      <span>fractal dimension <b>{{ Number.isFinite(dim) ? dim.toFixed(2) : '…' }}</b></span>
      <span v-if="full"><b>reached the edge</b></span>
    </template>

    <template #controls>
      <RangeControl v-model="p.stick" label="Chance of sticking on contact" :spec="dlaSpecs.stick" />
      <RangeControl v-model="p.target" label="Particles" :spec="dlaSpecs.target" />
    </template>

    <template #explainer>
      <p>
        Start with one fixed particle. Release another far away and let it random-walk until it lands next to the
        cluster, then freeze it there. Repeat. Thomas Witten and Leonard Sander showed in 1981 that this simple rule,
        diffusion-limited aggregation, builds a branching fractal.
      </p>
      <p>
        The branching feeds itself. A random walker coming in from outside is far more likely to bump into a sticking-out
        tip than to find its way down a narrow fjord, so tips grow fastest and the fjords are shielded. The same instability
        shapes electrodeposits, mineral dendrites on rock, the fingers of air pushed into a viscous fluid, and the branches
        of lightning.
      </p>
      <p>
        The number of particles within radius r grows as
      </p>
      <TexMath display expr="N(r) \propto r^{D}, \qquad D \approx 1.71 \text{ in two dimensions} ," />
      <p>
        between a line (D = 1) and a filled disc (D = 2). The readout fits D from the inner half of the cluster. Lowering
        the chance of sticking lets walkers slide into gaps before they freeze, so the arms thicken, though on large scales
        the cluster stays fractal.
      </p>
      <p>
        Walkers far from the cluster jump straight to the circle they must cross before they could touch it, a standard
        trick that changes nothing but the speed. The colours run from the first particles, deep blue, to the latest. The
        tests check that the cluster is connected, that its dimension falls between 1.55 and 1.85, and that slippery
        walkers pack it tighter.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(380px, 48vw, 620px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 640px) {
  .stage {
    height: 380px;
  }
}
</style>
