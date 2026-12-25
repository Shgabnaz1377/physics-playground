<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import {
  advance,
  createTop,
  energy,
  gyroscopicPrecession,
  makeIntegrator,
  precessionRate,
  sleepsUpright,
  turningPoints,
  type TopParams,
  type TopState,
} from '@/physics/top'
import { topSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(topSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

/** A toy top: 0.2 N m of gravitational torque at 90°, I₁ about the pivot, I₃ about its axis. */
const par: TopParams = { I1: 0.01, I3: 0.005, mgl: 0.2 }
const TRAIL = 1000
const state = shallowRef<TopState>(createTop(par, (p.tilt * Math.PI) / 180, p.spin, p.push))
let rk = makeIntegrator(par, state.value)
let trail = new Float32Array(TRAIL * 3)
let trailN = 0
/** Samples recorded since the restart; sample k sits at k % TRAIL in the ring. */
let recorded = 0
let trailHead = 0
let lastSample = 0
const tick = ref(0)
let E0 = energy(par, state.value)
const bounds = ref<[number, number]>([0, 0])

function restart() {
  const s = createTop(par, (p.tilt * Math.PI) / 180, p.spin, p.push)
  state.value = s
  rk = makeIntegrator(par, s)
  trail = new Float32Array(TRAIL * 3)
  trailN = 0
  recorded = 0
  layerKey = ''
  trailHead = 0
  lastSample = 0
  E0 = energy(par, s)
  bounds.value = turningPoints(par, s)
  record()
  tick.value++
  invalidate()
}

function tip(s: TopState): [number, number, number] {
  const th = s.y[0]!
  const ph = s.y[2]!
  return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]
}

function record() {
  const [x, y, z] = tip(state.value)
  trail[trailHead * 3] = x
  trail[trailHead * 3 + 1] = y
  trail[trailHead * 3 + 2] = z
  trailHead = (trailHead + 1) % TRAIL
  trailN = Math.min(TRAIL, trailN + 1)
  recorded++
}

function step(dt: number) {
  const s = state.value
  const span = Math.min(dt, 0.05) * p.speed
  // Sample the trail finely enough to keep the cusps sharp.
  const sub = Math.max(1, Math.ceil(span / 0.006))
  for (let i = 0; i < sub; i++) {
    advance(s, rk, span / sub)
    if (s.t - lastSample >= 0.006) {
      lastSample = s.t
      record()
    }
  }
  tick.value++
}

let layer: HTMLCanvasElement | null = null
let layerKey = ''
let layerUpTo = 0

/** Stroke samples [from, to) of the tip's path, in the 3D view and in the view from above. */
function strokeTrails(
  c: CanvasRenderingContext2D,
  from: number,
  to: number,
  colour: string,
  proj: (x: number, y: number, z: number) => [number, number],
  qx: number,
  qy: number,
  Q: number,
) {
  if (to - from < 2) return
  c.strokeStyle = colour
  c.lineWidth = 1.5
  for (const view of [0, 1]) {
    c.beginPath()
    for (let k = from; k < to; k++) {
      const j = (k % TRAIL) * 3
      const [X, Y] = view === 0 ? proj(trail[j]!, trail[j + 1]!, trail[j + 2]!) : [qx + Q * trail[j]!, qy - Q * trail[j + 1]!]
      if (k > from) c.lineTo(X, Y)
      else c.moveTo(X, Y)
    }
    c.stroke()
  }
}

/** View from a little above, turned so the precession is seen at an angle. */
const AZ = (-35 * Math.PI) / 180
const EL = (18 * Math.PI) / 180
function project(x: number, y: number, z: number, cx: number, cy: number, S: number): [number, number] {
  const u = x * Math.cos(AZ) - y * Math.sin(AZ)
  const depth = x * Math.sin(AZ) + y * Math.cos(AZ)
  return [cx + S * u, cy - S * (z * Math.cos(EL) - depth * Math.sin(EL))]
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const s = state.value
  const narrow = w < 600
  const leftW = narrow ? w : w * 0.58
  const viewH = narrow ? h * 0.58 : h
  // 3D view.
  const S = Math.min(leftW * 0.4, viewH * 0.42)
  const cx = leftW / 2
  const cy = viewH * 0.72
  // The floor: a circle round the pivot.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  for (let k = 0; k <= 64; k++) {
    const a = (k / 64) * 2 * Math.PI
    const [X, Y] = project(Math.cos(a), Math.sin(a), 0, cx, cy, S)
    if (k) c.lineTo(X, Y)
    else c.moveTo(X, Y)
  }
  c.stroke()
  // Seen from above: the tip's path between the two tilts it nods between.
  const pw = narrow ? w : w - leftW
  const ph0 = narrow ? viewH : 0
  const phH = narrow ? h - viewH : h
  const qx = (narrow ? 0 : leftW) + pw / 2
  const qy = ph0 + phH / 2 + 8
  const Q = Math.min(pw, phH) * 0.42
  c.strokeStyle = col.muted
  c.setLineDash([4, 4])
  c.lineWidth = 1
  for (const b of bounds.value) {
    c.beginPath()
    c.arc(qx, qy, Q * Math.sin(b), 0, 2 * Math.PI)
    c.stroke()
  }
  c.setLineDash([])
  // The two traces of the tip are long paths and costly to stroke, so most of them comes from a
  // layer redrawn every few frames; only the newest stretch is stroked live.
  const key = `${w},${h},${size.dpr},${col.accent},${narrow}`
  if (key !== layerKey || recorded - layerUpTo > 30 || !running.value) {
    layerKey = key
    layerUpTo = recorded
    const L = (layer ??= document.createElement('canvas'))
    L.width = Math.round(w * size.dpr)
    L.height = Math.round(h * size.dpr)
    const lc = L.getContext('2d')!
    lc.setTransform(size.dpr, 0, 0, size.dpr, 0, 0)
    strokeTrails(lc, recorded - trailN, recorded, col.accent, (x, y, z) => project(x, y, z, cx, cy, S), qx, qy, Q)
  }
  if (layer) c.drawImage(layer, 0, 0, w, h)
  strokeTrails(c, Math.max(layerUpTo - 1, recorded - trailN), recorded, col.accent, (x, y, z) => project(x, y, z, cx, cy, S), qx, qy, Q)
  // The top: an axis and a disc three quarters of the way up.
  const [nx, ny, nz] = tip(s)
  const th = s.y[0]!
  const ph = s.y[2]!
  const e1 = [Math.cos(th) * Math.cos(ph), Math.cos(th) * Math.sin(ph), -Math.sin(th)]
  const e2 = [-Math.sin(ph), Math.cos(ph), 0]
  const d = 0.72
  const R = 0.3
  c.fillStyle = col.dark ? 'rgba(160,180,210,0.22)' : 'rgba(70,90,120,0.16)'
  c.strokeStyle = col.fg
  c.lineWidth = 1.5
  c.beginPath()
  for (let k = 0; k <= 48; k++) {
    const a = (k / 48) * 2 * Math.PI
    const px = d * nx + R * (Math.cos(a) * e1[0]! + Math.sin(a) * e2[0]!)
    const py = d * ny + R * (Math.cos(a) * e1[1]! + Math.sin(a) * e2[1]!)
    const pz = d * nz + R * (Math.cos(a) * e1[2]! + Math.sin(a) * e2[2]!)
    const [X, Y] = project(px, py, pz, cx, cy, S)
    if (k) c.lineTo(X, Y)
    else c.moveTo(X, Y)
  }
  c.fill()
  c.stroke()
  const [ax, ay] = project(0, 0, 0, cx, cy, S)
  const [bx, by] = project(nx, ny, nz, cx, cy, S)
  c.strokeStyle = col.fg
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(ax, ay)
  c.lineTo(bx, by)
  c.stroke()
  c.fillStyle = col.accent
  c.beginPath()
  c.arc(bx, by, 4, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.fg
  c.beginPath()
  c.moveTo(ax, ay)
  c.lineTo(ax - 8, ay + 14)
  c.lineTo(ax + 8, ay + 14)
  c.closePath()
  c.fill()
  c.font = '600 12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText('the top, and the path of its tip', 10, 16)

  c.fillStyle = col.fg
  c.beginPath()
  c.arc(qx + Q * nx, qy - Q * ny, 3.5, 0, 2 * Math.PI)
  c.fill()
  c.font = '600 12px system-ui, sans-serif'
  c.textAlign = 'left'
  const caption = 'from above; dashed: the tilts it nods between'
  const room = w - (narrow ? 0 : leftW) - 20
  c.fillText(c.measureText(caption).width <= room ? caption : 'from above', (narrow ? 0 : leftW) + 10, ph0 + 16)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.tilt, p.spin, p.push], restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const deg = (r: number) => (r * 180) / Math.PI
const now = computed(() => {
  void tick.value
  const s = state.value
  return {
    tilt: deg(s.y[0]!),
    rate: precessionRate(par, s),
    avg: s.t > 0.5 ? s.y[2]! / s.t : null,
    drift: Math.abs(energy(par, s) / E0 - 1),
  }
})
const gyro = computed(() => {
  void tick.value
  return gyroscopicPrecession(par, state.value.p3)
})
const critical = Math.sqrt(4 * par.I1 * par.mgl) / par.I3
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="The spinning top: precession and nutation"
    lede="A spinning top leans over and does not fall. Gravity's pull turns into a slow sideways swing of the axis, with a nodding wobble on top whose shape, cusps, waves or loops, depends on how you let it go."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A top spinning at ${p.spin} rad/s, tilted ${now.tilt.toFixed(0)}° and precessing, with the path of its tip.`"
    />

    <template #readouts>
      <span>tilt <b>{{ now.tilt.toFixed(1) }}°</b>, nodding between {{ deg(bounds[0]).toFixed(1) }}° and {{ deg(bounds[1]).toFixed(1) }}°</span>
      <span>precession now <b>{{ now.rate.toFixed(2) }} rad/s</b><template v-if="now.avg !== null">, average {{ now.avg.toFixed(2) }}</template></span>
      <span>gyroscope formula M g l / I₃ω <b>{{ gyro.toFixed(2) }} rad/s</b></span>
      <span>{{ sleepsUpright(par, p.spin) ? 'fast enough to stand upright' : `too slow to stand upright (needs ${critical.toFixed(1)} rad/s)` }}</span>
      <span>energy drift {{ now.drift.toExponential(0) }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.tilt" label="Starting tilt" unit="°" :spec="topSpecs.tilt" />
      <RangeControl v-model="p.spin" label="Spin (rad/s)" :spec="topSpecs.spin" />
      <RangeControl v-model="p.push" label="Sideways push (rad/s)" :spec="topSpecs.push" />
      <RangeControl v-model="p.speed" label="Playback speed" unit="×" :spec="topSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        Gravity pulls a tilted top's centre of mass down, a torque that points sideways, horizontally. A torque changes angular
        momentum in its own direction, and a fast top's angular momentum lies along its axis, so the axis swings sideways
        instead of falling: precession. For a fast top the rate is the gyroscope formula
      </p>
      <TexMath display expr="\Omega \approx \frac{M g l}{I_3\, \omega_3} ." />
      <p>
        That is only the average. Gravity has no torque about the vertical or about the top's own axis, so two angular momenta
        are conserved, p_φ and p₃, along with the energy. They leave one equation for the tilt θ:
      </p>
      <TexMath display expr="I_1 \ddot\theta = I_1 \dot\varphi^2 \sin\theta\cos\theta - p_3 \dot\varphi \sin\theta + M g l \sin\theta, \qquad \dot\varphi = \frac{p_\varphi - p_3 \cos\theta}{I_1 \sin^2\theta} ." />
      <p>
        The axis nods (nutates) between two tilts, the dashed circles, where the energy meets the effective potential. Let it
        go at rest and it stops dead at the top of every nod, so the tip draws cusps; push it along and the path becomes waves
        or, pushed backwards, loops. Spun fast enough, p₃² > 4 I₁ M g l, the top can even sleep upright.
      </p>
      <p>
        This top has M g l = 0.2 N m, I₁ = 0.01 kg m² about the pivot and I₃ = 0.005 kg m², with no friction. The equations are
        integrated with Runge–Kutta in small steps; the tests check the energy, the nodding range against the turning points,
        the cusps, the gyroscope formula and the condition for sleeping upright.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(380px, 38vw, 480px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 600px) {
  .stage {
    height: 560px;
  }
}
</style>
