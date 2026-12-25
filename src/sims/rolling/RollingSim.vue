<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { at, criticalMu, energy, motion, SHAPES, timeToBottom, type Shape } from '@/physics/rolling'
import { rollingSpecs } from './params'
import { experiments } from './experiments'

const DEG = Math.PI / 180
const { values: p, resetParams } = useUrlParams(rollingSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const plot = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: pctx, size: psize } = useCanvas2D(plot, () => invalidate())

const theta = computed(() => p.angle * DEG)
const racers = computed(() =>
  SHAPES.map((s) => {
    const m = motion(s, theta.value, p.mu)
    return { s, m, T: timeToBottom(m, p.length) }
  }),
)
const last = computed(() => Math.max(...racers.value.map((r) => r.T)))
/** Seconds since release; the race restarts a moment after the last body arrives. */
const t = ref(0)

function restart() {
  t.value = 0
  invalidate()
}

function step(dt: number) {
  t.value += dt * p.speed
  if (t.value > last.value + 1.5) t.value = 0
}

function stateOf(r: { m: ReturnType<typeof motion>; T: number }) {
  return at(r.m, Math.min(t.value, r.T))
}

const colourOf = (i: number) => {
  const c = colors.value
  return [c.accent, c.series[1]!, c.series[2]!, c.series[3]!, c.muted][i]!
}

function drawBody(c: CanvasRenderingContext2D, s: Shape, x: number, y: number, r: number, phi: number, col: string) {
  const bg = colors.value.bg
  c.lineWidth = 1.5
  if (s.slides) {
    // A block sits flat on the slope and slides without turning.
    c.save()
    c.translate(x, y)
    c.rotate(theta.value)
    c.fillStyle = col
    c.fillRect(-r, -r, 2 * r, 2 * r)
    c.restore()
    return
  }
  c.beginPath()
  c.arc(x, y, s.id === 'hoop' ? r - 2 : r, 0, 2 * Math.PI)
  if (s.id === 'hoop') {
    c.strokeStyle = col
    c.lineWidth = 4
    c.stroke()
  } else if (s.id === 'shell') {
    c.fillStyle = col
    c.fill()
    c.fillStyle = bg
    c.beginPath()
    c.arc(x, y, r * 0.62, 0, 2 * Math.PI)
    c.fill()
  } else {
    c.fillStyle = col
    c.fill()
  }
  // Spokes show the turning.
  c.strokeStyle = s.id === 'hoop' ? col : s.id === 'shell' ? col : bg
  c.lineWidth = 2
  c.beginPath()
  for (const k of [0, Math.PI]) {
    c.moveTo(x, y)
    c.lineTo(x + (r - 2) * Math.cos(phi + k), y + (r - 2) * Math.sin(phi + k))
  }
  c.stroke()
}

