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
import { bAt, borisStep, cyclotronPeriod, gradBDrift, larmorRadius, type Fields, type Particle } from '@/physics/lorentz'
import { BOX_X, BOX_Y, QM_NEG, QM_POS, lorentzSpecs, type Species } from './params'
import { experiments } from './experiments'

const DT = 0.005
const MAX_PARTICLES = 12
const TRAIL = 3000

const { values: p, resetParams } = useUrlParams(lorentzSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

interface Track {
  p: Particle
  trail: number[] // x, y pairs; NaN, NaN marks a wrap
  speed0: number
  gc0: number[] // guiding centre at launch (unwrapped)
  wraps: [number, number]
  t: number
}
const tracks: Track[] = []
const version = ref(0)

const fields = (): Fields => ({ Ex: p.E, Ey: 0, Bz: p.B, gradB: p.gradB })

/** Guiding centre r + (v × ẑ)/(qB), unwrapped across the periodic box. */
function guidingCentre(tr: Track): [number, number] {
  const B = bAt(fields(), tr.p.y)
  const k = Math.abs(B) < 1e-9 ? 0 : 1 / (tr.p.qm * B)
  return [tr.p.x + tr.p.vy * k + tr.wraps[0] * 2 * BOX_X, tr.p.y - tr.p.vx * k + tr.wraps[1] * 2 * BOX_Y]
}

function launch(x: number, y: number, vx: number, vy: number, qm: number) {
  if (tracks.length >= MAX_PARTICLES) tracks.shift()
  const tr: Track = { p: { x, y, vx, vy, qm }, trail: [x, y], speed0: Math.hypot(vx, vy), gc0: [0, 0], wraps: [0, 0], t: 0 }
  tr.gc0 = guidingCentre(tr)
  tracks.push(tr)
  version.value++
}

function speciesQm(s: Species): number[] {
  return s === 'positive' ? [QM_POS] : s === 'negative' ? [QM_NEG] : [QM_POS, QM_NEG]
}

function restart() {
  tracks.length = 0
  const qms = speciesQm(p.species)
  qms.forEach((qm, k) => {
    const x = qms.length === 2 ? (k === 0 ? -3 : 3) : 0
    launch(x, 0, p.v0, 0, qm)
  })
  invalidate()
}

function step(dt: number) {
  const f = fields()
  const n = Math.min(Math.round((dt * p.speed) / DT), 4000)
  for (const tr of tracks) {
    for (let i = 0; i < n; i++) {
      borisStep(tr.p, f, DT)
      tr.t += DT
      // Periodic box: wrap and remember how many times, so drifts can be measured.
      let wrapped = false
      const q = tr.p
      if (Math.abs(q.x) > BOX_X) {
        const k = Math.sign(q.x)
        q.x -= k * 2 * BOX_X
        tr.wraps[0] += k
        wrapped = true
      }
      if (Math.abs(q.y) > BOX_Y) {
        const k = Math.sign(q.y)
        q.y -= k * 2 * BOX_Y
        tr.wraps[1] += k
        wrapped = true
      }
      if (wrapped) tr.trail.push(Number.NaN, Number.NaN)
      if (i % 4 === 0 || wrapped) tr.trail.push(tr.p.x, tr.p.y)
    }
    if (tr.trail.length > 2 * TRAIL) tr.trail.splice(0, tr.trail.length - 2 * TRAIL)
  }
  version.value++
}

function view() {
  const { width: w, height: h } = size
  const s = Math.min(w / (2 * BOX_X), h / (2 * BOX_Y))
  return { s, cx: w / 2, cy: h / 2 }
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const { s, cx, cy } = view()
  const X = (x: number) => cx + x * s
  const Y = (y: number) => cy + y * s
  const f = fields()
  c.strokeStyle = col.grid
  c.strokeRect(X(-BOX_X), Y(-BOX_Y), 2 * BOX_X * s, 2 * BOX_Y * s)

  // B along z: dots (out of the screen) or crosses (into it), sized by |B| where they are.
  c.strokeStyle = col.muted
  c.fillStyle = col.muted
  c.lineWidth = 1
  for (let gx = -BOX_X + 1; gx < BOX_X; gx += 1.5) {
    for (let gy = -BOX_Y + 0.75; gy < BOX_Y; gy += 1.5) {
      const B = bAt(f, gy)
      const r = Math.min(6, 1.5 + 1.6 * Math.abs(B))
      if (Math.abs(B) < 0.02) continue
      if (B > 0) {
        c.beginPath()
        c.arc(X(gx), Y(gy), r * 0.45, 0, 2 * Math.PI)
        c.fill()
      } else {
        c.beginPath()
        c.moveTo(X(gx) - r, Y(gy) - r)
        c.lineTo(X(gx) + r, Y(gy) + r)
        c.moveTo(X(gx) + r, Y(gy) - r)
        c.lineTo(X(gx) - r, Y(gy) + r)
        c.stroke()
      }
    }
  }
  // E: arrows along x.
  if (p.E !== 0) {
    c.strokeStyle = col.series[3]
    c.fillStyle = col.series[3]
    c.lineWidth = 1.5
    const len = 14 + 20 * Math.min(1, Math.abs(p.E))
    const dir = Math.sign(p.E)
    for (let gy = -BOX_Y + 1.5; gy < BOX_Y; gy += 3) {
      for (let gx = -BOX_X + 2.25; gx < BOX_X; gx += 3) {
        const x0 = X(gx) - (dir * len) / 2
        const x1 = X(gx) + (dir * len) / 2
        c.beginPath()
        c.moveTo(x0, Y(gy))
        c.lineTo(x1, Y(gy))
        c.stroke()
        c.beginPath()
        c.moveTo(x1, Y(gy))
        c.lineTo(x1 - dir * 6, Y(gy) - 4)
        c.lineTo(x1 - dir * 6, Y(gy) + 4)
        c.fill()
      }
    }
  }

  for (const tr of tracks) {
    const colour = tr.p.qm > 0 ? col.series[1] : col.series[0]
    c.strokeStyle = colour
    c.lineWidth = 1.6
    c.beginPath()
    let pen = false
    const t = tr.trail
    for (let k = 0; k < t.length; k += 2) {
      if (Number.isNaN(t[k]!)) {
        pen = false
        continue
      }
      if (pen) c.lineTo(X(t[k]!), Y(t[k + 1]!))
      else c.moveTo(X(t[k]!), Y(t[k + 1]!))
      pen = true
    }
    c.stroke()
    c.fillStyle = colour
    c.beginPath()
    c.arc(X(tr.p.x), Y(tr.p.y), 5, 0, 2 * Math.PI)
    c.fill()
  }
  // Launch preview while dragging.
  if (aim) {
    c.strokeStyle = col.fg
    c.setLineDash([4, 4])
    c.beginPath()
    c.moveTo(X(aim.x0), Y(aim.y0))
    c.lineTo(X(aim.x1), Y(aim.y1))
    c.stroke()
    c.setLineDash([])
  }
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textBaseline = 'top'
  c.fillText(p.B >= 0 ? 'B out of the screen (•)' : 'B into the screen (×)', X(-BOX_X) + 6, Y(-BOX_Y) + 4)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

// Press and drag to launch a particle with that velocity; a click launches at v₀ to the right.
let aim: { x0: number; y0: number; x1: number; y1: number; id: number } | null = null
let nextSign = 0
function toWorld(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const { s, cx, cy } = view()
  return {
    x: Math.max(-BOX_X, Math.min(BOX_X, (e.clientX - rect.left - cx) / s)),
    y: Math.max(-BOX_Y, Math.min(BOX_Y, (e.clientY - rect.top - cy) / s)),
  }
}
function onDown(e: PointerEvent) {
  const w = toWorld(e)
  aim = { x0: w.x, y0: w.y, x1: w.x, y1: w.y, id: e.pointerId }
  canvas.value?.setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (!aim || e.pointerId !== aim.id) return
  const w = toWorld(e)
  aim.x1 = w.x
  aim.y1 = w.y
  invalidate()
}
function onUp(e: PointerEvent) {
  if (!aim || e.pointerId !== aim.id) return
  const dx = aim.x1 - aim.x0
  const dy = aim.y1 - aim.y0
  const d = Math.hypot(dx, dy)
  // Dragging one box unit gives speed 0.5; a click gives v₀ to the right.
  const [vx, vy] = d * view().s < 6 ? [p.v0, 0] : [dx * 0.5, dy * 0.5]
  const qms = speciesQm(p.species)
  const qm = qms[nextSign++ % qms.length]!
  launch(aim.x0, aim.y0, vx, vy, qm)
  aim = null
  running.value = true
  invalidate()
}

// Keyboard: Enter launches a particle at v₀ from the centre, in a direction that turns each time.
let keyAngle = 0
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey) return
  e.preventDefault()
  const qms = speciesQm(p.species)
  launch(0, 0, p.v0 * Math.cos(keyAngle), p.v0 * Math.sin(keyAngle), qms[nextSign++ % qms.length]!)
  keyAngle += Math.PI / 3
  running.value = true
  invalidate()
}

