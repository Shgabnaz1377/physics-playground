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
import { advance, lagrangePoints, nearest, omega, trojansStable, ROUTH, type Body } from '@/physics/lagrange'
import { mulberry32 } from '@/lib/random'
import { lagrangeSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(lagrangeSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => {
  bgKey = ''
  invalidate()
})
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const mu = computed(() => 10 ** p.logMu)
const points = computed(() => lagrangePoints(mu.value))
const TRAIL = 500
/** Simulated time between trail points: long for the slow horseshoes, short near L1. */
const trailDt = computed(() => ({ ring: 0.2, trojans: 0.15, horseshoe: 0.6, l1: 0.06 })[p.start])
/** Points of trail drawn per body: the ring has 180 bodies, so it keeps the same span of time with fewer, coarser points. */
const trailLen = computed(() => (p.start === 'ring' ? 125 : TRAIL))

interface Tracked {
  b: Body
  trail: Float32Array
  n: number
  head: number
  since: number
}
let bodies: Tracked[] = []
const time = ref(0)
const hit = ref(0)
const escaped = ref(0)
const alive = ref(0)
let rnd = mulberry32(1)

function track(b: Body): Tracked {
  return { b, trail: new Float32Array(3 * TRAIL), n: 0, head: 0, since: trailDt.value }
}

function populate() {
  rnd = mulberry32(1)
  bodies = []
  time.value = 0
  hit.value = 0
  escaped.value = 0
  const m = mu.value
  const L = points.value
  if (p.start === 'ring') {
    for (let i = 0; i < 180; i++) {
      const r = 0.55 + 0.95 * rnd()
      const a = 2 * Math.PI * rnd()
      const x = r * Math.cos(a)
      const y = r * Math.sin(a)
      if (Math.hypot(x - 1 + m, y) < 0.05) continue
      // A circular orbit about the centre of mass, seen from the rotating frame.
      const w = r ** -1.5 - 1
      bodies.push(track({ x, y, vx: -w * y, vy: w * x }))
    }
  } else if (p.start === 'trojans') {
    for (const k of [3, 4]) {
      const [x0, y0] = L[k]!
      const r0 = Math.hypot(x0, y0)
      const a0 = Math.atan2(y0, x0)
      for (let i = 0; i < 25; i++) {
        const r = r0 + 0.012 * (rnd() - 0.5)
        const a = a0 + 0.12 * (rnd() - 0.5)
        bodies.push(track({ x: r * Math.cos(a), y: r * Math.sin(a), vx: 0, vy: 0 }))
      }
    }
  } else if (p.start === 'horseshoe') {
    for (const dr of [0.0004, 0.001, 0.002]) bodies.push(track({ x: L[2]![0] - dr, y: 0, vx: 0, vy: 0 }))
    const [x4, y4] = L[3]!
    const r4 = Math.hypot(x4, y4)
    bodies.push(track({ x: (x4 * (r4 + 0.004)) / r4, y: (y4 * (r4 + 0.004)) / r4, vx: 0, vy: 0 }))
  } else {
    const [x1] = L[0]!
    const gap = 1 - m - x1
    for (let i = 0; i < 40; i++) {
      bodies.push(track({ x: x1 - gap * (0.05 + 0.2 * rnd()), y: gap * 0.3 * (rnd() - 0.5), vx: 0, vy: 0 }))
    }
  }
  alive.value = bodies.length
  invalidate()
}

function step(dt: number) {
  const T = p.speed * dt
  const m = mu.value
  const keep: Tracked[] = []
  for (const t of bodies) {
    let left = T
    let lost = false
    while (left > 1e-9 && !lost) {
      const h = Math.min(left, t.since)
      advance(m, t.b, h, 0.01)
      left -= h
      t.since -= h
      if (t.since <= 1e-9) {
        t.since = trailDt.value
        const k = 3 * t.head
        t.trail[k] = t.b.x
        t.trail[k + 1] = t.b.y
        t.trail[k + 2] = time.value + (T - left)
        t.head = (t.head + 1) % TRAIL
        t.n = Math.min(TRAIL, t.n + 1)
      }
      if (nearest(m, t.b) < 0.006) {
        hit.value++
        lost = true
      } else if (Math.hypot(t.b.x, t.b.y) > 3) {
        escaped.value++
        lost = true
      }
    }
    if (!lost) keep.push(t)
  }
  bodies = keep
  alive.value = bodies.length
  time.value += T
}

const trailLayer = document.createElement('canvas')
let trailKey = ''
let trailFrame = 0

// The potential's landscape and its zero-velocity curves, drawn once per mass ratio and size.
const bg = document.createElement('canvas')
const bgSmall = document.createElement('canvas')
let bgKey = ''
let view = { s: 1, cx: 0, cy: 0 }

function background(w: number, h: number) {
  // Worked out at CSS resolution, then scaled once into a layer at the screen's resolution, so each
  // frame copies it pixel for pixel instead of scaling it.
  const dpr = size.dpr
  const key = `${p.logMu},${w},${h},${dpr},${colors.value.dark}`
  if (key === bgKey) return
  bgKey = key
  const k = 1
  const W = Math.ceil(w)
  const H = Math.ceil(h)
  bgSmall.width = W
  bgSmall.height = H
  const g = bgSmall.getContext('2d')!
  const img = g.createImageData(W, H)
  const m = mu.value
  const levels = points.value.slice(0, 3).map(([x, y]) => 2 * omega(m, x, y))
  const C4 = 2 * omega(m, points.value[3]![0], points.value[3]![1])
  const lo = C4
  const hi = levels[0]! + 0.25
  const dark = colors.value.dark
  const val = new Float64Array(W * H)
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = (i * k + k / 2 - view.cx) / view.s
      const y = -(j * k + k / 2 - view.cy) / view.s
      val[j * W + i] = 2 * omega(m, x, y)
    }
  }
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const v = val[j * W + i]!
      const u = Math.max(0, Math.min(1, (v - lo) / (hi - lo)))
      const o = (j * W + i) * 4
      // Low ground (where bodies can roam freely) dark, the walls round each mass brighter.
      const base = dark ? [16 + 40 * u, 20 + 38 * u, 34 + 60 * u] : [246 - 40 * u, 247 - 34 * u, 250 - 18 * u]
      let line = false
      if (i + 1 < W && j + 1 < H) {
        for (const c of levels) {
          const a = v - c
          if (a * (val[j * W + i + 1]! - c) < 0 || a * (val[(j + 1) * W + i]! - c) < 0) line = true
        }
      }
      const col = line ? (dark ? [110, 118, 160] : [140, 148, 185]) : base
      img.data[o] = col[0]!
      img.data[o + 1] = col[1]!
      img.data[o + 2] = col[2]!
      img.data[o + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  bg.width = Math.round(w * dpr)
  bg.height = Math.round(h * dpr)
  const big = bg.getContext('2d')!
  big.imageSmoothingEnabled = true
  big.drawImage(bgSmall, 0, 0, bg.width, bg.height)
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  view = { s: Math.min(w / 3.4, h / 3.1), cx: w / 2, cy: h / 2 }
  const { s, cx, cy } = view
  const rot = p.frame === 'inertial'
  const now = time.value
  const P = (x: number, y: number, t: number): [number, number] => {
    if (rot) {
      const cs = Math.cos(t)
      const sn = Math.sin(t)
      return [cx + (cs * x - sn * y) * s, cy - (sn * x + cs * y) * s]
    }
    return [cx + x * s, cy - y * s]
  }
  if (rot) {
    c.fillStyle = col.bg
    c.fillRect(0, 0, w, h)
  } else {
    background(w, h)
    c.save()
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(bg, 0, 0)
    c.restore()
  }
  const m = mu.value
  // The planet's orbit.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.beginPath()
  c.arc(cx, cy, (1 - m) * s, 0, 2 * Math.PI)
  c.stroke()
  // Trails. A crowd of bodies (the ring) has tens of thousands of faint segments, too many to
  // stroke every frame on a phone: draw them into a layer every sixth frame instead.
  const crowd = bodies.length > 60
  trailFrame++
  const layerKey = `${w},${h},${size.dpr},${p.frame},${col.accent}`
  if (!crowd || layerKey !== trailKey || trailFrame % 6 === 0 || !running.value) {
    const tc = crowd ? trailLayer.getContext('2d')! : c
    if (crowd) {
      trailKey = layerKey
      trailLayer.width = Math.round(w * size.dpr)
      trailLayer.height = Math.round(h * size.dpr)
      tc.setTransform(size.dpr, 0, 0, size.dpr, 0, 0)
    }
    tc.lineWidth = 1
    tc.strokeStyle = col.accent
    tc.globalAlpha = crowd ? 0.12 : 0.6
    for (const t of bodies) {
      const n = Math.min(t.n, trailLen.value)
      if (n < 2) continue
      tc.beginPath()
      for (let q = 0; q < n; q++) {
        const k = 3 * ((t.head - n + q + TRAIL) % TRAIL)
        const [X, Y] = P(t.trail[k]!, t.trail[k + 1]!, t.trail[k + 2]!)
        if (q) tc.lineTo(X, Y)
        else tc.moveTo(X, Y)
      }
      tc.stroke()
    }
    tc.globalAlpha = 1
  }
  if (crowd) c.drawImage(trailLayer, 0, 0, w, h)
  c.globalAlpha = 1
  c.fillStyle = col.fg
  for (const t of bodies) {
    const [X, Y] = P(t.b.x, t.b.y, now)
    c.fillRect(X - 1.6, Y - 1.6, 3.2, 3.2)
  }
  // Lagrange points.
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  points.value.forEach(([x, y], i) => {
    const [X, Y] = P(x, y, now)
    c.strokeStyle = col.series[3]!
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(X - 4, Y - 4)
    c.lineTo(X + 4, Y + 4)
    c.moveTo(X - 4, Y + 4)
    c.lineTo(X + 4, Y - 4)
    c.stroke()
    c.fillStyle = col.fg
    c.fillText(`L${i + 1}`, X + 6, Y - 6)
  })
  // The two masses, drawn with radii that grow gently with mass.
  const [sx, sy] = P(-m, 0, now)
  const [px, py] = P(1 - m, 0, now)
  c.fillStyle = '#f5c542'
  c.beginPath()
  c.arc(sx, sy, 4 + 8 * Math.cbrt(1 - m), 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.series[2]!
  c.beginPath()
  c.arc(px, py, 3 + 8 * Math.cbrt(m), 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.muted
  c.textAlign = 'right'
  c.fillText(rot ? 'seen from the stars' : 'turning with the planet', w - 8, h - 8)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.logMu, p.start], populate, { immediate: true })
watch(() => p.frame, () => invalidate())

function drop(e: MouseEvent) {
  const el = canvas.value
  if (!el) return
  const r = el.getBoundingClientRect()
  let x = (e.clientX - r.left - view.cx) / view.s
  let y = -(e.clientY - r.top - view.cy) / view.s
  let vx = 0
  let vy = 0
  if (p.frame === 'inertial') {
    // Turn the click back into the rotating frame; at rest among the stars it sweeps backwards there.
    const cs = Math.cos(-time.value)
    const sn = Math.sin(-time.value)
    ;[x, y] = [cs * x - sn * y, sn * x + cs * y]
    vx = y
    vy = -x
  }
  bodies.push(track({ x, y, vx, vy }))
  alive.value = bodies.length
  invalidate()
}

function reset() {
  resetParams()
  populate()
}

const comparison = computed(() => {
  const known: [string, number][] = [
    ['Sun and Earth', 3e-6],
    ['Sun and Jupiter', 9.5e-4],
    ['Earth and Moon', 0.0121],
    ['Pluto and Charon', 0.108],
    ['two equal stars', 0.5],
  ]
  let best = known[0]!
  for (const k of known) if (Math.abs(Math.log10(k[1] / mu.value)) < Math.abs(Math.log10(best[1] / mu.value))) best = k
  return Math.abs(Math.log10(best[1] / mu.value)) < 0.35 ? best[0] : ''
})
const stable = computed(() => trojansStable(mu.value))
const orbits = computed(() => time.value / (2 * Math.PI))
function fmtMu(x: number) {
  return x < 0.01 ? x.toExponential(1) : x.toFixed(3)
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Lagrange points and Trojan asteroids"
    lede="A planet circles a star, and small bodies move in their combined pull. Five points ride along with the planet; two of them hold swarms of Trojans. Click to drop a body."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`${alive} small bodies orbiting a star and planet with mass ratio ${fmtMu(mu)}, ${p.frame === 'rotating' ? 'seen in the frame turning with the planet' : 'seen from the stars'}.`"
      @click="drop"
    />

    <template #readouts>
      <span>mass ratio μ <b>{{ fmtMu(mu) }}</b><template v-if="comparison"> (like {{ comparison }})</template></span>
      <span>L4 and L5 <b>{{ stable ? 'stable' : 'unstable' }}</b> (Routh's limit {{ ROUTH.toFixed(4) }})</span>
      <span>bodies in orbit <b>{{ alive }}</b></span>
      <span>hit a mass <b>{{ hit }}</b></span>
      <span>escaped <b>{{ escaped }}</b></span>
      <span>time <b>{{ orbits.toFixed(1) }}</b> planet orbits</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.logMu" label="Planet's mass ratio, log₁₀ μ" :spec="lagrangeSpecs.logMu" />
      <ChoiceControl
        v-model="p.start"
        label="Start with"
        :options="lagrangeSpecs.start.options"
        :labels="{ ring: 'A ring of asteroids', trojans: 'Trojans at L4 and L5', horseshoe: 'Horseshoe and tadpole', l1: 'Bodies near L1' }"
      />
      <ChoiceControl
        v-model="p.frame"
        label="View"
        :options="lagrangeSpecs.frame.options"
        :labels="{ rotating: 'Turning with the planet', inertial: 'From the stars' }"
      />
      <RangeControl v-model="p.speed" label="Speed" :spec="lagrangeSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        Put a planet on a circular orbit round a star and look from a frame that turns with it. Gravity from both, plus the
        centrifugal push of the turning frame, add up to an effective potential Ω, and the Coriolis force bends every path
        sideways. Euler and Lagrange found the five points where the pushes balance and a body can ride along at rest: three on
        the line through the masses, and two at the tips of equilateral triangles, 60° ahead of and behind the planet.
      </p>
      <TexMath display expr="\ddot x - 2\dot y = \frac{\partial \Omega}{\partial x}, \quad \ddot y + 2\dot x = \frac{\partial \Omega}{\partial y}, \quad \Omega = \frac{x^2 + y^2}{2} + \frac{1-\mu}{r_1} + \frac{\mu}{r_2} ." />
      <p>
        L4 and L5 sit on tops of hills of Ω, yet they are stable: a body sliding off is turned by the Coriolis force onto a
        loop round the point. This only works while the planet is light enough, below Routh's limit
        <TexMath expr="27\mu(1-\mu) < 1" />, about μ = 0.0385. Jupiter has over ten thousand Trojan asteroids; Earth has two
        known.
      </p>
      <p>
        Motion in the rotating frame conserves the Jacobi constant <TexMath expr="C = 2\Omega - v^2" />. Since v² cannot be
        negative, a body can never go where 2Ω &lt; C. The lines in the background are these zero-velocity curves at the
        levels of L1, L2 and L3, the gates that open one after another as a body's energy rises.
      </p>
      <p>
        The tests check that all five points balance and that the Earth–Moon L1 and L2 fall where they should, that L1
        closes in as the Hill radius (μ/3)^(1/3), that the Jacobi constant is conserved, and that Trojans stay below Routh's
        limit and scatter above it.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(380px, 46vw, 600px);
  display: block;
  border-radius: 8px;
  cursor: crosshair;
}
@media (max-width: 640px) {
  .stage {
    height: 400px;
  }
}
</style>