function drawRamp() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const th = theta.value
  const n = racers.value.length
  const r = Math.max(7, Math.min(14, h / 26))
  const lane = 2.5 * r
  const stack = n * lane
  const pad = 14
  const labelW = w < 560 ? 0 : 120
  // The slope from A (top left) to B (bottom right), with the lanes stacked above its face.
  const Lpx = Math.max(40, Math.min((w - 2 * pad - labelW - stack * Math.sin(th)) / Math.cos(th), (h - 2 * pad - stack * Math.cos(th) - 24) / Math.sin(th)))
  const ax = pad + labelW + stack * Math.sin(th)
  const ay = h - pad - 24 - Lpx * Math.sin(th)
  const ux = Math.cos(th)
  const uy = Math.sin(th)
  // Upward normal to the slope, on screen.
  const nx = Math.sin(th)
  const ny = -Math.cos(th)
  const scale = Lpx / p.length
  c.fillStyle = col.dark ? '#1f2530' : '#e6e9ef'
  c.beginPath()
  c.moveTo(ax, ay)
  c.lineTo(ax + Lpx * ux, ay + Lpx * uy)
  c.lineTo(ax, ay + Lpx * uy)
  c.closePath()
  c.fill()
  c.strokeStyle = col.muted
  c.lineWidth = 1
  c.font = '11px system-ui, sans-serif'
  racers.value.forEach((rc, i) => {
    const off = i * lane
    const sx = ax + off * nx
    const sy = ay + off * ny
    c.strokeStyle = col.muted
    c.lineWidth = 1
    c.globalAlpha = 0.45
    c.beginPath()
    c.moveTo(sx, sy)
    c.lineTo(sx + Lpx * ux, sy + Lpx * uy)
    c.stroke()
    c.globalAlpha = 1
    const st = stateOf(rc)
    const d = st.x * scale
    const lift = off + r
    const x = ax + d * ux + lift * nx
    const y = ay + d * uy + lift * ny
    drawBody(c, rc.s, x, y, r, (st.arc * scale) / r, colourOf(i))
    if (labelW) {
      c.fillStyle = colourOf(i)
      c.textAlign = 'right'
      c.fillText(rc.s.label.replace(' (no friction)', ''), sx - 8, sy - r * 0.6)
    }
    if (t.value >= rc.T) {
      c.fillStyle = col.fg
      // Beside the body at the finish, or inside it when that would run off the canvas.
      const label = `${rc.T.toFixed(2)} s`
      const fx = ax + Lpx * ux + lift * nx
      const room = fx + r + 4 + c.measureText(label).width <= w - 2
      c.textAlign = room ? 'left' : 'right'
      c.fillText(label, room ? fx + r + 4 : fx - r - 4, ay + Lpx * uy + lift * ny + 4)
    }
  })
  // Finish line, and the slope's angle.
  c.strokeStyle = col.fg
  c.setLineDash([4, 3])
  c.beginPath()
  c.moveTo(ax + Lpx * ux, ay + Lpx * uy)
  c.lineTo(ax + Lpx * ux + (stack + r) * nx, ay + Lpx * uy + (stack + r) * ny)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.fillText(`${p.angle}°`, ax + Lpx * ux - 46, ay + Lpx * uy - 6)
  c.fillText(`${p.length.toFixed(1)} m of slope · t = ${Math.min(t.value, last.value).toFixed(2)} s`, pad, h - 8)
}

function drawBars() {
  const c = pctx.value
  if (!c || psize.width < 10) return
  const w = psize.width
  const h = psize.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const labelW = Math.min(140, w * 0.32)
  const top = 22
  const n = racers.value.length
  const rowH = (h - top - 8) / n
  const parts = [
    { key: 'translational', label: w < 520 ? 'moving' : 'moving along', colour: col.accent },
    { key: 'rotational', label: 'spinning', colour: col.series[1]! },
    { key: 'heat', label: w < 520 ? 'heat' : 'heat in the skid', colour: '#d9534f' },
  ] as const
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'left'
  let lx = labelW
  for (const q of parts) {
    c.fillStyle = q.colour
    c.fillRect(lx, 7, 10, 10)
    c.fillStyle = col.fg
    c.fillText(q.label, lx + 14, 16)
    lx += c.measureText(q.label).width + 30
  }
  c.fillStyle = col.muted
  c.textAlign = 'right'
  if (w > 520) c.fillText('share of the energy released so far', w - 6, 16)
  racers.value.forEach((rc, i) => {
    const y = top + i * rowH
    const st = stateOf(rc)
    const e = energy(rc.s, rc.m, st, theta.value, p.mu)
    c.fillStyle = colourOf(i)
    c.textAlign = 'right'
    c.fillText(rc.s.label.replace(' (no friction)', ''), labelW - 8, y + rowH / 2 + 4)
    const total = e.released || 1
    let x = labelW
    const bw = w - labelW - 8
    for (const q of parts) {
      const f = e.released ? e[q.key] / total : 0
      c.fillStyle = q.colour
      c.fillRect(x, y + 3, f * bw, rowH - 6)
      x += f * bw
    }
    if (!e.released) {
      c.strokeStyle = col.grid
      c.strokeRect(labelW, y + 3, bw, rowH - 6)
    }
  })
}

