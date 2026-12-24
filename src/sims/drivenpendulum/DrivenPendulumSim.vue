<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { detectPeriod, rk4, strobe, wrap } from '@/physics/drivenpendulum'
import { drivenPendulumSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(drivenPendulumSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const maps = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => {
  bifCols = 0
  invalidate()
})
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: mctx, size: msize } = useCanvas2D(maps, () => {
  bifCols = 0
  invalidate()
})

const STEPS = 200
let phi = -Math.PI / 2
let w = 0
let t = 0
/** Recent angles, one per step, for the trace. */
const TRACE = 20 * STEPS
const trace = new Float32Array(TRACE)
let traceN = 0
let traceHead = 0
const period = ref(1)
const cycles = ref(0)

// The Poincaré section for the current drive, built a few hundred cycles per frame.
const POINC = 2500
const section = new Float32Array(2 * POINC)
let sectionN = 0
let sState = { phi: -Math.PI / 2, w: 0, t: 0 }

function restart() {
  phi = -Math.PI / 2
  w = 0
  t = 0
  traceN = 0
  traceHead = 0
  sectionN = 0
  sState = { phi: -Math.PI / 2, w: 0, t: 0 }
  cycles.value = 0
  period.value = detectPeriod(strobe(p.gamma, 300))
  invalidate()
}

function step(dt: number) {
  const n = Math.round(dt * p.speed * STEPS)
  for (let i = 0; i < n; i++) {
    ;[phi, w] = rk4(phi, w, t, 1 / STEPS, { gamma: p.gamma })
    t += 1 / STEPS
    trace[traceHead] = phi
    traceHead = (traceHead + 1) % TRACE
    traceN = Math.min(TRACE, traceN + 1)
  }
  cycles.value = Math.floor(t)
}

function buildSection() {
  if (sectionN >= POINC) return
  const t0 = performance.now()
  const q = { gamma: p.gamma }
  while (sectionN < POINC && performance.now() - t0 < 5) {
    for (let k = 0; k < 10; k++) {
      for (let i = 0; i < 100; i++) {
        ;[sState.phi, sState.w] = rk4(sState.phi, sState.w, sState.t, 1 / 100, q)
        sState.t += 1 / 100
      }
      if (sState.t > 100 && sectionN < POINC) {
        section[2 * sectionN] = wrap(sState.phi)
        section[2 * sectionN + 1] = sState.w
        sectionN++
      }
    }
  }
  invalidate()
}

// Bifurcation diagram: one column of strobed angles per drive strength, filled progressively.
const G0 = 1.03
const G1 = 1.1
/** Angle window of the diagram, in radians. */
const A_TOP = 0.2
const A_BOT = -0.7
const bif = document.createElement('canvas')
let bifCols = 0
let bifW = 0
let bifH = 0

function buildBif() {
  const col = colors.value
  if (bifCols === 0) {
    const box = mapBoxes()[0]!
    bifW = Math.max(10, Math.round(box[2] - 50))
    bifH = Math.max(10, Math.round(box[3] - 50))
    bif.width = bifW
    bif.height = bifH
    const g = bif.getContext('2d')!
    g.fillStyle = col.bg
    g.fillRect(0, 0, bifW, bifH)
  }
  if (bifCols >= bifW) return
  const g = bif.getContext('2d')!
  g.fillStyle = col.accent
  const t0 = performance.now()
  while (bifCols < bifW && performance.now() - t0 < 6) {
    const gamma = G0 + ((bifCols + 0.5) / bifW) * (G1 - G0)
    for (const a of strobe(gamma, 150, 48, 100)) {
      const y = ((A_TOP - a) / (A_TOP - A_BOT)) * bifH
      if (y >= 0 && y < bifH) g.fillRect(bifCols, y, 1, 1)
    }
    bifCols++
  }
  invalidate()
}

function mapBoxes(): [number, number, number, number][] {
  const w = msize.width
  const h = msize.height
  return w > 620
    ? [
        [0, 0, w * 0.6, h],
        [w * 0.6, 0, w * 0.4, h],
      ]
    : [
        [0, 0, w, h / 2],
        [0, h / 2, w, h / 2],
      ]
}

