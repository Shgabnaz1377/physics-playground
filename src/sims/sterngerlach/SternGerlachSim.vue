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
import { exitFractions, runAtom } from '@/physics/sterngerlach'
import { mulberry32 } from '@/lib/random'
import { sternGerlachSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(sternGerlachSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const count = computed(() => Number(p.magnets))
const anglesDeg = computed(() => [p.a1, p.a2, p.a3].slice(0, count.value))
const angles = computed(() => anglesDeg.value.map((d) => (d * Math.PI) / 180))
const theory = computed(() => exitFractions(angles.value))

/** How many atoms ended at each place: stopped by magnet k, or through them all (last). */
const counts = ref<number[]>([])
const total = ref(0)
interface Atom {
  /** Distance travelled along the beam, as a fraction of the beam line. */
  s: number
  fate: number
}
let atoms: Atom[] = []
/**
 * Atoms waiting to be counted. Each is tallied the same time after leaving the oven, the time to
 * fly the whole beam line, so the far detectors are not undercounted while atoms are in flight.
 */
let pending: { t: number; fate: number }[] = []
let clock = 0
let rnd = mulberry32(1)
let due = 0

function restart() {
  counts.value = new Array(count.value + 1).fill(0)
  total.value = 0
  atoms = []
  pending = []
  clock = 0
  rnd = mulberry32(1)
  due = 0
  invalidate()
}

/** Where things sit along the beam, as fractions of the width. */
const layout = computed(() => {
  const n = count.value
  const mags = Array.from({ length: n }, (_, k) => 0.16 + ((k + 0.5) * 0.72) / n)
  return { oven: 0.05, mags, end: 0.95 }
})
const SPEED = 0.28 // beam lengths per second

function step(dt: number) {
  clock += dt
  due += dt * p.rate
  while (due >= 1) {
    due -= 1
    const fate = runAtom(angles.value, rnd)
    atoms.push({ s: 0, fate })
    pending.push({ t: clock, fate })
  }
  const L = layout.value
  const flight = L.end / SPEED
  let done = 0
  while (done < pending.length && clock - pending[done]!.t >= flight) {
    counts.value[pending[done]!.fate]!++
    total.value++
    done++
  }
  if (done) pending = pending.slice(done)
  // An atom stopped at magnet k travels a short way down the side beam to its stopper.
  for (const a of atoms) a.s += dt * SPEED
  atoms = atoms.filter((a) => a.s < (a.fate < count.value ? L.mags[a.fate]! + 0.1 : L.end))
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const L = layout.value
  const cy = h * 0.42
  const drop = Math.min(h * 0.32, 110)
  const X = (f: number) => f * w
  const narrow = w < 560
  // The beam line, and each magnet's side beam down to its stopper.
  c.strokeStyle = col.grid
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(X(L.oven), cy)
  c.lineTo(X(L.end), cy)
  L.mags.forEach((m) => {
    c.moveTo(X(m), cy)
    c.lineTo(X(m + 0.1), cy + drop)
  })
  c.stroke()
  // Oven.
  c.fillStyle = col.muted
  c.fillRect(X(L.oven) - 14, cy - 16, 22, 32)
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('oven', X(L.oven) - 3, cy + 30)
  // Magnets with their axes.
  const mw = Math.min(56, (w * 0.72) / count.value - 30)
  L.mags.forEach((m, k) => {
    const x = X(m)
    c.fillStyle = col.dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)'
    c.strokeStyle = col.muted
    c.lineWidth = 1
    c.fillRect(x - mw / 2, cy - 40, mw, 80)
    c.strokeRect(x - mw / 2, cy - 40, mw, 80)
    const th = angles.value[k]!
    const r = Math.min(26, mw / 2 - 4)
    c.strokeStyle = col.accent
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(x - r * Math.sin(th), cy + r * Math.cos(th))
    c.lineTo(x + r * Math.sin(th), cy - r * Math.cos(th))
    c.stroke()
    // Arrowhead on the "up" end of the axis.
    const hx = x + r * Math.sin(th)
    const hy = cy - r * Math.cos(th)
    c.beginPath()
    c.arc(hx, hy, 4, 0, 2 * Math.PI)
    c.fillStyle = col.accent
    c.fill()
    c.fillStyle = col.fg
    c.font = '600 12px system-ui, sans-serif'
    c.textAlign = 'center'
    c.fillText(`${anglesDeg.value[k]}°`, x, cy - 48)
    // Its stopper and tally.
    const sx = X(m + 0.1)
    const sy = cy + drop
    c.fillStyle = col.muted
    c.fillRect(sx - 10, sy, 20, 6)
    tally(c, sx, sy + 20, k, narrow)
  })
  // Final detector.
  c.fillStyle = col.accent
  c.fillRect(X(L.end) - 3, cy - 22, 6, 44)
  tally(c, X(L.end) - (narrow ? 14 : 30), cy + 38, count.value, narrow)
  // Atoms.
  c.fillStyle = col.fg
  c.beginPath()
  for (const a of atoms) {
    let x = X(a.s)
    let y = cy
    if (a.fate < count.value) {
      const m = L.mags[a.fate]!
      if (a.s > m) {
        const t = (a.s - m) / 0.1
        x = X(m + 0.1 * t)
        y = cy + drop * t
      }
    }
    c.moveTo(x + 2.5, y)
    c.arc(x, y, 2.5, 0, 2 * Math.PI)
  }
  c.fill()
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText(narrow ? 'up goes on, down is stopped' : 'each magnet: spin up along its axis (dot) goes on, spin down is turned aside and stopped', 10, h - 10)
}

function tally(c: CanvasRenderingContext2D, x: number, y: number, k: number, narrow: boolean) {
  const n = counts.value[k] ?? 0
  const share = total.value ? (100 * n) / total.value : 0
  c.fillStyle = colors.value.fg
  c.font = '600 12px system-ui, sans-serif'
  c.textAlign = 'center'
  // Nothing is counted until the first atoms have flown the whole beam line.
  c.fillText(total.value ? `${share.toFixed(1)}%` : '…', x, y)
  c.fillStyle = colors.value.muted
  c.font = '11px system-ui, sans-serif'
  c.fillText(narrow ? `${(100 * theory.value[k]!).toFixed(1)}` : `theory ${(100 * theory.value[k]!).toFixed(1)}%`, x, y + 14)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.magnets, p.a1, p.a2, p.a3], restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const magnetLabels = { '1': 'One magnet', '2': 'Two magnets', '3': 'Three magnets' }
const throughShare = computed(() => (total.value ? (100 * counts.value[count.value]!) / total.value : 0))
const reachLast = computed(() => {
  // Of the atoms that reached the last magnet, the share it passes: cos² of half the last turn.
  const k = count.value - 1
  const reached = total.value - counts.value.slice(0, k).reduce((a, b) => a + b, 0)
  return reached ? (100 * counts.value[count.value]!) / reached : 0
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Stern–Gerlach: measuring a spin"
    lede="Silver atoms fly through magnets that sort them by spin. Each magnet only ever answers up or down along its own axis, and asking a new question wipes out the answer to the last one."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`An atomic beam through ${count} Stern–Gerlach magnet${count > 1 ? 's' : ''} at ${anglesDeg.join('°, ')}°, with the share of atoms stopped at each and passing through.`"
    />

    <template #readouts>
      <span>atoms <b>{{ total }}</b></span>
      <span>through all <b>{{ total ? `${throughShare.toFixed(1)}%` : '…' }}</b> (theory {{ (100 * theory[count]!).toFixed(1) }}%)</span>
      <span v-if="count > 1">last magnet passes <b>{{ total ? `${reachLast.toFixed(1)}%` : '…' }}</b> of what reaches it (cos² of half its turn: {{ (100 * Math.cos(((anglesDeg[count - 1]! - anglesDeg[count - 2]!) * Math.PI) / 360) ** 2).toFixed(1) }}%)</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.magnets" label="Magnets" :options="sternGerlachSpecs.magnets.options" :labels="magnetLabels" />
      <RangeControl v-model="p.a1" label="First magnet's axis" unit="°" :spec="sternGerlachSpecs.a1" />
      <RangeControl v-if="count > 1" v-model="p.a2" label="Second magnet's axis" unit="°" :spec="sternGerlachSpecs.a2" />
      <RangeControl v-if="count > 2" v-model="p.a3" label="Third magnet's axis" unit="°" :spec="sternGerlachSpecs.a3" />
      <RangeControl v-model="p.rate" label="Atoms per second" :spec="sternGerlachSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        In 1922 Otto Stern and Walther Gerlach sent silver atoms through a magnet whose field gets stronger towards one pole.
        A tiny magnet in that field feels a sideways force, so classically the beam should have smeared into a band. It split
        into exactly two spots: the electron spin of each atom is found either up or down along the field, nothing in between.
      </p>
      <p>
        Each magnet here is turned by an angle θ from vertical. It passes the atoms it finds spin-up along its axis and stops
        the rest. An atom leaving one magnet up along α comes out of the next one up along β with probability
      </p>
      <TexMath display expr="P = \left|\langle \beta\!\uparrow | \alpha\!\uparrow \rangle\right|^2 = \cos^2\frac{\beta - \alpha}{2} ," />
      <p>
        and afterwards it is simply up along β: the answer to the earlier question is gone. That is why z, then x, then z again
        lets spin-down atoms reappear after the first magnet removed them all, and why a spin can be turned right round by
        many small steps with hardly any loss. Note the half angle: turning a magnet by 180° asks the opposite question, so it
        passes none of the atoms the previous one passed.
      </p>
      <p>
        The oven is unpolarised, an even mixture, so the first magnet passes half the atoms whatever its angle. Each atom's
        fate is drawn from these probabilities at random; the tests check the half-angle rule, the collapse, the z–x–z
        sequence, the many-steps limit and the simulated proportions.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(300px, 30vw, 380px);
  display: block;
  border-radius: 8px;
}
</style>