function draw() {
  drawRamp()
  drawBars()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.angle, p.mu, p.length], restart)

function reset() {
  resetParams()
  restart()
}

const skidders = computed(() => racers.value.filter((r) => r.m.slipping).map((r) => r.s.label))
const winner = computed(() => racers.value.filter((r) => !r.s.slides).reduce((a, b) => (b.T < a.T ? b : a)))
const hoopMu = computed(() => criticalMu(1, theta.value))
const fmtList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Rolling down a slope"
    lede="A ball, a cylinder, a hollow ball and a hoop race down the same slope, with an ice block sliding beside them. Mass and size make no difference: only how the mass is spread out does."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`Five bodies on a ${p.angle} degree slope. Among the rollers the ${winner.s.label} arrives first, in ${winner.T.toFixed(2)} seconds.`"
    />
    <canvas ref="plot" class="plot" role="img" aria-label="For each body, how the energy released so far divides between moving along, spinning and heat." />

    <template #readouts>
      <span v-for="r in racers" :key="r.s.id">{{ r.s.label.replace(' (no friction)', '') }} <b>{{ r.T.toFixed(2) }} s</b>{{ r.m.slipping ? ' (skids)' : '' }}</span>
      <span v-if="skidders.length">the {{ fmtList(skidders) }} {{ skidders.length > 1 ? 'skid' : 'skids' }}: friction μ = {{ p.mu.toFixed(2) }} cannot spin {{ skidders.length > 1 ? 'them' : 'it' }} up fast enough</span>
      <span v-else>all roll without slipping (the hoop would skid below μ = {{ hoopMu.toFixed(2) }})</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.angle" label="Slope angle" unit="°" :spec="rollingSpecs.angle" />
      <RangeControl v-model="p.mu" label="Friction μ" :spec="rollingSpecs.mu" hint="rubber on concrete about 0.8, wood on wood 0.3, ice 0.03" />
      <RangeControl v-model="p.length" label="Length of slope" unit="m" :spec="rollingSpecs.length" />
      <RangeControl v-model="p.speed" label="Playback speed" unit="×" :spec="rollingSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        A body rolling without slipping turns once for every circumference it travels, so as it speeds up it must also spin
        up. The energy it gains from the drop is shared between the two. With a moment of inertia I = k m r², energy
        conservation gives
      </p>
      <TexMath display expr="m g h = \tfrac12 m v^2 + \tfrac12 I \omega^2 = \tfrac12 (1 + k)\, m v^2, \qquad a = \frac{g \sin\theta}{1 + k} ." />
      <p>
        Mass and radius cancel: a marble and a bowling ball arrive together. Only k matters, how far out the mass sits: 2/5
        for a solid ball, 1/2 for a cylinder, 2/3 for a hollow ball and 1 for a hoop, which puts as much energy into spin as
        into motion. The times to the bottom go as √(1 + k).
      </p>
      <p>
        Friction does the spinning up, and static friction can only give so much. The body rolls only while
      </p>
      <TexMath display expr="\mu \ge \frac{k}{1 + k} \tan\theta ;" />
      <p>
        on a steeper or more slippery slope it skids. Then kinetic friction μ m g cos θ both slows the slide and spins the
        body, the centre runs ahead of the unrolled rim, and the work done against the skid turns into heat. With no
        friction at all nothing turns, and everything slides down like the ice block.
      </p>
      <p>
        The tests check the accelerations, the finishing order and the √(1 + k) law, that rolling conserves energy and
        splits it evenly for a hoop, the slipping threshold, and that a skid's lost energy is exactly the heat.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(260px, 30vw, 380px);
  display: block;
  border-radius: 8px;
}
.plot {
  width: 100%;
  height: 150px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
</style>