function drawMain() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const W = size.width
  const H = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, W, H)
  // The pendulum.
  const pw = Math.min(W * 0.38, H)
  const cx = pw / 2 + 10
  const cy = H / 2
  const L = pw * 0.38
  c.strokeStyle = col.grid
  c.beginPath()
  c.arc(cx, cy, L, 0, 2 * Math.PI)
  c.stroke()
  const bx = cx + L * Math.sin(phi)
  const by = cy + L * Math.cos(phi)
  c.strokeStyle = col.fg
  c.lineWidth = 2.5
  c.beginPath()
  c.moveTo(cx, cy)
  c.lineTo(bx, by)
  c.stroke()
  c.fillStyle = col.accent
  c.beginPath()
  c.arc(bx, by, 9, 0, 2 * Math.PI)
  c.fill()
  // The drive torque, as a curved arrow at the pivot whose size follows cos ωt.
  const drive = Math.cos(2 * Math.PI * t)
  c.strokeStyle = col.series[1]!
  c.lineWidth = 2
  const r = 18
  const a0 = -Math.PI / 2
  const a1 = a0 + drive * 1.6
  c.beginPath()
  c.arc(cx, cy, r, Math.min(a0, a1), Math.max(a0, a1))
  c.stroke()
  const tx = cx + r * Math.cos(a1)
  const ty = cy + r * Math.sin(a1)
  c.fillStyle = col.series[1]!
  c.beginPath()
  c.arc(tx, ty, 3, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(cx, cy, 3, 0, 2 * Math.PI)
  c.fill()
  // The angle over the last 20 drive cycles, with a dot at each strobe time.
  const x0 = pw + 30
  const x1 = W - 12
  const y0 = 20
  const y1 = H - 26
  const Y = (a: number) => (y0 + y1) / 2 - (a / Math.PI) * ((y1 - y0) / 2)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  for (const a of [-Math.PI, 0, Math.PI]) {
    c.moveTo(x0, Y(a))
    c.lineTo(x1, Y(a))
  }
  c.stroke()
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'right'
  c.fillText('π', x0 - 4, Y(Math.PI) + 4)
  c.fillText('0', x0 - 4, Y(0) + 4)
  c.fillText('−π', x0 - 4, Y(-Math.PI) + 4)
  c.textAlign = 'left'
  c.fillText(W > 600 ? 'angle over the last 20 drive cycles; dots once a cycle' : 'angle; dots once a cycle', x0, H - 8)
  c.strokeStyle = col.accent
  c.lineWidth = 1.4
  c.beginPath()
  let prev = NaN
  for (let i = 0; i < traceN; i++) {
    const a = wrap(trace[(traceHead - traceN + i + TRACE) % TRACE]!)
    const X = x0 + ((i + TRACE - traceN) / TRACE) * (x1 - x0)
    if (i === 0 || Math.abs(a - prev) > Math.PI) c.moveTo(X, Y(a))
    else c.lineTo(X, Y(a))
    prev = a
  }
  c.stroke()
  c.fillStyle = col.fg
  const s0 = Math.ceil(t - traceN / STEPS)
  for (let k = s0; k <= t; k++) {
    const i = Math.round((k - (t - traceN / STEPS)) * STEPS) - 1
    if (i < 0 || i >= traceN) continue
    const a = wrap(trace[(traceHead - traceN + i + TRACE) % TRACE]!)
    const X = x0 + ((i + TRACE - traceN) / TRACE) * (x1 - x0)
    c.beginPath()
    c.arc(X, Y(a), 2.5, 0, 2 * Math.PI)
    c.fill()
  }
}