watch(() => [p.species, p.v0], restart)
watch(() => [p.B, p.E, p.gradB], () => {
  for (const tr of tracks) {
    tr.gc0 = guidingCentre(tr)
    tr.t = 0
  }
  invalidate()
})

function reset() {
  resetParams()
  restart()
}

restart()

// Theory for the readouts, at the centre of the box.
const omega = computed(() => Math.abs(QM_POS * p.B))
const period = computed(() => (p.B === 0 ? Infinity : cyclotronPeriod(QM_POS, p.B)))
const radius = computed(() => (p.B === 0 ? Infinity : larmorRadius(p.v0, QM_POS, p.B)))
// World y points down the screen, so the drift (0, −E/B) is upward at E/B.
const drift = computed(() => (p.B === 0 ? Number.NaN : p.E / p.B))

/** Measured guiding-centre drift of the first particle, once it has gone round a few times. */
const measured = computed(() => {
  void version.value
  const tr = tracks[0]
  if (!tr || tr.t < 3 * period.value || !Number.isFinite(period.value)) return null
  const [gx, gy] = guidingCentre(tr)
  return { vx: (gx - tr.gc0[0]!) / tr.t, vy: (gy - tr.gc0[1]!) / tr.t, speedErr: Math.abs(Math.hypot(tr.p.vx, tr.p.vy) - tr.speed0) / tr.speed0, qm: tr.p.qm }
})
const predictedGradB = computed(() => {
  const tr = tracks[0]
  if (!tr || p.gradB === 0 || p.B === 0) return Number.NaN
  return gradBDrift(tr.speed0, tr.p.qm, fields())
})

