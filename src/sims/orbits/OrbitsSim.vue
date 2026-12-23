<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import { experiments } from './experiments'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { RollingSeries } from '@/lib/series'
import { Trail } from '@/lib/trail'
import { NBody, ROUTH_LIMIT, keplerEllipse, toRotatingFrame, type Scenario } from '@/physics/orbits'
import { orbitSpecs } from './params'
import { buildScenario } from './scenario'

/** Upper bound on integration steps per animation frame, so tiny Δt cannot freeze the page. */
const MAX_STEPS_PER_FRAME = 4000

const { values: p, resetParams } = useUrlParams(orbitSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const mu = computed(() => 10 ** p.logMu)
const dt = computed(() => 10 ** p.logDt)

let sc: Scenario = buildScenario(p.scenario, p.ecc, mu.value)
let body = new NBody(sc.m, sc.state)
let e0 = body.energy()
let L0 = body.angularMomentum()
let Lscale = angularScale()
let trails: Trail[] = []
let ellipse: [number, number][] = []
const errSeries = new RollingSeries(800)
const plotVersion = ref(0)
const throttled = ref(false)
const period = ref(sc.period)
const stats = ref({ t: 0, dE: 0, dL: 0, steps: 0, fromL4: 0 })
let sinceSample = 0

function restart() {
  sc = buildScenario(p.scenario, p.ecc, mu.value)
  body = new NBody(sc.m, sc.state)
  e0 = body.energy()
  L0 = body.angularMomentum()
  Lscale = angularScale()
  period.value = sc.period
  trails = Array.from({ length: body.n }, () => new Trail(p.scenario === 'trojan' ? 3600 : p.scenario === 'kepler' ? 900 : 1200))
  ellipse = p.scenario === 'kepler' ? keplerEllipse(p.ecc) : []
  errSeries.clear()
  stats.value = { t: 0, dE: 0, dL: 0, steps: 0, fromL4: 0 }
  sinceSample = 0
  pushTrails()
  plotVersion.value++
  invalidate()
}

/**
 * Scale for the angular-momentum error: Σ m|r||v| at the start. The figure-eight has total
 * L = 0, so dividing by L₀ itself would be meaningless there.
 */
function angularScale(): number {
  let s = 0
  for (let j = 0; j < body.n; j++) {
    const o = 4 * j
    s += body.m[j]! * Math.hypot(body.s[o]!, body.s[o + 1]!) * Math.hypot(body.s[o + 2]!, body.s[o + 3]!)
  }
  return Math.max(Math.abs(L0), s)
}

const useRotating = () => p.scenario === 'trojan' && p.rotating

function bodyXY(j: number): [number, number] {
  return useRotating() ? toRotatingFrame(body.s, 1, j) : [body.s[4 * j]!, body.s[4 * j + 1]!]
}

function pushTrails() {
  for (let j = 0; j < body.n; j++) {
    const [x, y] = bodyXY(j)
    trails[j]!.push(x, y)
  }
}

function step(frameDt: number) {
  // Simulated time per wall-clock second: `speed` orbits' worth of 2π, scaled by the period.
  const target = frameDt * p.speed * sc.period * 0.25
  const h = dt.value
  let n = Math.max(1, Math.round(target / h))
  throttled.value = n > MAX_STEPS_PER_FRAME
  n = Math.min(n, MAX_STEPS_PER_FRAME)
  const trailEvery = Math.max(1, Math.round(sc.period / 300 / h))
  for (let i = 0; i < n; i++) {
    body.step(h, p.integrator)
    if (++sinceSample % trailEvery === 0) pushTrails()
  }
  const dE = Math.abs(body.energy() / e0 - 1)
  const dL = Math.abs(body.angularMomentum() - L0) / Lscale
  if (!Number.isFinite(dE)) {
    // The integrator blew up (Euler with a big step, or a close encounter); start over.
    restart()
    return
  }
  errSeries.push(Math.max(dE, 1e-16))
  let fromL4 = 0
  if (p.scenario === 'trojan') {
    const [x, y] = toRotatingFrame(body.s, 1, 2)
    fromL4 = Math.hypot(x - (0.5 - mu.value), y - Math.sqrt(3) / 2)
  }
  stats.value = { t: body.time, dE, dL, steps: stats.value.steps + n, fromL4 }
  plotVersion.value++
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  const scale = Math.min(w, h) / (2 * sc.extent)
  const ox = w / 2
  const oy = h / 2
  const X = (x: number) => ox + x * scale
  const Y = (y: number) => oy - y * scale
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)

  // Axes cross through the centre of mass.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(0, Math.round(oy) + 0.5)
  c.lineTo(w, Math.round(oy) + 0.5)
  c.moveTo(Math.round(ox) + 0.5, 0)
  c.lineTo(Math.round(ox) + 0.5, h)
  c.stroke()

  if (ellipse.length) {
    // Exact Kepler ellipse for the planet relative to the star, drawn around the star.
    const sx = body.s[0]!
    const sy = body.s[1]!
    c.setLineDash([5, 5])
    c.strokeStyle = col.muted
    c.beginPath()
    ellipse.forEach(([x, y], i) => (i ? c.lineTo(X(sx + x), Y(sy + y)) : c.moveTo(X(sx + x), Y(sy + y))))
    c.stroke()
    c.setLineDash([])
  }

  if (p.scenario === 'trojan' && useRotating()) {
    // Mark L4 and L5 in the co-rotating frame.
    const lx = 0.5 - mu.value
    const ly = Math.sqrt(3) / 2
    c.fillStyle = col.muted
    c.font = '12px ui-sans-serif, system-ui, sans-serif'
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    for (const [y, name] of [
      [ly, 'L4'],
      [-ly, 'L5'],
    ] as const) {
      c.beginPath()
      c.moveTo(X(lx) - 5, Y(y))
      c.lineTo(X(lx) + 5, Y(y))
      c.moveTo(X(lx), Y(y) - 5)
      c.lineTo(X(lx), Y(y) + 5)
      c.strokeStyle = col.muted
      c.stroke()
      c.fillText(name, X(lx) + 8, Y(y))
    }
  }

  if (p.trails) {
    for (let j = 0; j < body.n; j++) trails[j]!.draw(c, col.series[j % 4]!, X, Y)
  }

  const radius = (m: number) => Math.max(3, Math.min(11, 4 + 7 * Math.cbrt(m)))
  for (let j = 0; j < body.n; j++) {
    const [x, y] = bodyXY(j)
    c.fillStyle = p.scenario === 'figure8' ? col.series[j % 4]! : j === 0 ? '#f5b301' : col.series[j % 4]!
    c.beginPath()
    c.arc(X(x), Y(y), radius(sc.m[j]!), 0, 2 * Math.PI)
    c.fill()
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(() => [p.scenario, p.ecc, p.logMu, p.integrator, p.logDt], restart)
watch(
  () => p.rotating,
  () => {
    for (const t of trails) t.clear()
    invalidate()
  },
)
watch(() => p.trails, () => invalidate())

function reset() {
  resetParams()
  restart()
}

restart()

const series: PlotSeries[] = [
  { label: '|ΔE / E₀|', color: 0, get length() { return errSeries.length }, at: (i) => errSeries.at(i) },
]

const stepsPerOrbit = computed(() => Math.round(period.value / dt.value))
const scenarioLabels = { kepler: 'Kepler orbit (star + planet)', figure8: 'Figure-eight (three bodies)', trojan: 'Trojan asteroid at L4' }
const integratorLabels = {
  verlet: 'Velocity Verlet (symplectic, 2nd order)',
  yoshida: 'Yoshida (symplectic, 4th order)',
  rk4: 'Runge–Kutta 4 (not symplectic)',
  euler: 'Explicit Euler (not symplectic)',
}
const trojanStable = computed(() => mu.value < ROUTH_LIMIT)
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Gravity and orbits"
    lede="Planets, a three-body dance and Trojan asteroids under Newtonian gravity. Swap the integrator and watch which ones keep energy in check over many orbits."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main orbits"
      role="img"
      :aria-label="`${scenarioLabels[p.scenario]} integrated with ${integratorLabels[p.integrator]}; relative energy error ${stats.dE.toExponential(1)}`"
    />
    <LinePlot :series="series" :version="plotVersion" title="Relative energy error" log-y :y-min="-16" :y-max="0" :height="130" />

    <template #readouts>
      <span>t = <b>{{ (stats.t / period).toFixed(2) }}</b> periods</span>
      <span>|ΔE/E₀| = <b>{{ stats.dE.toExponential(2) }}</b></span>
      <span>angular momentum error = <b>{{ stats.dL.toExponential(2) }}</b></span>
      <span>Δt = <b>{{ dt.toPrecision(2) }}</b> ({{ stepsPerOrbit }} steps per period)</span>
      <span v-if="p.scenario === 'trojan'">μ = <b>{{ mu.toPrecision(2) }}</b> {{ trojanStable ? '< ' : '> ' }}Routh limit 0.0385: L4 is {{ trojanStable ? 'stable' : 'unstable' }}</span>
      <span v-if="p.scenario === 'trojan'">asteroid's distance from L4 = <b>{{ stats.fromL4.toFixed(3) }}</b>{{ stats.fromL4 > 1.3 ? ' (off screen)' : '' }}</span>
      <span v-if="throttled">capped at {{ MAX_STEPS_PER_FRAME }} steps per frame (running slower than requested)</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.scenario" label="Scenario" :options="orbitSpecs.scenario.options" :labels="scenarioLabels" />
      <ChoiceControl v-model="p.integrator" label="Integrator" :options="orbitSpecs.integrator.options" :labels="integratorLabels" />
      <RangeControl
        v-model="p.logDt"
        label="Time step Δt"
        :spec="orbitSpecs.logDt"
        :format="(v: number) => (10 ** v).toPrecision(2)"
      />
      <RangeControl v-if="p.scenario === 'kepler'" v-model="p.ecc" label="Eccentricity e" :spec="orbitSpecs.ecc" />
      <RangeControl
        v-if="p.scenario === 'trojan'"
        v-model="p.logMu"
        label="Planet mass ratio μ"
        :spec="orbitSpecs.logMu"
        :format="(v: number) => (10 ** v).toPrecision(2)"
        hint="Jupiter is μ ≈ 0.001. Above μ ≈ 0.0385 the Trojan point stops being stable."
      />
      <ToggleControl v-if="p.scenario === 'trojan'" v-model="p.rotating" label="Co-rotating frame" />
      <RangeControl v-model="p.speed" label="Speed" :spec="orbitSpecs.speed" />
      <ToggleControl v-model="p.trails" label="Trails" />
    </template>

    <template #explainer>
      <p>
        Each body is pulled by every other one according to Newton's law of gravitation, here with
        <TexMath expr="G = 1" />:
      </p>
      <TexMath display expr="\ddot{\mathbf r}_i = \sum_{j\ne i} m_j\,\frac{\mathbf r_j - \mathbf r_i}{\lvert\mathbf r_j - \mathbf r_i\rvert^3} ." />
      <p>
        The total energy <TexMath expr="E = \sum_i \tfrac12 m_i v_i^2 - \sum_{i<j} m_i m_j / r_{ij}" />,
        the momentum and the angular momentum are all conserved, so how well a numerical method keeps
        them is a direct measure of its quality.
      </p>
      <h3>Why the integrator matters</h3>
      <p>
        <strong>Explicit Euler</strong> adds a little energy on every step, so planets spiral outwards.
        <strong>Runge–Kutta 4</strong> is far more accurate per step, but its small errors still
        accumulate: over hundreds of orbits the energy error grows steadily. <strong>Velocity
          Verlet</strong> (leapfrog) is only second order, yet it is <em>symplectic</em>: it exactly
        conserves a slightly perturbed "shadow" energy, so its energy error oscillates but never grows,
        and it conserves angular momentum to rounding error. That is why it is the workhorse of
        molecular dynamics and solar-system codes. <strong>Yoshida's method</strong> composes three
        leapfrog steps of lengths <TexMath expr="w_1 h,\ w_0 h,\ w_1 h" /> with
        <TexMath expr="w_1 = 1/(2-2^{1/3})" /> and <TexMath expr="w_0 = 1 - 2w_1 < 0" /> to reach
        fourth order while staying symplectic.
      </p>
      <h3>The scenarios</h3>
      <p>
        <strong>Kepler orbit.</strong> A planet of mass 0.001 around a star, starting at periapsis. The
        dashed curve is the exact ellipse <TexMath expr="r = a(1-e^2)/(1 + e\cos f)" />, and Kepler's
        third law gives the period <TexMath expr="T = 2\pi\sqrt{a^3/G(M+m)}" />. High eccentricity
        means a fast, close periapsis passage, which is where a too-large time step goes wrong first.
      </p>
      <p>
        <strong>Figure-eight.</strong> Three equal masses chase each other along a single figure-eight,
        a periodic solution found numerically by Moore (1993) and proved to exist by Chenciner and
        Montgomery (2000). It has period <TexMath expr="T \approx 6.3259" />.
      </p>
      <p>
        <strong>Trojan asteroid.</strong> A massless asteroid placed 60° ahead of a planet, at the
        Lagrange point L4. In the frame rotating with the planet it librates around L4 on a tadpole
        orbit, like Jupiter's Trojans. Routh showed that L4 is stable only for
        <TexMath expr="\mu = m_p/(M + m_p) < \tfrac12\left(1 - \sqrt{23/27}\right) \approx 0.0385" />;
        push the mass ratio past that and the asteroid wanders off.
      </p>
      <p>
        The tests check each integrator's order of convergence on a Kepler orbit (1, 2, 4 and 4), that
        the orbit closes after Kepler's period, exact momentum and angular-momentum conservation for
        leapfrog, bounded leapfrog energy error against drifting Euler and RK4 over 300 orbits, the
        figure-eight's period and three-fold symmetry, and Routh's stability limit.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.orbits {
  aspect-ratio: 16 / 10;
  max-height: 600px;
}
@media (max-width: 600px) {
  .orbits {
    aspect-ratio: 1 / 1;
  }
}
</style>
