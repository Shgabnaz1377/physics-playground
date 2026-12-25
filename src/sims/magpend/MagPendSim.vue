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
import { hexToRgb } from '@/lib/colormap'
import { SettleWatch, acceleration, magnets, settle, stepCached, type PendulumParams, type State } from '@/physics/magpend'
import { magpendSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(magpendSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => {
  resetMap()
  invalidate()
})

const BASIN = ['#e4572e', '#2a9d8f', '#e9c46a', '#8d6cc9', '#5aa832', '#d6559a']
const NAMES = ['red', 'teal', 'yellow', 'purple', 'green', 'pink']
const params = computed<PendulumParams>(() => ({ n: p.n, k: p.k, gamma: p.gamma, h: p.h }))
const M = computed(() => magnets(p.n))

/** Half the shorter side of the view, in pendulum units. */
const HALF = 2.4
let scale = 1
const toX = (x: number) => size.width / 2 + x * scale
const toY = (y: number) => size.height / 2 - y * scale

// ---- the basin map, computed a little each frame, coarse to fine ----
const off = document.createElement('canvas')
let img: ImageData | null = null
let GW = 0
let GH = 0
/** Settling time per cell, or NaN where not yet computed. */
let done: Float32Array = new Float32Array(0)
const STRIDES = [8, 4, 2, 1]
let pass = 0
let cursor = 0
const progress = ref(0)
let computedCells = 0

function resetMap() {
  GW = Math.max(16, Math.round(size.width / 3))
  GH = Math.max(16, Math.round(size.height / 3))
  off.width = GW
  off.height = GH
  img = new ImageData(GW, GH)
  done = new Float32Array(GW * GH).fill(NaN)
  pass = 0
  cursor = 0
  computedCells = 0
  progress.value = 0
}

function cellToWorld(i: number, j: number): [number, number] {
  const x = ((i + 0.5) * (size.width / GW) - size.width / 2) / scale
  const y = (size.height / 2 - (j + 0.5) * (size.height / GH)) / scale
  return [x, y]
}

function paint(i: number, j: number, s: number, magnet: number, time: number) {
  if (!img) return
  const [r, g, b] = magnet < 0 ? [60, 60, 60] : hexToRgb(BASIN[magnet]!)
  // Quick settlers bright, slow ones dark: the dark seams are where the bob wandered longest.
  const f = 1 - 0.65 * Math.min(1, time / 40)
  for (let jj = j; jj < Math.min(GH, j + s); jj++) {
    for (let ii = i; ii < Math.min(GW, i + s); ii++) {
      const k = (jj * GW + ii) * 4
      img.data[k] = r * f
      img.data[k + 1] = g * f
      img.data[k + 2] = b * f
      img.data[k + 3] = 255
    }
  }
}

function workOnMap(budgetMs: number) {
  if (!img || pass >= STRIDES.length) return false
  const t0 = performance.now()
  const P = params.value
  const Mv = M.value
  let any = false
  while (performance.now() - t0 < budgetMs && pass < STRIDES.length) {
    const s = STRIDES[pass]!
    const cols = Math.ceil(GW / s)
    const rows = Math.ceil(GH / s)
    if (cursor >= cols * rows) {
      pass++
      cursor = 0
      continue
    }
    const i = (cursor % cols) * s
    const j = Math.floor(cursor / cols) * s
    cursor++
    const idx = j * GW + i
    if (!Number.isNaN(done[idx]!)) continue
    const [x, y] = cellToWorld(i, j)
    const r = settle(x, y, P, 0.03, 60, Mv)
    done[idx] = r.time
    computedCells++
    paint(i, j, s, r.magnet, r.time)
    any = true
  }
  progress.value = Math.min(1, computedCells / (GW * GH))
  if (any) off.getContext('2d')!.putImageData(img, 0, 0)
  return true
}

// ---- the live pendulum ----
/** The same step and the same settling rule as the map, so the bob always lands where its colour says. */
const DT = 0.03
let bob: State = { x: p.x, y: p.y, vx: 0, vy: 0 }
let force: [number, number] = [0, 0]
let watcher = new SettleWatch(magnets(3), 3)
let trail: [number, number][] = []
let simT = 0
let owed = 0
let rest = 0
let landed = -1
const landedRef = ref(-1)
const landedAt = ref(0)

function release() {
  bob = { x: p.x, y: p.y, vx: 0, vy: 0 }
  force = acceleration(p.x, p.y, 0, 0, params.value, M.value)
  watcher = new SettleWatch(M.value, p.n)
  trail = [[bob.x, bob.y]]
  simT = 0
  owed = 0
  rest = 0
  landed = -1
  landedRef.value = -1
  // The answer in advance, from the same rule the map uses.
  const r = settle(p.x, p.y, params.value, 0.03, 60, M.value)
  landedAt.value = r.time
  landedRef.value = r.magnet
}

function step(dt: number) {
  const P = params.value
  const Mv = M.value
  if (landed >= 0) {
    rest += dt
    if (rest > 2.5) release()
    return
  }
  // Three pendulum time units a second, in the map's own fixed steps.
  owed += dt * 3
  while (owed >= DT && landed < 0) {
    owed -= DT
    stepCached(bob, force, DT, P, Mv)
    simT += DT
    trail.push([bob.x, bob.y])
    const m = watcher.update(bob, DT)
    if (m >= 0 || simT > 60) landed = Math.max(0, m)
  }
  if (trail.length > 3000) trail.splice(0, trail.length - 3000)
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const col = colors.value
  const w = size.width
  const h = size.height
  scale = Math.min(w, h) / 2 / HALF
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (p.basins) {
    workOnMap(11)
    c.imageSmoothingEnabled = false
    c.globalAlpha = col.dark ? 0.85 : 0.75
    c.drawImage(off, 0, 0, w, h)
    c.globalAlpha = 1
    if (pass < STRIDES.length) invalidate()
  } else {
    c.strokeStyle = col.grid
    c.lineWidth = 1
    for (let r = 0.5; r <= 3.5; r += 0.5) {
      c.beginPath()
      c.arc(toX(0), toY(0), r * scale, 0, 2 * Math.PI)
      c.stroke()
    }
  }
  // Trail, fading.
  const n = trail.length
  const trailColour = p.basins ? '#ffffff' : col.accent
  c.lineWidth = 1.6
  const seg = 60
  for (let a = 0; a < n - 1; a += seg) {
    c.globalAlpha = 0.25 + 0.75 * (a / n)
    c.strokeStyle = trailColour
    c.beginPath()
    c.moveTo(toX(trail[a]![0]), toY(trail[a]![1]))
    for (let k = a + 1; k <= Math.min(n - 1, a + seg); k++) c.lineTo(toX(trail[k]![0]), toY(trail[k]![1]))
    c.stroke()
  }
  c.globalAlpha = 1
  // Magnets.
  M.value.forEach(([x, y], i) => {
    c.fillStyle = BASIN[i]!
    c.strokeStyle = col.dark ? '#fff' : '#111'
    c.lineWidth = 2
    c.beginPath()
    c.arc(toX(x), toY(y), 9, 0, 2 * Math.PI)
    c.fill()
    c.stroke()
  })
  // Start and bob.
  c.strokeStyle = col.dark ? '#fff' : '#111'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(toX(p.x) - 7, toY(p.y) - 7)
  c.lineTo(toX(p.x) + 7, toY(p.y) + 7)
  c.moveTo(toX(p.x) + 7, toY(p.y) - 7)
  c.lineTo(toX(p.x) - 7, toY(p.y) + 7)
  c.stroke()
  c.fillStyle = '#fff'
  c.strokeStyle = '#111'
  c.beginPath()
  c.arc(toX(bob.x), toY(bob.y), 6, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  if (p.basins && pass < STRIDES.length) {
    c.fillStyle = col.dark ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.7)'
    c.fillRect(6, h - 26, 170, 20)
    c.fillStyle = col.fg
    c.font = '12px system-ui, sans-serif'
    c.textAlign = 'left'
    c.fillText(`mapping the basins… ${Math.round(progress.value * 100)}%`, 12, h - 12)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(
  () => [p.n, p.gamma, p.k, p.h],
  () => {
    resetMap()
    release()
    invalidate()
  },
)
watch(
  () => [p.x, p.y],
  () => {
    release()
    invalidate()
  },
  { immediate: true },
)
watch(() => p.basins, () => invalidate())

function onPointer(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const x = (e.clientX - rect.left - size.width / 2) / scale
  const y = (size.height / 2 - (e.clientY - rect.top)) / scale
  const clamp = (v: number) => Math.round(Math.max(-2.4, Math.min(2.4, v)) * 100) / 100
  p.x = clamp(x)
  p.y = clamp(y)
}

function reset() {
  resetParams()
  resetMap()
  release()
}

const landsOn = computed(() => (landedRef.value < 0 ? 'none yet' : `the ${NAMES[landedRef.value]} magnet`))
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Magnetic pendulum: fractal basins"
    lede="An iron bob swings over a few magnets until friction stops it over one. Which one? Colour every starting point by the answer and the map turns into a fractal: a tiny nudge can change the ending."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A pendulum over ${p.n} magnets, released at (${p.x}, ${p.y}); it comes to rest over ${landsOn}.`"
      @pointerdown="onPointer"
    />

    <template #readouts>
      <span>released at <b>({{ p.x.toFixed(2) }}, {{ p.y.toFixed(2) }})</b></span>
      <span>comes to rest over <b>{{ landsOn }}</b></span>
      <span>after <b>{{ landedAt.toFixed(1) }} s</b></span>
      <span v-if="p.basins">basin map <b>{{ Math.round(progress * 100) }}%</b> drawn</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.n" label="Magnets" :spec="magpendSpecs.n" />
      <RangeControl v-model="p.gamma" label="Friction" :spec="magpendSpecs.gamma" hint="less friction, finer stripes" />
      <RangeControl v-model="p.k" label="Pull to the centre" :spec="magpendSpecs.k" hint="gravity on the pendulum" />
      <RangeControl v-model="p.h" label="Height above the magnets" :spec="magpendSpecs.h" />
      <ToggleControl v-model="p.basins" label="Colour each start by the magnet it ends on" />
      <p class="hint">Click the picture to release the bob somewhere else.</p>
    </template>

    <template #explainer>
      <p>
        The bob hangs on a long string, so for small swings it moves in a plane, pulled back to the centre by gravity, slowed by
        friction and attracted by each magnet at <TexMath expr="\mathbf m_i" />, a height <TexMath expr="h" /> below:
      </p>
      <TexMath display expr="\ddot{\mathbf r} = -k\,\mathbf r - \gamma\,\dot{\mathbf r} + \sum_i \frac{\mathbf m_i - \mathbf r}{\big(|\mathbf m_i - \mathbf r|^2 + h^2\big)^{3/2}} ." />
      <p>
        Friction drains the energy, so the bob must end at rest over one of the magnets. Near a magnet it simply falls in. Further
        out it swings past several, and every pass near a magnet is a fork in the road: a slightly different approach sends it to
        a different neighbour. Each fork splits the region before it into stripes, the stripes split again, and the boundaries
        between the basins become fractal. Wherever three basins meet, every boundary point touches all three, the Wada property.
      </p>
      <p>
        This is chaos in a system that is anything but random: the same start always gives the same magnet, but to predict it
        you would need to know the start to more and more digits. The darker colours mark starts where the bob wandered longest.
        The map is computed here with a velocity-Verlet integrator, coarse first and then refined, a few thousand starts a frame.
      </p>
      <p>
        The tests check that the force is the gradient of the potential and the centre is an equilibrium, that energy is kept
        without friction and only lost with it, that a bob released next to a magnet stays there, that the basins have the
        symmetry of the magnets, and that a short line crosses basin boundaries dozens of times.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(380px, 46vw, 560px);
  display: block;
  border-radius: 8px;
  cursor: crosshair;
}
@media (max-width: 640px) {
  .stage {
    height: 420px;
  }
}
.hint {
  font-size: 0.85rem;
  color: var(--fg-muted);
  margin: 0.25rem 0 0;
}
</style>
