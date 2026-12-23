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
import { mulberry32 } from '@/lib/random'
import { correlation, exactS, measurePair, Tally, type Source } from '@/physics/bell'
import { bellSpecs } from './params'
import { experiments } from './experiments'

const DEG = Math.PI / 180
/** Above this rate pairs are counted without being drawn in flight. */
const DRAW_LIMIT = 40
const FLIGHT = 0.9

const { values: p, resetParams } = useUrlParams(bellSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let rnd = mulberry32(1)
let tally = new Tally()
interface Flying {
  t: number
  i: 0 | 1
  j: 0 | 1
  A: 1 | -1
  B: 1 | -1
}
let flying: Flying[] = []
let last: Flying | null = null
let flash = 0
let acc = 0
const version = ref(0)

function restart() {
  rnd = mulberry32(1)
  tally = new Tally()
  flying = []
  last = null
  acc = 0
  version.value++
  invalidate()
}

function settings() {
  return { a: p.a * DEG, a2: p.a2 * DEG, b: p.b * DEG, b2: p.b2 * DEG }
}

function emit(): Flying {
  const s = settings()
  const i: 0 | 1 = rnd() < 0.5 ? 0 : 1
  const j: 0 | 1 = rnd() < 0.5 ? 0 : 1
  const o = measurePair(p.source as Source, i ? s.a2 : s.a, j ? s.b2 : s.b, rnd)
  return { t: 0, i, j, A: o.A, B: o.B }
}

function step(dt: number) {
  acc += dt * p.rate
  const n = Math.min(Math.floor(acc), 20000)
  acc -= Math.floor(acc)
  if (p.rate <= DRAW_LIMIT) {
    for (let k = 0; k < n; k++) flying.push(emit())
    for (const f of flying) f.t += dt / FLIGHT
    while (flying.length && flying[0]!.t >= 1) {
      const f = flying.shift()!
      tally.add(f.i, f.j, f)
      last = f
      flash = 1
    }
  } else {
    flying = []
    for (let k = 0; k < n; k++) {
      const f = emit()
      tally.add(f.i, f.j, f)
      last = f
    }
    flash = 1
  }
  flash = Math.max(0, flash - dt * 3)
  if (n || p.rate <= DRAW_LIMIT) version.value++
}

function drawDetector(c: CanvasRenderingContext2D, x: number, y: number, R: number, angles: [number, number], active: 0 | 1 | -1, result: number, name: string) {
  const col = colors.value
  c.strokeStyle = col.grid
  c.lineWidth = 2
  c.beginPath()
  c.arc(x, y, R, 0, 2 * Math.PI)
  c.stroke()
  // Result lamp.
  if (result !== 0) {
    c.fillStyle = result > 0 ? col.series[0] : col.series[1]
    c.globalAlpha = 0.12 + 0.3 * flash
    c.beginPath()
    c.arc(x, y, R * 0.92, 0, 2 * Math.PI)
    c.fill()
    c.globalAlpha = 1
    c.strokeStyle = result > 0 ? col.series[0] : col.series[1]
    c.lineWidth = 4
    c.beginPath()
    c.arc(x, y, R * 0.92, 0, 2 * Math.PI)
    c.stroke()
    c.fillStyle = col.fg
    c.font = `bold ${Math.round(R * 0.45)}px system-ui, sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(result > 0 ? '+1' : '−1', x, y + R * 0.42)
  }
  // The two setting arrows; the one used for the last pair is solid.
  angles.forEach((ang, k) => {
    c.strokeStyle = k === 0 ? col.accent : col.series[2]
    c.lineWidth = active === k ? 3.5 : 1.5
    c.setLineDash(active === k ? [] : [4, 3])
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + R * 0.85 * Math.cos(ang), y - R * 0.85 * Math.sin(ang))
    c.stroke()
  })
  c.setLineDash([])
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'top'
  c.fillText(name, x, y + R + 6)
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  // --- Top: the experiment.
  const topH = h * 0.42
  const cy = topH / 2 + 4
  const R = Math.min(topH * 0.36, w * 0.11)
  const xl = R + 16
  const xr = w - R - 16
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(xl + R, cy)
  c.lineTo(xr - R, cy)
  c.stroke()
  c.fillStyle = col.accent
  for (const f of flying) {
    const d = f.t * (w / 2 - xl - R)
    for (const s of [-1, 1]) {
      c.beginPath()
      c.arc(w / 2 + s * d, cy, 4, 0, 2 * Math.PI)
      c.fill()
    }
  }
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(w / 2, cy, 8, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'top'
  c.fillText(p.source === 'quantum' ? 'entangled pairs (singlet)' : 'pairs with hidden instructions', w / 2, cy + 14)
  drawDetector(c, xl, cy, R, [p.a * DEG, p.a2 * DEG], last ? last.i : -1, last ? last.A : 0, 'Alice: a (teal), a′')
  drawDetector(c, xr, cy, R, [p.b * DEG, p.b2 * DEG], last ? last.j : -1, last ? last.B : 0, 'Bob: b (teal), b′')

  // --- Bottom: correlation against the angle between the settings.
  const px = 44
  const py = topH + 26
  const pw = w - px - 14
  const ph = h - py - 30
  if (ph < 40) return
  const X = (d: number) => px + (d / 360) * pw
  const Y = (e: number) => py + ((1 - e) / 2) * ph
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1)
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'right'
  c.textBaseline = 'middle'
  for (const e of [-1, 0, 1]) {
    c.fillText(String(e), px - 6, Y(e))
    c.beginPath()
    c.moveTo(px, Y(e))
    c.lineTo(px + pw, Y(e))
    c.stroke()
  }
  c.textAlign = 'center'
  c.textBaseline = 'top'
  for (const d of [0, 90, 180, 270, 360]) c.fillText(`${d}°`, X(d), py + ph + 4)
  c.textAlign = 'left'
  c.textBaseline = 'bottom'
  c.fillText(w < 600 ? 'E = ⟨AB⟩ vs angle between settings' : 'correlation E = ⟨AB⟩ against the angle between Alice’s and Bob’s settings', px, py - 4)
  for (const [src, colr, dash] of [
    ['quantum', col.series[0], []],
    ['hidden', col.series[1], [5, 4]],
  ] as const) {
    c.strokeStyle = colr
    c.lineWidth = 2
    c.setLineDash([...dash])
    c.beginPath()
    for (let d = 0; d <= 360; d += 2) {
      const e = correlation(src, 0, d * DEG)
      if (d === 0) c.moveTo(X(d), Y(e))
      else c.lineTo(X(d), Y(e))
    }
    c.stroke()
  }
  c.setLineDash([])
  // Measured points with ±1σ bars.
  const ang = [
    [p.a, p.a2],
    [p.b, p.b2],
  ]
  c.fillStyle = col.fg
  c.strokeStyle = col.fg
  for (const i of [0, 1] as const)
    for (const j of [0, 1] as const) {
      const n = tally.n[i]![j]!
      if (!n) continue
      const e = tally.E(i, j)
      const d = (((ang[1]![j]! - ang[0]![i]!) % 360) + 360) % 360
      const err = Math.sqrt(Math.max(0, 1 - e * e) / n)
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(X(d), Y(e - err))
      c.lineTo(X(d), Y(e + err))
      c.stroke()
      c.beginPath()
      c.arc(X(d), Y(e), 4.5, 0, 2 * Math.PI)
      c.fill()
    }
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'right'
  c.textBaseline = 'top'
  c.fillStyle = col.series[0]
  c.fillText(w < 600 ? 'quantum' : 'quantum: −cos Δ', px + pw - 8, py + 6)
  c.fillStyle = col.series[1]
  c.fillText(w < 600 ? 'hidden' : 'hidden variables: straight lines', px + pw - 8, py + 22)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.source, p.a, p.a2, p.b, p.b2], restart)

function reset() {
  resetParams()
  restart()
}

const stats = computed(() => {
  void version.value
  const S = tally.S()
  const err = tally.SError()
  const sigma = Number.isFinite(S) && err > 0 ? (Math.abs(S) - 2) / err : NaN
  return { N: tally.total, S, err, sigma, E: [tally.E(0, 0), tally.E(0, 1), tally.E(1, 0), tally.E(1, 1)] }
})
const predicted = computed(() => exactS(p.source as Source, p.a * DEG, p.a2 * DEG, p.b * DEG, p.b2 * DEG))
const sourceLabels = { quantum: 'Quantum (entangled)', hidden: 'Local hidden variables' }
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '…')
const f3 = (x: number) => (Number.isFinite(x) ? x.toFixed(3) : '…')
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Bell's theorem: entangled spins"
    lede="Two particles fly apart and each is measured along an angle chosen at the last moment. Their results agree more often than any story about instructions carried by each particle allows. This page runs that test."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main bell"
      role="img"
      :aria-label="`Bell test with ${sourceLabels[p.source]}: ${stats.N} pairs, S = ${f2(stats.S)}.`"
    />

    <template #readouts>
      <span>pairs <b>{{ stats.N }}</b></span>
      <span>S = <b>{{ f3(stats.S) }}</b> ± {{ f3(stats.err) }} (exact {{ f3(predicted) }})</span>
      <span v-if="Number.isFinite(stats.sigma) && stats.sigma > 3"><b>|S| > 2 by {{ stats.sigma.toFixed(1) }} σ</b>: no local hidden-variable theory can do this</span>
      <span v-else>classical limit |S| ≤ 2; quantum limit 2√2 ≈ 2.83</span>
      <span>E(a,b) {{ f2(stats.E[0]!) }} · E(a,b′) {{ f2(stats.E[1]!) }} · E(a′,b) {{ f2(stats.E[2]!) }} · E(a′,b′)
        {{ f2(stats.E[3]!) }}</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.source" label="Source" :options="bellSpecs.source.options" :labels="sourceLabels" />
      <RangeControl v-model="p.a" label="Alice's setting a" unit="°" :spec="bellSpecs.a" />
      <RangeControl v-model="p.a2" label="Alice's setting a′" unit="°" :spec="bellSpecs.a2" />
      <RangeControl v-model="p.b" label="Bob's setting b" unit="°" :spec="bellSpecs.b" />
      <RangeControl v-model="p.b2" label="Bob's setting b′" unit="°" :spec="bellSpecs.b2" />
      <RangeControl v-model="p.rate" label="Pairs per second" :spec="bellSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        A source sends out pairs of spin-½ particles in the singlet state. Alice measures her particle's spin along one of
        two directions, <TexMath expr="a" /> or <TexMath expr="a'" />, chosen at random for each pair; Bob does the same with
        <TexMath expr="b" /> or <TexMath expr="b'" />. Each result is <TexMath expr="+1" /> or <TexMath expr="-1" />, half and
        half, whatever the settings. The interesting part is the correlation <TexMath expr="E = \langle AB \rangle" />, which
        quantum mechanics predicts to be
      </p>
      <TexMath display expr="E(a, b) = -\cos(a - b)." />
      <p>
        Suppose instead each pair leaves the source carrying instructions (a hidden variable
        <TexMath expr="\lambda" />) that fix both answers for every possible setting, and neither side's result depends on
        the other side's choice. Bell (1964), and Clauser, Horne, Shimony and Holt (1969), showed that then the combination
      </p>
      <TexMath display expr="S = E(a,b) - E(a,b') + E(a',b) + E(a',b')" />
      <p>
        always obeys <TexMath expr="|S| \le 2" />, however the instructions are made. Quantum mechanics reaches <TexMath expr="|S| = 2\sqrt2 \approx 2.83" /> at the
        angles 0°, 90°, 45° and 135°. The hidden-variable source here is the best-known simple model,
        <TexMath expr="A = \operatorname{sign}\cos(a - \lambda)" />, <TexMath expr="B = -\operatorname{sign}\cos(b - \lambda)" />;
        it matches quantum mechanics at 0°, 90° and 180° but gives straight lines in between, and never beats 2.
      </p>
      <p>
        Real experiments (Aspect 1982, and the loophole-free tests of 2015) found <TexMath expr="|S| > 2" />, and the 2022 Nobel
        Prize went to Aspect, Clauser and Zeilinger for them. The correlations cannot be used to send a message: Alice's own
        results are 50/50 whatever Bob does. The tests check both correlations by sampling, <TexMath expr="2\sqrt2" /> against
        2 at the CHSH angles, that 20 000 random settings never let hidden variables pass 2, and that Alice's statistics do
        not depend on Bob's choice.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.bell {
  aspect-ratio: 16 / 10;
  max-height: 600px;
}
@media (max-width: 600px) {
  .bell {
    aspect-ratio: 3 / 4;
  }
}
</style>