function drawMaps() {
  const c = mctx.value
  if (!c || msize.width < 10) return
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, msize.width, msize.height)
  const [b0, b1] = mapBoxes()
  c.font = '11px system-ui, sans-serif'
  // Bifurcation diagram.
  {
    const [bx, by] = b0!
    const ox = bx + 40
    const oy = by + 22
    c.drawImage(bif, ox, oy)
    c.fillStyle = col.fg
    c.textAlign = 'left'
    c.fillText('angle once a cycle, for each drive strength γ', ox, by + 14)
    c.fillStyle = col.muted
    c.textAlign = 'center'
    for (const g of [1.03, 1.05, 1.07, 1.09]) c.fillText(g.toFixed(2), ox + ((g - G0) / (G1 - G0)) * bifW, oy + bifH + 14)
    c.textAlign = 'right'
    for (const a of [0.2, 0, -0.35, -0.7]) c.fillText(a.toFixed(2), ox - 4, oy + ((A_TOP - a) / (A_TOP - A_BOT)) * bifH + 4)
    if (p.gamma >= G0 && p.gamma <= G1) {
      const X = ox + ((p.gamma - G0) / (G1 - G0)) * bifW
      c.strokeStyle = col.series[1]!
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(X, oy)
      c.lineTo(X, oy + bifH)
      c.stroke()
    } else {
      c.fillStyle = col.series[1]!
      c.textAlign = 'left'
      c.fillText(`γ = ${p.gamma.toFixed(3)} is off this chart`, ox + 4, oy + 14)
    }
  }
  // Poincaré section.
  {
    const [bx, by, bw, bh] = b1!
    const ox = bx + 36
    const oy = by + 22
    const pw = bw - 48
    const ph = bh - 46
    let wMax = 18
    for (let i = 0; i < sectionN; i++) wMax = Math.max(wMax, Math.abs(section[2 * i + 1]!))
    wMax *= 1.1
    c.strokeStyle = col.grid
    c.strokeRect(ox, oy, pw, ph)
    c.fillStyle = col.fg
    c.textAlign = 'left'
    c.fillText('strobe: angle and speed once a cycle', ox, by + 14)
    c.fillStyle = col.muted
    c.textAlign = 'center'
    c.fillText('angle (−π to π)', ox + pw / 2, oy + ph + 14)
    c.fillStyle = col.accent
    const sz = period.value > 0 ? 6 : 1.4
    for (let i = 0; i < sectionN; i++) {
      const X = ox + ((section[2 * i]! + Math.PI) / (2 * Math.PI)) * pw
      const Yv = oy + ph / 2 - (section[2 * i + 1]! / wMax) * (ph / 2)
      c.fillRect(X - sz / 2, Yv - sz / 2, sz, sz)
    }
  }
}

function draw() {
  buildBif()
  buildSection()
  drawMain()
  drawMaps()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => p.gamma, restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const label = computed(() => {
  const n = period.value
  if (n === 0) return 'chaotic: never repeats'
  return n === 1 ? 'repeats every drive cycle' : `repeats every ${n} drive cycles`
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="The driven pendulum: road to chaos"
    lede="Push a damped pendulum back and forth, a little harder each time. Its swing doubles its period, again and again, and then turns chaotic."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A pendulum driven at strength ${p.gamma.toFixed(4)}: it ${label}.`"
    />
    <canvas
      ref="maps"
      class="maps"
      role="img"
      :aria-label="`The bifurcation diagram from drive strength 1.03 to 1.10, and the strobe section for the current drive.`"
    />

    <template #readouts>
      <span>drive γ <b>{{ p.gamma.toFixed(4) }}</b></span>
      <span>motion <b>{{ label }}</b></span>
      <span>drive cycles so far <b>{{ cycles }}</b></span>
    </template>

    <template #controls>
      <RangeControl v-model="p.gamma" label="Drive strength, γ" :spec="drivenPendulumSpecs.gamma" />
      <RangeControl v-model="p.speed" label="Speed" unit="×" :spec="drivenPendulumSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        A pendulum with friction, pushed by a torque that swings back and forth once a second:
      </p>
      <TexMath display expr="\ddot\phi + 2\beta\dot\phi + \omega_0^2 \sin\phi = \gamma\,\omega_0^2 \cos\omega t ." />
      <p>
        With the natural frequency ω₀ = 1.5ω and damping β = ω₀/4, as in John Taylor's <em>Classical Mechanics</em>, the
        only knob left is γ, the drive's strength compared with the largest torque gravity can give. For small γ the
        pendulum settles into a swing at the drive frequency, as a linear oscillator would. Near γ = 1.066 the swing
        starts to alternate, big then small: its period doubles. At 1.079 it doubles again, at 1.082 again, each step
        shorter than the last by about the Feigenbaum ratio, 4.67, the same number as in the logistic map. Beyond about
        1.083 it never repeats: chaos.
      </p>
      <p>
        The trace in the upper panel marks the angle once per drive cycle, a strobe. The lower left gathers those strobed
        angles for a few hundred drive strengths after the pendulum has settled: one line where the period is 1, two after the first
        doubling, then a cascade and a smear. The lower right plots strobed angle against speed for the current drive.
        For a periodic swing that is a few points; for chaos it is a strange attractor, a fractal folded in on itself.
      </p>
      <p>
        Everything is integrated with fourth-order Runge–Kutta, 200 steps per drive cycle (100 for the diagrams). The
        tests check the linear response for a small drive, the periods 1, 2, 4 and 8 at Taylor's values, chaos at
        γ = 1.105, and that nearby starts separate only when chaotic.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(260px, 26vw, 340px);
  display: block;
  border-radius: 8px;
}
.maps {
  width: 100%;
  height: 300px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
@media (max-width: 640px) {
  .maps {
    height: 520px;
  }
}
</style>
