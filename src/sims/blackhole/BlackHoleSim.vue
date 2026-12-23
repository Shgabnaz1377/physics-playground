<script setup lang="ts">
import { computed, ref, watch } from 'vue'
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
import { Trail } from '@/lib/trail'
import {
  CRITICAL_B,
  HORIZON,
  ISCO,
  PHOTON_SPHERE,
  advance,
  deflection,
  geoStep,
  launch,
  launchNewton,
  photon,
  veff,
  type Geo,
} from '@/physics/schwarzschild'
import { blackholeSpecs } from './params'
import { experiments } from './experiments'

const PLOT_N = 240

const { values: p, resetParams } = useUrlParams(blackholeSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

let gr: Geo = launch(p.r0, p.speed, (p.angle * Math.PI) / 180)
let nw: Geo = launchNewton(p.r0, p.speed, (p.angle * Math.PI) / 180)
const grTrail = new Trail(6000)
const nwTrail = new Trail(6000)
const fate = ref<'orbiting' | 'captured' | 'escaped'>('orbiting')
const nwFate = ref<'orbiting' | 'captured' | 'escaped'>('orbiting')
const now = ref({ r: p.r0, tau: 0, t: 0, phi: 0, laps: 0 })
const plotVersion = ref(0)
const plotA = new Float64Array(PLOT_N)
const plotB = new Float64Array(PLOT_N)
let plotCount = 0
const periapses: number[] = []

interface Ray {
  xs: Float64Array
  ys: Float64Array
  ls: Float64Array
  n: number
  b: number
  captured: boolean
  bend: number
}
let rays: Ray[] = []
let lambda = 0
let pause = 0

function startOrbit() {
  const a = (p.angle * Math.PI) / 180
  gr = launch(p.r0, p.speed, a)
  nw = launchNewton(p.r0, p.speed, a)
  grTrail.clear()
  nwTrail.clear()
  fate.value = 'orbiting'
  nwFate.value = 'orbiting'
  periapses.length = 0
  if (p.scene === 'infall') gr = launch(p.r0, 0, 0)
  pause = 0
  plotCount = 0
  fillPotential()
  sync()
}

function fillPotential() {
  if (p.scene !== 'orbit') return
  const rMax = rPlotMax.value
  for (let i = 0; i < PLOT_N; i++) {
    const r = HORIZON + ((i + 0.5) / PLOT_N) * (rMax - HORIZON)
    plotA[i] = veff(r, gr.L)
  }
  plotVersion.value++
}

const rPlotMax = computed(() => Math.max(3 * p.r0, 30))

function buildRays() {
  const R0 = Math.max(p.zoom * 1.6, 40)
  rays = []
  for (let k = 0; k < p.rays; k++) {
    const b = p.rays === 1 ? 0 : -p.spread + (2 * p.spread * k) / (p.rays - 1)
    let g = photon(R0, Math.abs(b) < 1e-9 ? 1e-9 : b)
    const xs: number[] = []
    const ys: number[] = []
    const ls: number[] = []
    const phi0 = g.phi
    let steps = 0
    while (g.r > HORIZON * 1.0005 && g.r <= R0 * 1.02 && steps < 6000) {
      xs.push(g.r * Math.cos(g.phi))
      ys.push(g.r * Math.sin(g.phi))
      ls.push(g.tau)
      const h = Math.min(0.5, 0.02 * g.r, Math.max(0.002, (g.r - HORIZON) * 0.2))
      g = geoStep(g, h)
      steps++
    }
    xs.push(g.r * Math.cos(g.phi))
    ys.push(g.r * Math.sin(g.phi))
    ls.push(g.tau)
    const captured = g.r <= HORIZON * 1.0005
    const ab = Math.abs(b)
    const swept = Math.sign(b || 1) * (phi0 - g.phi)
    const straight = Math.PI - Math.asin(ab / R0) - Math.asin(Math.min(1, ab / g.r))
    rays.push({ xs: Float64Array.from(xs), ys: Float64Array.from(ys), ls: Float64Array.from(ls), n: xs.length, b, captured, bend: captured ? NaN : swept - straight })
  }
  lambda = 0
  pause = 0
  // Deflection against impact parameter, for the rays with b > 0.
  const pos = rays.filter((r) => r.b > 0)
  plotCount = pos.length
  for (let i = 0; i < pos.length; i++) {
    plotA[i] = pos[i]!.bend
    plotB[i] = pos[i]!.captured ? NaN : deflection(pos[i]!.b)
  }
  plotVersion.value++
}

function restart() {
  if (p.scene === 'light') buildRays()
  else startOrbit()
  invalidate()
}

function sync() {
  now.value = { r: gr.r, tau: gr.tau, t: gr.t, phi: gr.phi, laps: Math.abs(gr.phi) / (2 * Math.PI) }
}

function step(dt: number) {
  const span = dt * p.rate
  if (p.scene === 'light') {
    if (pause > 0) {
      pause -= dt
      if (pause <= 0) lambda = 0
      return
    }
    lambda += span
    if (rays.every((r) => lambda > r.ls[r.n - 1]!)) pause = 2
    return
  }
  if (p.scene === 'infall') {
    if (gr.r <= HORIZON * 1.0002) {
      // Proper time runs on inside, but our coordinates end here.
      if (p.clock === 'falling') {
        pause += dt
        if (pause > 2) startOrbit()
      } else gr = { ...gr, t: gr.t + span }
      sync()
      return
    }
    let left = span
    while (left > 0 && gr.r > HORIZON * 1.0002) {
      if (p.clock === 'falling') {
        const h = Math.min(left, Math.max(1e-4, (gr.r - HORIZON) * 0.05), 0.2)
        gr = geoStep(gr, h)
        left -= h
      } else {
        // Step proper time so that the distant clock advances by at most `left`.
        const dtdtau = gr.E / (1 - 2 / gr.r)
        const h = Math.min(left / dtdtau, Math.max(1e-6, (gr.r - HORIZON) * 0.05), 0.2)
        const before = gr.t
        gr = geoStep(gr, h)
        left -= gr.t - before
      }
      if (plotCount < PLOT_N && gr.t > (plotCount / PLOT_N) * infallSpan.value) {
        plotA[plotCount] = gr.r
        plotCount++
      }
    }
    if (gr.r <= HORIZON * 1.0002) gr = { ...gr, r: HORIZON * 1.0001 }
    plotVersion.value++
    sync()
    return
  }
  // Orbit: advance both particles by the same amount of their own time.
  if (pause > 0) {
    pause -= dt
    if (pause <= 0) startOrbit()
    return
  }
  if (fate.value === 'orbiting') {
    const n = 8
    for (let k = 0; k < n && fate.value === 'orbiting'; k++) {
      const prev = gr
      gr = advance(gr, span / n)
      grTrail.push(gr.r * Math.cos(gr.phi), gr.r * Math.sin(gr.phi))
      if (prev.vr < 0 && gr.vr >= 0) periapses.push(prev.phi + (-prev.vr / (gr.vr - prev.vr)) * (gr.phi - prev.phi))
      if (gr.r <= HORIZON * 1.0005) fate.value = 'captured'
      else if (gr.r > 6 * Math.max(p.zoom, p.r0) && gr.vr > 0) fate.value = 'escaped'
    }
  }
  if (p.newton && nwFate.value === 'orbiting') {
    const n = 8
    for (let k = 0; k < n; k++) {
      nw = advance(nw, span / n, true)
      nwTrail.push(nw.r * Math.cos(nw.phi), nw.r * Math.sin(nw.phi))
      if (nw.r < 0.5) nwFate.value = 'captured'
      else if (nw.r > 6 * Math.max(p.zoom, p.r0) && nw.vr > 0) nwFate.value = 'escaped'
    }
  }
  if (fate.value !== 'orbiting' && (!p.newton || nwFate.value !== 'orbiting' || gr.tau > 20000)) pause = 2
  if (gr.tau > 60000) pause = 0.5
  sync()
}

const infallSpan = computed(() => {
  // Coordinate time to fall from r0 to r = 2.2 is about the Newtonian free-fall time plus a log tail.
  const R = p.r0
  return 2.2 * Math.sqrt((R * R * R) / 8) * Math.PI + 30
})

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const cx = w / 2
  const cy = h / 2
  const s = Math.min(w, h) / (2 * p.zoom)
  const X = (x: number) => cx + x * s
  const Y = (y: number) => cy - y * s

  // Reference circles: ISCO, photon sphere, and the horizon itself.
  c.lineWidth = 1
  c.strokeStyle = col.grid
  c.setLineDash([2, 4])
  c.beginPath()
  c.arc(cx, cy, ISCO * s, 0, 2 * Math.PI)
  c.stroke()
  c.setLineDash([5, 3])
  c.strokeStyle = col.muted
  c.beginPath()
  c.arc(cx, cy, PHOTON_SPHERE * s, 0, 2 * Math.PI)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = '#000'
  c.beginPath()
  c.arc(cx, cy, HORIZON * s, 0, 2 * Math.PI)
  c.fill()
  c.strokeStyle = col.dark ? 'rgba(255,170,80,0.7)' : 'rgba(200,90,20,0.8)'
  c.lineWidth = 1.5
  c.stroke()

  c.font = '12px system-ui, sans-serif'
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.textBaseline = 'top'

  if (p.scene === 'light') {
    for (const ray of rays) {
      c.strokeStyle = ray.captured ? col.series[1]! : col.series[0]!
      c.lineWidth = Math.abs(Math.abs(ray.b) - CRITICAL_B) < 0.5 ? 2 : 1.2
      c.globalAlpha = 0.85
      c.beginPath()
      let started = false
      for (let i = 0; i < ray.n && ray.ls[i]! <= lambda; i++) {
        if (!started) c.moveTo(X(ray.xs[i]!), Y(ray.ys[i]!))
        else c.lineTo(X(ray.xs[i]!), Y(ray.ys[i]!))
        started = true
      }
      c.stroke()
    }
    c.globalAlpha = 1
    c.fillText(`orange: captured (b < 3√3 ≈ ${CRITICAL_B.toFixed(2)})`, 12, 10)
    return
  }

  if (p.scene === 'orbit') {
    if (p.newton) nwTrail.draw(c, col.muted, X, Y)
    grTrail.draw(c, col.series[0]!, X, Y)
    if (p.newton && nwFate.value === 'orbiting') {
      c.fillStyle = col.muted
      c.beginPath()
      c.arc(X(nw.r * Math.cos(nw.phi)), Y(nw.r * Math.sin(nw.phi)), 3.5, 0, 2 * Math.PI)
      c.fill()
    }
  }
  const px = X(gr.r * Math.cos(gr.phi))
  const py = Y(gr.r * Math.sin(gr.phi))
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(px, py, 4.5, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.muted
  if (p.scene === 'orbit') {
    c.fillText(p.newton ? 'bright: general relativity · faint: Newton, same launch' : 'general relativity', 12, 10)
    if (fate.value !== 'orbiting') c.fillText(fate.value === 'captured' ? 'fell through the horizon' : 'escaped', 12, 28)
  } else {
    c.fillText(`falling clock τ = ${gr.tau.toFixed(1)} GM/c³`, 12, 10)
    c.fillText(`distant clock t = ${gr.t.toFixed(1)} GM/c³`, 12, 28)
    if (gr.r <= HORIZON * 1.001) c.fillText(p.clock === 'distant' ? 'seen from afar: frozen just above the horizon' : 'crossed the horizon', 12, 46)
  }
  c.textAlign = 'right'
  c.textBaseline = 'bottom'
  c.fillText('dotted: r = 6 (ISCO) · dashed: r = 3 (photon sphere)', w - 12, h - 8)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

watch(() => [p.scene, p.r0, p.speed, p.angle, p.newton, p.clock], restart)
watch(() => [p.rays, p.spread, p.zoom], () => (p.scene === 'light' ? buildRays() : invalidate()))
restart()

function reset() {
  resetParams()
  restart()
}

const precession = computed(() => {
  void now.value
  if (periapses.length < 2) return NaN
  const n = periapses.length
  return Math.abs(periapses[n - 1]! - periapses[n - 2]!) - 2 * Math.PI
})
const circularSpeed = computed(() => (p.r0 > 3 ? 1 / Math.sqrt(p.r0 - 2) : NaN))
const energy = computed(() => gr.E)

const series = computed<PlotSeries[]>(() => {
  if (p.scene === 'orbit') return [{ label: 'V(r)', color: 0, length: PLOT_N, at: (i) => plotA[i]! }]
  if (p.scene === 'light')
    return [
      { label: 'measured deflection', color: 0, length: plotCount, at: (i) => plotA[i]! },
      { label: '4/b + 15π/4b²', color: 1, length: plotCount, at: (i) => plotB[i]! },
    ]
  return [{ label: 'r', color: 0, length: PLOT_N, at: (i) => (i < plotCount ? plotA[i]! : NaN) }]
})
const plotTitle = computed(() =>
  p.scene === 'orbit'
    ? `Effective potential V(r) from the horizon to r = ${rPlotMax.value.toFixed(0)}; the particle stays where V ≤ E²`
    : p.scene === 'light'
      ? 'Bending angle (rad) of each escaping ray, against impact parameter b'
      : 'Radius against the distant clock: it creeps towards r = 2 but never reaches it',
)
const plotRange = computed(() => {
  if (p.scene === 'orbit') return { lo: Math.min(0.7, energy.value ** 2 - 0.05), hi: Math.max(1.05, energy.value ** 2 + 0.05) }
  if (p.scene === 'light') return { lo: 0, hi: 3 }
  return { lo: 0, hi: p.r0 * 1.05 }
})
const refLines = computed(() => {
  if (p.scene === 'orbit') return [{ y: energy.value ** 2, label: 'E²' }]
  if (p.scene === 'infall') return [{ y: HORIZON, label: 'horizon r = 2' }]
  return []
})
const sceneLabels = { orbit: 'Orbit a black hole', light: 'Bend light', infall: 'Fall in' }
const fateText = computed(() => ({ orbiting: 'bound orbit', captured: 'fell in', escaped: 'escaped' })[fate.value])
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Black hole orbits: Schwarzschild geodesics"
    lede="Orbits and light rays around a black hole, from Einstein's equations. Orbits precess, nothing circles stably inside three horizon radii, light bends and is swallowed, and a falling probe freezes at the horizon for anyone watching from afar."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main blackhole"
      role="img"
      :aria-label="`A black hole, with ${p.scene === 'light' ? `${p.rays} light rays passing it` : `a particle at r = ${now.r.toFixed(1)}`}.`"
    />
    <LinePlot :series="series" :version="plotVersion" :title="plotTitle" :y-min="plotRange.lo" :y-max="plotRange.hi" :ref-lines="refLines" :height="110" />

    <template #readouts>
      <template v-if="p.scene === 'orbit'">
        <span>r = <b>{{ now.r.toFixed(2) }}</b> GM/c²</span>
        <span><b>{{ fateText }}</b></span>
        <span>circular speed here {{ circularSpeed.toFixed(3) }} c</span>
        <span v-if="Number.isFinite(precession)">perihelion advance <b>{{ ((precession * 180) / Math.PI).toFixed(1) }}°</b> per orbit</span>
      </template>
      <template v-else-if="p.scene === 'light'">
        <span>capture below b = 3√3 = <b>{{ CRITICAL_B.toFixed(3) }}</b> GM/c²</span>
        <span>{{ rays.filter((r) => r.captured).length }} of {{ rays.length }} rays captured</span>
      </template>
      <template v-else>
        <span>r = <b>{{ now.r.toFixed(4) }}</b></span>
        <span>falling clock τ = <b>{{ now.tau.toFixed(2) }}</b></span>
        <span>distant clock t = <b>{{ now.t.toFixed(1) }}</b></span>
      </template>
      <span>lengths in GM/c², times in GM/c³ (5 μs for the Sun's mass)</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.scene" label="Experiment" :options="blackholeSpecs.scene.options" :labels="sceneLabels" />
      <template v-if="p.scene !== 'light'">
        <RangeControl v-model="p.r0" label="Start radius r₀" unit="GM/c²" :spec="blackholeSpecs.r0" />
      </template>
      <template v-if="p.scene === 'orbit'">
        <RangeControl v-model="p.speed" label="Launch speed" unit="c" :spec="blackholeSpecs.speed" />
        <RangeControl v-model="p.angle" label="Launch direction (90° = sideways)" unit="°" :spec="blackholeSpecs.angle" />
        <ToggleControl v-model="p.newton" label="Also show Newton's orbit" />
      </template>
      <template v-if="p.scene === 'light'">
        <RangeControl v-model="p.rays" label="Rays" :spec="blackholeSpecs.rays" />
        <RangeControl v-model="p.spread" label="Largest impact parameter b" unit="GM/c²" :spec="blackholeSpecs.spread" />
      </template>
      <ChoiceControl v-if="p.scene === 'infall'" v-model="p.clock" label="Animate by" :options="blackholeSpecs.clock.options" :labels="{ distant: 'A distant clock (t)', falling: 'The probe’s own clock (τ)' }" />
      <RangeControl v-model="p.zoom" label="View half-width" unit="GM/c²" :spec="blackholeSpecs.zoom" />
      <RangeControl v-model="p.rate" label="Playback" unit="GM/c³ per s" :spec="blackholeSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        Outside a non-rotating mass the geometry of spacetime is Schwarzschild's. In units where
        <TexMath expr="G = c = M = 1" /> the horizon is at <TexMath expr="r = 2" />, and a particle with energy
        <TexMath expr="E" /> and angular momentum <TexMath expr="L" /> per unit mass moves as if in the potential
      </p>
      <TexMath display expr="\left(\frac{dr}{d\tau}\right)^2 = E^2 - V(r),\qquad V(r) = \left(1 - \frac{2}{r}\right)\left(1 + \frac{L^2}{r^2}\right)," />
      <p>
        which differs from Newton's by a term <TexMath expr="-2L^2/r^3" />. That term is small far away, where
        it makes ellipses turn by <TexMath expr="6\pi GM/(c^2 a(1-e^2))" /> per orbit (Mercury's famous 43″
        per century), and decisive close in: the potential's well vanishes inside <TexMath expr="r = 6" />, so
        there are no stable circular orbits there, and circular orbits of any kind stop at the photon sphere,
        <TexMath expr="r = 3" />.
      </p>
      <p>
        Light follows the same equation without the "1": rays bend by <TexMath expr="4GM/(bc^2)" /> at large
        impact parameter <TexMath expr="b" />, twice Newton's value, and are captured if
        <TexMath expr="b < 3\sqrt{3}\,GM/c^2" />. The black disc a telescope sees, as in the Event Horizon
        Telescope's images, is this capture cross-section, about 2.6 times the horizon's size.
      </p>
      <p>
        A probe falling from rest reaches the horizon after a finite time on its own clock, but the time
        <TexMath expr="t" /> of a distant observer grows without bound, as <TexMath expr="-2\ln(r-2)" />. Seen
        from afar it slows, reddens and freezes.
      </p>
      <p>
        The equations are integrated with fourth-order Runge–Kutta in proper time, with steps that shrink
        near the hole. The tests check circular orbits, stability on either side of <TexMath expr="r = 6" />,
        conservation of <TexMath expr="E" /> along an orbit to 1e-8, the precession and the bending against the
        weak-field formulas, capture on either side of <TexMath expr="3\sqrt{3}" />, and the proper time to fall
        in against the exact cycloid.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.blackhole {
  aspect-ratio: 16 / 10;
  max-height: 600px;
}
@media (max-width: 600px) {
  .blackhole {
    aspect-ratio: 1;
  }
}
</style>
