<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { hexToRgb } from '@/lib/colormap'
import { RollingSeries } from '@/lib/series'
import { accuracy, adamStep, createAdam, createMlp, lossAndGrad, makeDataset, predict, workspace, type Dataset, type Mlp } from '@/physics/mlp'
import { neuralSpecs } from './params'
import { experiments } from './experiments'

const VIEW = 1.3
const GRID = 56
const MINI = 18
const HISTORY = 600

const { values: p, resetParams } = useUrlParams(neuralSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let seed = 1
const train = shallowRef<Dataset>(makeDataset(p.dataset, p.points, p.noise, 101))
const test = shallowRef<Dataset>(makeDataset(p.dataset, 200, p.noise, 202))
let net: Mlp = build()
let grad = new Float64Array(net.params.length)
let adam = createAdam(net.params.length)
let ws = workspace(net)
let idx: number[] = []
const steps = ref(0)
const stats = ref({ trainLoss: NaN, testLoss: NaN, trainAcc: NaN, testAcc: NaN })
const trainLoss = new RollingSeries(HISTORY)
const testLoss = new RollingSeries(HISTORY)
const plotVersion = ref(0)

/** Probability of class 1 on a GRID × GRID raster, and each hidden neuron on a MINI × MINI one. */
const field = new Float64Array(GRID * GRID)
let neuronMaps: Float64Array[][] = []
const heat = document.createElement('canvas')
heat.width = GRID
heat.height = GRID
const heatCtx = heat.getContext('2d')!
const heatImg = new ImageData(GRID, GRID)
const mini = document.createElement('canvas')
mini.width = MINI
mini.height = MINI
const miniCtx = mini.getContext('2d')!
const miniImg = new ImageData(MINI, MINI)

function build(): Mlp {
  const hidden = Array.from({ length: p.layers }, () => p.width)
  return createMlp(hidden, p.activation, p.features, seed)
}

function restart(newData = false) {
  if (newData) {
    train.value = makeDataset(p.dataset, p.points, p.noise, 101)
    test.value = makeDataset(p.dataset, 200, p.noise, 202)
  }
  net = build()
  grad = new Float64Array(net.params.length)
  adam = createAdam(net.params.length)
  ws = workspace(net)
  idx = Array.from(train.value.label, (_, i) => i)
  steps.value = 0
  trainLoss.clear()
  testLoss.clear()
  measure()
  plotVersion.value++
  invalidate()
}

function measure() {
  const tl = lossAndGrad(net, train.value, idx, 0, null, ws)
  const testIdx = Array.from(test.value.label, (_, i) => i)
  const vl = lossAndGrad(net, test.value, testIdx, 0, null, ws)
  stats.value = { trainLoss: tl, testLoss: vl, trainAcc: accuracy(net, train.value, ws), testAcc: accuracy(net, test.value, ws) }
  // Fields for drawing.
  for (let j = 0; j < GRID; j++) {
    const y = VIEW - ((j + 0.5) / GRID) * 2 * VIEW
    for (let i = 0; i < GRID; i++) field[j * GRID + i] = predict(net, -VIEW + ((i + 0.5) / GRID) * 2 * VIEW, y, ws)
  }
  const hidden = net.sizes.slice(1, -1)
  neuronMaps = hidden.map((n) => Array.from({ length: n }, () => new Float64Array(MINI * MINI)))
  for (let j = 0; j < MINI; j++) {
    const y = VIEW - ((j + 0.5) / MINI) * 2 * VIEW
    for (let i = 0; i < MINI; i++) {
      predict(net, -VIEW + ((i + 0.5) / MINI) * 2 * VIEW, y, ws)
      for (let l = 0; l < hidden.length; l++) {
        const h = ws.h[l + 1]!
        for (let k = 0; k < hidden[l]!; k++) neuronMaps[l]![k]![j * MINI + i] = h[k]!
      }
    }
  }
}

function step() {
  // Large networks on many points can't do 30 steps in a frame: stop after a 10 ms budget.
  const t0 = performance.now()
  for (let k = 0; k < p.speed && (k === 0 || performance.now() - t0 < 10); k++) {
    grad.fill(0)
    lossAndGrad(net, train.value, idx, p.lambda, grad, ws)
    adamStep(net.params, grad, adam, p.lr)
    steps.value++
  }
  measure()
  trainLoss.push(stats.value.trainLoss)
  testLoss.push(stats.value.testLoss)
  plotVersion.value++
}

function mix(a: [number, number, number], b: [number, number, number], t: number, bg: [number, number, number], strength: number) {
  // Blend the two class colours by probability, then wash towards the background so points stand out.
  const r = a[0] + (b[0] - a[0]) * t
  const g = a[1] + (b[1] - a[1]) * t
  const bl = a[2] + (b[2] - a[2]) * t
  const k = strength * Math.min(1, Math.abs(t - 0.5) * 2.2 + 0.15)
  return [bg[0] + (r - bg[0]) * k, bg[1] + (g - bg[1]) * k, bg[2] + (bl - bg[2]) * k] as const
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const c0 = hexToRgb(col.series[0]!)
  const c1 = hexToRgb(col.series[1]!)
  const bg = hexToRgb(col.bg.startsWith('#') ? col.bg : '#101318')
  const wide = w > h * 1.25
  const side = wide ? Math.min(h - 16, w * 0.55) : Math.min(w - 16, h * 0.58)
  const ox = 8
  const oy = 8

  // Decision field.
  const d = heatImg.data
  for (let i = 0; i < GRID * GRID; i++) {
    const [r, g, b] = mix(c0, c1, field[i]!, bg, col.dark ? 0.55 : 0.45)
    d[4 * i] = r
    d[4 * i + 1] = g
    d[4 * i + 2] = b
    d[4 * i + 3] = 255
  }
  heatCtx.putImageData(heatImg, 0, 0)
  c.imageSmoothingEnabled = true
  c.drawImage(heat, ox, oy, side, side)
  // The p = ½ contour by marching squares, with crossings interpolated along each edge.
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  c.beginPath()
  const cell = side / GRID
  const sx = (i: number) => ox + (i + 0.5) * cell
  const sy = (j: number) => oy + (j + 0.5) * cell
  const pts: number[] = []
  for (let j = 0; j + 1 < GRID; j++)
    for (let i = 0; i + 1 < GRID; i++) {
      const a = field[j * GRID + i]! - 0.5
      const b = field[j * GRID + i + 1]! - 0.5
      const cc = field[(j + 1) * GRID + i + 1]! - 0.5
      const d = field[(j + 1) * GRID + i]! - 0.5
      pts.length = 0
      // Edges in order round the square: top, right, bottom, left.
      if (a > 0 !== b > 0) pts.push(sx(i + a / (a - b)), sy(j))
      if (b > 0 !== cc > 0) pts.push(sx(i + 1), sy(j + b / (b - cc)))
      if (cc > 0 !== d > 0) pts.push(sx(i + 1 - cc / (cc - d)), sy(j + 1))
      if (d > 0 !== a > 0) pts.push(sx(i), sy(j + 1 - d / (d - a)))
      for (let k = 0; k + 3 < pts.length; k += 4) {
        c.moveTo(pts[k]!, pts[k + 1]!)
        c.lineTo(pts[k + 2]!, pts[k + 3]!)
      }
    }
  c.stroke()
  // Points: training filled, test hollow.
  const X = (x: number) => ox + ((x + VIEW) / (2 * VIEW)) * side
  const Y = (y: number) => oy + ((VIEW - y) / (2 * VIEW)) * side
  const dots = (data: Dataset, hollow: boolean) => {
    for (let i = 0; i < data.label.length; i++) {
      c.beginPath()
      c.arc(X(data.x[i]!), Y(data.y[i]!), hollow ? 3 : 3.2, 0, 2 * Math.PI)
      const color = data.label[i] ? col.series[1]! : col.series[0]!
      if (hollow) {
        c.strokeStyle = color
        c.lineWidth = 1.5
        c.stroke()
      } else {
        c.fillStyle = color
        c.fill()
        c.strokeStyle = col.bg
        c.lineWidth = 1
        c.stroke()
      }
    }
  }
  dots(train.value, false)
  if (p.test) dots(test.value, true)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.strokeRect(ox + 0.5, oy + 0.5, side - 1, side - 1)

  // Network diagram, beside (wide) or below (narrow) the field.
  const nx0 = wide ? ox + side + 24 : ox
  const ny0 = wide ? oy : oy + side + 16
  const nw = wide ? w - nx0 - 12 : w - 16
  const nh = wide ? h - 16 : h - ny0 - 8
  if (nw < 60 || nh < 40) return
  const sizes = net.sizes
  const L = sizes.length
  const colX = (l: number) => nx0 + 20 + (l / (L - 1)) * (nw - 40)
  const maxN = Math.max(...sizes)
  const box = Math.max(6, Math.min(26, (nh - 8) / maxN - 4, (nw / L) * 0.4))
  const rowY = (l: number, k: number) => ny0 + nh / 2 + (k - (sizes[l]! - 1) / 2) * (box + 4)
  // Edges.
  let wmax = 1e-9
  for (let l = 0; l + 1 < L; l++) for (let i = net.wOff[l]!; i < net.bOff[l]!; i++) wmax = Math.max(wmax, Math.abs(net.params[i]!))
  for (let l = 0; l + 1 < L; l++) {
    const nin = sizes[l]!
    for (let j = 0; j < sizes[l + 1]!; j++)
      for (let i = 0; i < nin; i++) {
        const wv = net.params[net.wOff[l]! + j * nin + i]!
        c.strokeStyle = wv > 0 ? col.series[1]! : col.series[0]!
        c.globalAlpha = Math.min(0.9, 0.08 + Math.abs(wv) / wmax)
        c.lineWidth = 0.5 + 2.5 * (Math.abs(wv) / wmax)
        c.beginPath()
        c.moveTo(colX(l) + box / 2, rowY(l, i))
        c.lineTo(colX(l + 1) - box / 2, rowY(l + 1, j))
        c.stroke()
      }
  }
  c.globalAlpha = 1
  // Nodes: inputs labelled, hidden neurons as tiny maps of their own output, output as the main field.
  const inputs = p.features === 'xy' ? ['x', 'y'] : ['x', 'y', 'x²', 'y²', 'xy']
  c.font = `${Math.max(9, Math.min(12, box * 0.6))}px system-ui, sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let l = 0; l < L; l++)
    for (let k = 0; k < sizes[l]!; k++) {
      const x = colX(l) - box / 2
      const y = rowY(l, k) - box / 2
      if (l === 0) {
        c.fillStyle = col.muted
        c.fillText(inputs[k]!, colX(l) - box / 2 - 8, rowY(l, k))
        c.strokeStyle = col.muted
        c.strokeRect(x, y, box, box)
      } else if (l === L - 1) {
        c.drawImage(heat, x, y, box, box)
        c.strokeStyle = col.fg
        c.strokeRect(x, y, box, box)
      } else {
        const m = neuronMaps[l - 1]?.[k]
        if (m) {
          const dd = miniImg.data
          const lo = p.activation === 'tanh' ? -1 : 0
          let hi = 1
          if (p.activation === 'relu') for (let i = 0; i < m.length; i++) hi = Math.max(hi, m[i]!)
          for (let i = 0; i < MINI * MINI; i++) {
            const [r, g, b] = mix(c0, c1, (m[i]! - lo) / (hi - lo), bg, 0.8)
            dd[4 * i] = r
            dd[4 * i + 1] = g
            dd[4 * i + 2] = b
            dd[4 * i + 3] = 255
          }
          miniCtx.putImageData(miniImg, 0, 0)
          c.drawImage(mini, x, y, box, box)
        }
        c.strokeStyle = col.grid
        c.strokeRect(x, y, box, box)
      }
    }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(() => [p.dataset, p.noise, p.points], () => restart(true))
watch(() => [p.layers, p.width, p.activation, p.features], () => restart(false))
watch(() => p.test, () => invalidate())
restart(true)

function newWeights() {
  seed++
  restart(false)
}

function reset() {
  resetParams()
  seed = 1
  restart(true)
}

const params = computed(() => {
  void steps.value
  return net.params.length
})
const series = computed<PlotSeries[]>(() => [
  { label: 'training loss', color: 0, get length() { return trainLoss.length }, at: (i) => trainLoss.at(i) },
  { label: 'test loss', color: 1, get length() { return testLoss.length }, at: (i) => testLoss.at(i) },
])
const fmtLoss = (v: number) => (v < 0.001 ? v.toExponential(1) : v.toFixed(3))
const datasetLabels = { spiral: 'Two spirals', circles: 'Circle in a ring', xor: 'XOR (four quadrants)', moons: 'Two moons' }
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Neural network: learning a boundary"
    lede="A small neural network learns to tell two classes of points apart, live. Watch the decision boundary bend, see what each hidden neuron has learned to detect, and push it into overfitting."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main neural"
      role="img"
      :aria-label="`A neural network with ${params} parameters classifying the ${datasetLabels[p.dataset]} dataset; training accuracy ${(stats.trainAcc * 100).toFixed(0)} percent.`"
    />
    <LinePlot :series="series" :version="plotVersion" title="Cross-entropy loss over training (log scale)" log-y :y-min="-4" :y-max="0.3" :height="110" />

    <template #readouts>
      <span>step <b>{{ steps }}</b></span>
      <span>{{ params }} parameters</span>
      <span>loss train <b>{{ fmtLoss(stats.trainLoss) }}</b> / test <b>{{ fmtLoss(stats.testLoss) }}</b></span>
      <span>accuracy train <b>{{ (stats.trainAcc * 100).toFixed(1) }}%</b> / test <b>{{ (stats.testAcc * 100).toFixed(1) }}%</b></span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.dataset" label="Data" :options="neuralSpecs.dataset.options" :labels="datasetLabels" />
      <RangeControl v-model="p.noise" label="Noise" :spec="neuralSpecs.noise" />
      <RangeControl v-model="p.points" label="Training points" :spec="neuralSpecs.points" />
      <ChoiceControl v-model="p.features" label="Inputs" :options="neuralSpecs.features.options" :labels="{ xy: 'x, y', xy2: 'x, y, x², y², xy' }" />
      <RangeControl v-model="p.layers" label="Hidden layers" :spec="neuralSpecs.layers" />
      <RangeControl v-if="p.layers > 0" v-model="p.width" label="Neurons per layer" :spec="neuralSpecs.width" />
      <ChoiceControl v-if="p.layers > 0" v-model="p.activation" label="Activation" :options="neuralSpecs.activation.options" :labels="{ tanh: 'tanh', relu: 'ReLU' }" />
      <RangeControl v-model="p.lr" label="Learning rate (Adam)" :spec="neuralSpecs.lr" />
      <RangeControl v-model="p.lambda" label="Weight decay λ" :spec="neuralSpecs.lambda" />
      <RangeControl v-model="p.speed" label="Steps per frame" :spec="neuralSpecs.speed" />
      <ToggleControl v-model="p.test" label="Show the test points (hollow)" />
      <button class="btn" type="button" @click="newWeights">New random weights</button>
    </template>

    <template #explainer>
      <p>
        Each neuron takes a weighted sum of the layer before it and passes it through a non-linear
        activation, <TexMath expr="\tanh" /> or <TexMath expr="\max(0, z)" />. The last neuron squashes its
        sum with the logistic function into a probability that the point is orange:
      </p>
      <TexMath display expr="\mathbf{h}_{l+1} = f(W_l \mathbf{h}_l + \mathbf{b}_l),\qquad p = \frac{1}{1 + e^{-(\mathbf{w}\cdot\mathbf{h}_L + b)}}." />
      <p>
        Training lowers the average cross-entropy
        <TexMath expr="-\big[t\log p + (1-t)\log(1-p)\big]" /> plus an optional penalty
        <TexMath expr="\tfrac12\lambda\lVert W\rVert^2" />. Backpropagation computes the gradient of that loss
        with respect to every weight by the chain rule, layer by layer from the output back, and Adam takes a
        step downhill using running averages of the gradient and its square.
      </p>
      <p>
        The small squares in the diagram show what each hidden neuron outputs over the whole plane: the first
        layer can only draw straight edges, and deeper layers combine them into curves. Lines are weights:
        orange positive, teal negative, thicker for larger.
      </p>
      <p>
        The test points are drawn from the same distribution but never trained on. When the training loss
        keeps falling while the test loss rises, the network is memorising noise: overfitting. Fewer neurons,
        more data or weight decay all help.
      </p>
      <p>
        The tests check every component of the backpropagated gradient against finite differences, that one
        hidden layer solves XOR where logistic regression cannot, that squared inputs let a linear model
        separate the circles, that two layers learn the spiral, and that weight decay shrinks the weights.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.neural {
  aspect-ratio: 16 / 9;
  max-height: 560px;
}
@media (max-width: 600px) {
  .neural {
    aspect-ratio: 3 / 4;
  }
}
</style>
