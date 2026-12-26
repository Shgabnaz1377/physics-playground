<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { INFERNO, buildLut, lutIndex, unpackRgba } from '@/lib/colormap'
import { mulberry32 } from '@/lib/random'
import { STAGE_NAMES, area, carnotIdeal, createEngine, runEngine, temperature, type Engine } from '@/physics/engine'
import { engineSpecs } from './params'
import { experiments } from './experiments'

const DT = 0.004
const HOT = '#e0533b'
const COLD = '#3b82e0'

const { values: p, resetParams } = useUrlParams(engineSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const lut = buildLut(INFERNO)
const lutCss = Array.from(lut, (w) => {
  const [r, g, b] = unpackRgba(w)
  return `rgb(${r},${g},${b})`
})

// Keep the cold bath below the hot one.
watch(
  () => [p.Th, p.Tc],
  () => {
    if (p.Tc > p.Th - 0.2) p.Tc = Math.max(0.5, Math.round((p.Th - 0.2) * 10) / 10)
  },
  { immediate: true },
)

/** Smallest piston height, chosen so the largest volume fits a sensible cylinder. */
const h1 = computed(() => Math.min(0.3, 2.4 / ((p.ratio * p.Th) / p.Tc)))

let engine: Engine = makeEngine()
function makeEngine(): Engine {
  return createEngine(p.n, h1.value, p.ratio, p.Th, Math.min(p.Tc, p.Th - 0.1), p.speed, mulberry32(7))
}

// Pressure samples on the P–A diagram: area, pressure and stage.
const PV_MAX = 900
const pv: [number, number, number][] = []
let window0 = { t: 0, impulse: 0, area: 0, steps: 0 }
const clock = ref(0)
const tick = ref(0)

function restart() {
  engine = makeEngine()
  pv.length = 0
  window0 = { t: 0, impulse: 0, area: 0, steps: 0 }
  clock.value = 0
  tick.value++
  invalidate()
}
watch(() => [p.Th, p.Tc, p.ratio, p.n], restart)
watch(
  () => p.speed,
  (v) => {
    engine.speed = v
    engine.gas.u = Math.sign(engine.gas.u || 1) * v
  },
)

function step(dt: number) {
  const target = dt * p.rate
  const n = Math.max(1, Math.ceil(target / DT))
  const g = engine.gas
  for (let i = 0; i < n; i++) {
    const before = g.impulse
    runEngine(engine, target / n)
    window0.impulse += g.impulse - before
    window0.area += area(g)
    window0.steps++
    window0.t += target / n
    if (window0.t >= 0.4) {
      const P = window0.impulse / (window0.t * g.width)
      pv.push([window0.area / window0.steps, P, engine.stage])
      if (pv.length > PV_MAX) pv.shift()
      window0 = { t: 0, impulse: 0, area: 0, steps: 0 }
    }
  }
  clock.value += target
  tick.value++
}

function layout() {
  const { width: w, height: h } = size
  if (w < 560) return { cyl: { x: 0, y: 0, w: w * 0.42, h }, pv: { x: w * 0.42 + 34, y: 18, w: w * 0.58 - 46, h: h - 54 } }
  return { cyl: { x: 0, y: 0, w: w * 0.36, h }, pv: { x: w * 0.36 + 56, y: 24, w: w * 0.64 - 76, h: h - 66 } }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  const L = layout()
  const e = engine
  const g = e.gas
  const hMax = e.corners[2]

  // ---- Cylinder, gas and piston.
  const C = L.cyl
  const s = Math.min((C.h - 60) / hMax, C.w * 0.7)
  const W = s * g.width
  const x0 = C.x + (C.w - W) / 2
  const y0 = C.y + C.h - 30
  const bathColour = e.stage === 0 ? HOT : e.stage === 2 ? COLD : col.muted
  c.fillStyle = bathColour
  c.fillRect(x0 - 10, y0, W + 20, 12)
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'top'
  c.fillText(e.stage === 0 ? `hot bath ${e.Th.toFixed(1)}` : e.stage === 2 ? `cold bath ${e.Tc.toFixed(1)}` : 'insulated', x0 + W / 2, y0 + 14)
  c.strokeStyle = col.muted
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(x0 - 1.5, y0)
  c.lineTo(x0 - 1.5, y0 - hMax * s - 14)
  c.moveTo(x0 + W + 1.5, y0)
  c.lineTo(x0 + W + 1.5, y0 - hMax * s - 14)
  c.stroke()
  const r = Math.max(1.2, Math.min(2.6, 60 / Math.sqrt(g.n)))
  for (let i = 0; i < g.n; i++) {
    const ek = 0.5 * (g.vx[i]! ** 2 + g.vy[i]! ** 2)
    c.fillStyle = lutCss[lutIndex(ek, 0, 2.5 * e.Th)]!
    c.fillRect(x0 + g.x[i]! * s - r / 2, y0 - g.y[i]! * s - r / 2, r, r)
  }
  const py = y0 - g.h * s
  c.fillStyle = col.fg
  c.fillRect(x0, py - 8, W, 8)
  c.fillRect(x0 + W / 2 - 3, C.y + 6, 6, py - 8 - C.y - 6)

  // ---- P–A diagram with the ideal cycle.
  const P = L.pv
  const N = g.n
  const [a1, a2, a3, a4] = e.corners.map((x) => x * g.width) as [number, number, number, number]
  // Log–log axes: isotherms become lines of slope −1, adiabats of slope −2, and the cycle a
  // parallelogram.
  const aLo = Math.log(a1 / 1.2)
  const aHi = Math.log(a3 * 1.2)
  const pLo = Math.log(((N * e.Tc) / a3) / 1.3)
  const pHi = Math.log(((N * e.Th) / a1) * 1.3)
  const X = (a: number) => P.x + ((Math.log(a) - aLo) / (aHi - aLo)) * P.w
  const Y = (pp: number) => P.y + P.h - ((Math.log(Math.max(pp, 1e-9)) - pLo) / (pHi - pLo)) * P.h
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(P.x, P.y)
  c.lineTo(P.x, P.y + P.h)
  c.lineTo(P.x + P.w, P.y + P.h)
  c.stroke()
  c.fillStyle = col.muted
  c.textAlign = 'right'
  c.textBaseline = 'top'
  c.fillText('area A (volume), log scale →', P.x + P.w, P.y + P.h + 6)
  c.save()
  c.translate(P.x - 12, P.y + P.h / 2)
  c.rotate(-Math.PI / 2)
  c.textAlign = 'center'
  c.textBaseline = 'bottom'
  c.fillText('pressure P, log scale →', 0, 0)
  c.restore()

  const curve = (from: number, to: number, f: (a: number) => number, color: string) => {
    c.strokeStyle = color
    c.beginPath()
    for (let i = 0; i <= 60; i++) {
      const a = from + ((to - from) * i) / 60
      if (i) c.lineTo(X(a), Y(f(a)))
      else c.moveTo(X(a), Y(f(a)))
    }
    c.stroke()
  }
  c.lineWidth = 1.5
  c.setLineDash([5, 4])
  curve(a1, a2, (a) => (N * e.Th) / a, HOT)
  curve(a2, a3, (a) => (N * e.Th * a2) / (a * a), col.muted)
  curve(a4, a3, (a) => (N * e.Tc) / a, COLD)
  curve(a1, a4, (a) => (N * e.Th * a1) / (a * a), col.muted)
  c.setLineDash([])
  // Shade the ideal cycle's area: the work per cycle.
  c.fillStyle = col.accent
  c.globalAlpha = 0.08
  c.beginPath()
  for (let i = 0; i <= 40; i++) {
    const a = a1 + ((a2 - a1) * i) / 40
    c.lineTo(X(a), Y((N * e.Th) / a))
  }
  for (let i = 0; i <= 40; i++) {
    const a = a2 + ((a3 - a2) * i) / 40
    c.lineTo(X(a), Y((N * e.Th * a2) / (a * a)))
  }
  for (let i = 40; i >= 0; i--) {
    const a = a4 + ((a3 - a4) * i) / 40
    c.lineTo(X(a), Y((N * e.Tc) / a))
  }
  for (let i = 40; i >= 0; i--) {
    const a = a1 + ((a4 - a1) * i) / 40
    c.lineTo(X(a), Y((N * e.Th * a1) / (a * a)))
  }
  c.closePath()
  c.fill()
  c.globalAlpha = 1

  // Measured pressure, newest brightest.
  for (let i = 0; i < pv.length; i++) {
    const [a, pp, st] = pv[i]!
    c.fillStyle = st === 0 ? HOT : st === 2 ? COLD : col.fg
    c.globalAlpha = 0.2 + (0.8 * i) / pv.length
    c.beginPath()
    c.arc(X(a), Y(pp), 2.2, 0, 2 * Math.PI)
    c.fill()
  }
  c.globalAlpha = 1
  const labels: [number, number, string][] = [
    [a1, (N * e.Th) / a1, '1'],
    [a2, (N * e.Th) / a2, '2'],
    [a3, (N * e.Tc) / a3, '3'],
    [a4, (N * e.Tc) / a4, '4'],
  ]
  c.fillStyle = col.fg
  c.textAlign = 'left'
  c.textBaseline = 'bottom'
  for (const [a, pp, l] of labels) c.fillText(l, X(a) + 5, Y(pp) - 3)
  c.textAlign = 'right'
  c.textBaseline = 'top'
  c.fillStyle = HOT
  c.fillText(`isotherm T = ${e.Th.toFixed(1)}`, P.x + P.w, P.y)
  c.fillStyle = COLD
  c.fillText(`isotherm T = ${e.Tc.toFixed(1)}`, P.x + P.w, P.y + 16)
  c.fillStyle = col.muted
  if (P.w > 320) c.fillText('adiabats P A² = const (grey); dots: measured', P.x + P.w, P.y + 32)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function reset() {
  resetParams()
  restart()
}

const ideal = computed(() => carnotIdeal(p.n, p.ratio, p.Th, Math.min(p.Tc, p.Th - 0.1)))
const live = computed(() => {
  void tick.value
  const e = engine
  return {
    stage: STAGE_NAMES[e.stage]!,
    T: temperature(e.gas),
    cycles: e.cycles,
    last: e.last,
  }
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Heat engine: the Carnot cycle"
    lede="A gas of particles in a cylinder, a piston, and two heat baths. Run it through Carnot's cycle and measure the work it does and the heat it takes: no engine between the same two temperatures can do better than 1 − Tc/Th."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main engine"
      role="img"
      :aria-label="`A gas of ${p.n} particles in a cylinder running a Carnot cycle between temperatures ${p.Th} and ${p.Tc}, with its pressure–area diagram. Now: ${live.stage}.`"
    />

    <template #readouts>
      <span>stage: <b>{{ live.stage }}</b></span>
      <span>gas temperature <b>{{ live.T.toFixed(2) }}</b></span>
      <span v-if="live.last">last cycle: work <b>{{ live.last.work.toFixed(0) }}</b>, heat in <b>{{ live.last.heatIn.toFixed(0) }}</b>, efficiency <b>{{ (100 * live.last.work / live.last.heatIn).toFixed(1) }} %</b></span>
      <span v-else>first cycle running…</span>
      <span>Carnot limit 1 − Tc/Th = <b>{{ (100 * ideal.efficiency).toFixed(1) }} %</b>; ideal work N(Th − Tc) ln r = {{ ideal.work.toFixed(0) }}</span>
      <span>cycles: {{ live.cycles }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.Th" label="Hot bath Th" :spec="engineSpecs.Th" />
      <RangeControl v-model="p.Tc" label="Cold bath Tc" :spec="engineSpecs.Tc" />
      <RangeControl v-model="p.ratio" label="Expansion ratio on the hot isotherm" :spec="engineSpecs.ratio" />
      <RangeControl v-model="p.speed" label="Piston speed" :spec="engineSpecs.speed" />
      <RangeControl v-model="p.n" label="Particles N" :spec="engineSpecs.n" />
      <RangeControl v-model="p.rate" label="Simulated time per second" :spec="engineSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        The gas is a few hundred particles bouncing in a cylinder. They also collide with each other at
        random (energy and momentum conserved), which keeps their velocities spread evenly in all
        directions. The floor can touch a hot or a cold bath: a particle that hits it comes back with a speed
        drawn for that bath's temperature, so heat flows. A particle that hits the moving piston bounces
        off it elastically in the piston's frame; the energy it loses is work done on the piston.
      </p>
      <p>
        In two dimensions an ideal gas has <TexMath expr="PA = NkT" /> and energy
        <TexMath expr="E = NkT" />, so without heat flow <TexMath expr="TA" /> stays constant
        (<TexMath expr="PA^2" /> is constant; on the log–log diagram isotherms have slope −1 and adiabats slope −2). Carnot's cycle runs:
      </p>
      <ol>
        <li>expand on the hot bath at <TexMath expr="T_h" />, taking in <TexMath expr="Q_h = NkT_h \ln r" />;</li>
        <li>expand with no bath until the gas cools to <TexMath expr="T_c" />;</li>
        <li>compress on the cold bath, giving out <TexMath expr="Q_c = NkT_c \ln r" />;</li>
        <li>compress with no bath back to the start.</li>
      </ol>
      <p>
        The work is the enclosed area, <TexMath expr="W = Q_h - Q_c" />, so the efficiency is
      </p>
      <TexMath display expr="\eta = \frac{W}{Q_h} = 1 - \frac{T_c}{T_h}." />
      <p>
        That is the most any engine working between these temperatures can reach (the second law). A real
        cycle at finite speed falls short: the gas lags behind the bath's temperature on the isotherms and is
        not quite in equilibrium on the adiabats. Slow the piston and the measured efficiency climbs towards
        the limit; speed it up and it drops. With a few hundred particles one cycle can land slightly above
        the limit by chance; those fluctuations average out over many cycles and particles.
      </p>
      <p>
        The tests check energy conservation and isotropy in a closed box, that the bath sets the temperature
        and <TexMath expr="PA = NT" /> to 4 %, that slow adiabatic compression keeps <TexMath expr="TA" /> to
        3 % with the work exactly equal to the energy gained, and that a slow cycle reaches within 6 points of
        Carnot's efficiency without exceeding it.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.engine {
  aspect-ratio: 16 / 9;
  max-height: 580px;
}
@media (max-width: 600px) {
  .engine {
    aspect-ratio: 4 / 5;
  }
}
</style>