/** r_L |∇B| / B for the first particle: the drift formula is the first term in this small number. */
const smallness = computed(() => {
  const tr = tracks[0]
  if (!tr || p.B === 0) return Number.NaN
  return (larmorRadius(tr.speed0, tr.p.qm, p.B) * p.gradB) / Math.abs(p.B)
})

const speciesLabels: Record<Species, string> = {
  positive: 'Positive ion (q/m = +1)',
  negative: 'Negative, light (q/m = −4)',
  both: 'One of each',
}
function fmt(x: number, d = 3): string {
  return Number.isFinite(x) ? x.toFixed(d) : '∞'
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Charged particles in magnetic fields"
    lede="A magnetic field pushes a moving charge sideways, so it goes round in circles; add an electric field or make B uneven and the circles drift. Press and drag on the picture to launch a particle with that velocity."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main lorentz"
      role="img"
      tabindex="0"
      :aria-label="`${tracks.length} charged particles in a magnetic field B = ${p.B} and electric field E = ${p.E}. Press Enter to launch another from the centre.`"
      @keydown="onKey"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="aim = null"
    />

    <template #readouts>
      <span>cyclotron period 2π/(qB/m) = <b>{{ fmt(period, 2) }}</b> (ion)</span>
      <span>Larmor radius v₀/(qB/m) = <b>{{ fmt(radius, 2) }}</b> (ion)</span>
      <span v-if="p.E !== 0">E × B drift = <b>{{ fmt(drift) }}</b> upward (theory E/B)</span>
      <span v-if="measured">
        measured drift of the first particle: (<b>{{ measured.vx.toFixed(3) }}</b>, <b>{{ (-measured.vy).toFixed(3) }}</b>)
        <template v-if="p.gradB > 0 && p.E === 0">
          , grad-B theory {{ fmt(predictedGradB) }} sideways (valid when r<sub>L</sub>|∇B|/B = {{ smallness.toFixed(2) }} ≪ 1)
        </template>
      </span>
      <span v-if="measured && p.E === 0">speed change <b>{{ measured.speedErr.toExponential(1) }}</b> (B does no work)</span>
      <span>ω<sub>c</sub> = <b>{{ omega.toFixed(2) }}</b></span>
    </template>

    <template #controls>
      <RangeControl v-model="p.B" label="Magnetic field B (out of the screen)" :spec="lorentzSpecs.B" />
      <RangeControl v-model="p.E" label="Electric field E (to the right)" :spec="lorentzSpecs.E" />
      <RangeControl v-model="p.gradB" label="B gradient (stronger downwards)" :spec="lorentzSpecs.gradB" />
      <RangeControl v-model="p.v0" label="Launch speed v₀" :spec="lorentzSpecs.v0" />
      <ChoiceControl v-model="p.species" label="Particles" :options="lorentzSpecs.species.options" :labels="speciesLabels" />
      <RangeControl v-model="p.speed" label="Speed (time units per second)" :spec="lorentzSpecs.speed" />
    </template>

    <template #explainer>
      <p>A particle of charge <TexMath expr="q" /> and mass <TexMath expr="m" /> feels the Lorentz force</p>
      <TexMath display expr="m\,\frac{d\mathbf v}{dt} = q\,(\mathbf E + \mathbf v \times \mathbf B)." />
      <p>
        The magnetic part is always at right angles to the velocity, so it changes the direction but
        never the speed: <TexMath expr="\mathbf B" /> does no work. In a uniform <TexMath expr="\mathbf B" />
        the particle goes round a circle of radius <TexMath expr="r_L = mv/|qB|" /> (the Larmor radius) at
        the cyclotron frequency <TexMath expr="\omega_c = |qB|/m" />, which does not depend on the speed.
        Fast particles make bigger circles in the same time. That is the principle of the cyclotron, and of
        how mass spectrometers sort ions by <TexMath expr="q/m" />.
      </p>
      <h3>Drifts</h3>
      <p>
        Add an electric field and the circle is bigger on one side, where <TexMath expr="\mathbf E" /> has
        sped the particle up, than on the other. The orbit walks sideways at
      </p>
      <TexMath display expr="\mathbf v_{E} = \frac{\mathbf E \times \mathbf B}{B^2}," />
      <p>
        perpendicular to both fields and the same for every charge and mass, so a plasma drifts as a whole.
        If instead <TexMath expr="B" /> is stronger on one side, the orbit curves more tightly there and the
        particle drifts along the contours of <TexMath expr="B" /> at
        <TexMath expr="v_{\nabla B} = \frac{m v_\perp^2}{2qB}\frac{|\nabla B|}{B}" />. Its sign depends on
        the charge, so ions and electrons separate and a current flows: the ring current in Earth's
        magnetosphere.
      </p>
      <h3>Numerics</h3>
      <p>
        The page uses the Boris pusher, the standard method in plasma simulation codes: half an electric
        kick, an exact rotation by the magnetic field, then the other half kick. In a pure magnetic field it
        keeps the speed exactly, whatever the step, so circles close instead of spiralling. The readouts
        compare the measured motion of the first particle's guiding centre with the theory.
      </p>
      <p>
        The tests check the circle's radius and its closure after one period, exact speed conservation
        with a huge step, the <TexMath expr="E/B" /> drift for three charge-to-mass ratios, energy
        conservation with both fields, and the grad-B drift to 5 % with opposite signs for opposite charges.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.lorentz {
  aspect-ratio: 4 / 3;
  max-height: 640px;
  touch-action: none;
  cursor: crosshair;
}
</style>
