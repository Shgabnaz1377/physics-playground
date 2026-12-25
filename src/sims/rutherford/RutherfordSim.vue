<script setup lang="ts">
import { fillTextCentredInside } from '@/lib/canvasText'
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import {
  advance,
  asymptotes,
  closestApproach,
  deflection,
  fractionBetween,
  launchVelocity,
  nuclearRadius,
  type Alpha,
} from '@/physics/rutherford'
import { mulberry32 } from '@/lib/random'
import { rutherfordSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(rutherfordSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const histCanvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: hctx, size: hsize } = useCanvas2D(histCanvas, () => invalidate())

/** Half-width of the view, the beam's radius and the pudding's radius, in fm. */
const L = 300
const BEAM = 120
const PUDDING = 200
/** Simulated fm travelled per second of wall time at the alpha's speed. */
const SPEED = 260
const BINS = 36

const d = computed(() => closestApproach(2, p.Z, p.E))
const rnd = mulberry32(7)

interface Flying extends Alpha {
  inAngle: number
  trail: Float32Array
  n: number
}
let flying: Flying[] = []
const counts = new Float64Array(BINS)
const fired = ref(0)
const back = ref(0)
let owed = 0

function clear() {
  flying = []
  counts.fill(0)
  fired.value = 0
  back.value = 0
  invalidate()
}

function launch() {
  // A uniform round beam: the impact parameter is R√u, shown in the plane of its orbit.
  const b = BEAM * Math.sqrt(rnd()) * (rnd() < 0.5 ? -1 : 1)
  const x = -L * 1.15
  // Start on the true orbit of an alpha that came from infinity along +x at speed 1.
  const [vx, vy] = launchVelocity(x, b, d.value)
  const a: Flying = { x, y: b, vx, vy, inAngle: 0, trail: new Float32Array(240), n: 0 }
  a.inAngle = asymptotes(a, d.value).in
  flying.push(a)
}

function step(dt: number) {
  owed += p.rate * dt
  while (owed >= 1) {
    owed -= 1
    launch()
  }
  const T = SPEED * dt
  const keep: Flying[] = []
  for (const a of flying) {
    advance(a, p.model, d.value, PUDDING, T, 4)
    if (a.n < a.trail.length / 2) a.n++
    else a.trail.copyWithin(0, 2)
    a.trail[2 * a.n - 2] = a.x
    a.trail[2 * a.n - 1] = a.y
    const r = Math.hypot(a.x, a.y)
    if (r > L * 1.3 && a.x * a.vx + a.y * a.vy > 0) {
      const t = deflection(a, d.value, a.inAngle)
      counts[Math.min(BINS - 1, Math.floor((t / Math.PI) * BINS))]! += 1
      fired.value++
      if (t > Math.PI / 2) back.value++
    } else keep.push(a)
  }
  flying = keep
}

function draw() {
  drawView()
  drawHist()
}

function drawView() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const s = Math.min(w / (2 * L), h / (1.5 * L))
  const X = (x: number) => w / 2 + x * s
  const Y = (y: number) => h / 2 - y * s
  // The beam's width, and the atom's charge.
  c.fillStyle = col.grid
  c.globalAlpha = 0.5
  c.fillRect(0, Y(BEAM), X(-L * 0.75), 2 * BEAM * s)
  c.globalAlpha = 1
  if (p.model === 'pudding') {
    const g = c.createRadialGradient(X(0), Y(0), 0, X(0), Y(0), PUDDING * s)
    g.addColorStop(0, 'rgba(229, 115, 115, 0.35)')
    g.addColorStop(1, 'rgba(229, 115, 115, 0.12)')
    c.fillStyle = g
    c.beginPath()
    c.arc(X(0), Y(0), PUDDING * s, 0, 2 * Math.PI)
    c.fill()
  } else {
    // The head-on turning circle: no alpha gets closer than d.
    c.strokeStyle = col.muted
    c.setLineDash([4, 4])
    c.beginPath()
    c.arc(X(0), Y(0), d.value * s, 0, 2 * Math.PI)
    c.stroke()
    c.setLineDash([])
    c.fillStyle = '#e57373'
    c.beginPath()
    c.arc(X(0), Y(0), Math.max(3, nuclearRadius(p.Z) * s), 0, 2 * Math.PI)
    c.fill()
  }
  c.lineWidth = 1.2
  c.strokeStyle = col.accent
  c.globalAlpha = 0.55
  for (const a of flying) {
    c.beginPath()
    for (let i = 0; i < a.n; i++) (i ? c.lineTo : c.moveTo).call(c, X(a.trail[2 * i]!), Y(a.trail[2 * i + 1]!))
    c.stroke()
  }
  c.globalAlpha = 1
  c.fillStyle = col.fg
  for (const a of flying) c.fillRect(X(a.x) - 1.5, Y(a.y) - 1.5, 3, 3)
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'left'
  c.fillText('alpha beam →', 8, Y(BEAM) - 6)
  c.textAlign = 'right'
  c.fillText(`${2 * L} fm across`, w - 8, h - 8)
  if (p.model === 'nucleus') c.fillText(`closest approach ${d.value.toFixed(1)} fm`, w - 8, 16)
}

function drawHist() {
  const c = hctx.value
  if (!c || hsize.width < 10) return
  const w = hsize.width
  const h = hsize.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const ml = 44
  const mr = 10
  const mt = 22
  const mb = 30
  const pw = w - ml - mr
  const ph = h - mt - mb
  // Log scale from 1 count up past the largest bin.
  const top = Math.max(1, Math.ceil(Math.log10(Math.max(10, fired.value))))
  const Y = (n: number) => mt + ph - (Math.log10(Math.max(n, 1)) / top) * ph
  const X = (t: number) => ml + (t / 180) * pw
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'right'
  for (let k = 0; k <= top; k++) {
    const y = mt + ph - (k / top) * ph
    c.beginPath()
    c.moveTo(ml, y)
    c.lineTo(w - mr, y)
    c.stroke()
    c.fillText(k === 0 ? '1' : `10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[k]}`, ml - 6, y + 4)
  }
  c.textAlign = 'center'
  for (let t = 0; t <= 180; t += 30) fillTextCentredInside(c, `${t}°`, X(t), h - mb + 16, w)
  // Counts.
  c.fillStyle = col.accent
  c.globalAlpha = 0.75
  for (let i = 0; i < BINS; i++) {
    const n = counts[i]!
    if (n < 1) continue
    const y = Y(n)
    c.fillRect(X((i / BINS) * 180) + 1, y, pw / BINS - 2, mt + ph - y)
  }
  c.globalAlpha = 1
  // Rutherford's prediction for this many alphas.
  if (fired.value > 0) {
    c.strokeStyle = col.series[1]!
    c.lineWidth = 2
    if (p.model === 'pudding') c.setLineDash([5, 4])
    c.beginPath()
    let started = false
    for (let i = 0; i < BINS; i++) {
      const e = fired.value * fractionBetween(d.value, BEAM, (i / BINS) * Math.PI, ((i + 1) / BINS) * Math.PI)
      const x = X(((i + 0.5) / BINS) * 180)
      if (e < 0.5) {
        started = false
        continue
      }
      if (started) c.lineTo(x, Y(e))
      else c.moveTo(x, Y(e))
      started = true
    }
    c.stroke()
    c.setLineDash([])
  }
  const narrow = w < 560
  c.textAlign = 'left'
  c.fillStyle = col.fg
  c.fillText(narrow ? 'alphas per 5° (log scale)' : 'alphas per 5° of scattering angle (log scale)', ml, 14)
  c.textAlign = 'right'
  c.fillStyle = col.series[1]!
  const key = p.model === 'pudding' ? 'a point nucleus' : 'Rutherford'
  c.fillText(narrow ? `${p.model === 'pudding' ? '- -' : '—'} ${key}` : p.model === 'pudding' ? '- - what a point nucleus would give' : '— Rutherford: 1/sin⁴(θ/2)', w - mr, 14)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.Z, p.E, p.model], clear)

function reset() {
  resetParams()
  clear()
}

const backShare = computed(() => (fired.value ? (100 * back.value) / fired.value : 0))
const predicted = computed(() => 100 * fractionBetween(d.value, BEAM, Math.PI / 2, Math.PI))
const inside = computed(() => d.value < nuclearRadius(p.Z) + 1.7)
function pct(x: number) {
  if (x === 0) return '0'
  return x >= 1 ? x.toFixed(1) : x >= 0.01 ? x.toFixed(2) : x.toExponential(0)
}
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Rutherford scattering: finding the nucleus"
    lede="Fire alpha particles at a gold atom. If its charge is packed into a tiny nucleus, a few bounce straight back; if it is spread through the atom, none do."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`Alpha particles at ${p.E} MeV scattering off ${p.model === 'nucleus' ? 'a point nucleus' : 'a spread-out charge'} of charge ${p.Z}.`"
    />
    <canvas
      ref="histCanvas"
      class="hist"
      role="img"
      :aria-label="`Histogram of scattering angles for ${fired} alphas, ${back} turned back by more than 90 degrees.`"
    />

    <template #readouts>
      <span>alphas counted <b>{{ fired }}</b></span>
      <span>turned back past 90° <b>{{ back }}</b> ({{ pct(backShare) }}%)</span>
      <span>a point nucleus predicts <b>{{ pct(predicted) }}%</b></span>
      <span>head-on closest approach <b>{{ d.toFixed(1) }} fm</b></span>
      <span v-if="inside" class="warn">the alpha reaches the nucleus: Rutherford's law fails here</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.Z" label="Nuclear charge, Z" :spec="rutherfordSpecs.Z" />
      <RangeControl v-model="p.E" label="Alpha energy" unit="MeV" :spec="rutherfordSpecs.E" />
      <ChoiceControl
        v-model="p.model"
        label="Atom"
        :options="rutherfordSpecs.model.options"
        :labels="{ nucleus: 'Tiny nucleus', pudding: 'Plum pudding' }"
      />
      <RangeControl v-model="p.rate" label="Alphas per second" :spec="rutherfordSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        In 1909 Hans Geiger and Ernest Marsden fired alpha particles from radium at gold foil a few hundred atoms thick. J. J.
        Thomson's picture of the atom, a ball of positive charge with electrons dotted through it, predicted gentle nudges of
        a degree or so. Instead about one alpha in eight thousand came back. Rutherford said it was like firing a 15-inch shell
        at tissue paper and having it come back and hit you, and in 1911 he worked out why: the positive charge must sit in
        a nucleus thousands of times smaller than the atom.
      </p>
      <p>
        A point charge repels the alpha onto a hyperbola. Its turning angle θ depends only on the impact parameter b, how far
        off-centre it was aimed, and on d, the distance at which a head-on alpha stops and turns back:
      </p>
      <TexMath display expr="\tan\frac{\theta}{2} = \frac{d}{2b}, \qquad d = \frac{2Ze^2}{4\pi\varepsilon_0 E}, \qquad \frac{d\sigma}{d\Omega} = \left(\frac{d}{4}\right)^2 \frac{1}{\sin^4(\theta/2)} ." />
      <p>
        An alpha aimed within d/2 of the centre is turned back past 90°, so the share bouncing back is the area of that small
        disc over the beam's. Here every alpha is integrated through the field, and its final angle is read off the conserved
        Laplace–Runge–Lenz vector once it leaves the view. The histogram fills along Rutherford's curve, over five
        powers of ten. In the plum pudding the same charge fills a ball 200 fm across (a real atom is a thousand times
        bigger, which makes the nudges smaller still), and the force inside falls to zero at the centre: nothing comes back.
      </p>
      <p>
        At high enough energy, or for light nuclei, the alpha gets close enough to touch the nucleus and the strong force
        takes over. The deviation from Rutherford's law there gave the first measurements of nuclear size.
      </p>
      <p>
        The tests check that integrated orbits match tan(θ/2) = d/2b while conserving energy, that the Runge–Lenz vector
        predicts the exit angle mid-flight, that the beam fractions integrate the cross-section, and that the pudding never
        turns an alpha back.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(320px, 36vw, 460px);
  display: block;
  border-radius: 8px;
}
.hist {
  width: 100%;
  height: 200px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
.warn {
  color: var(--danger);
}
@media (max-width: 640px) {
  .stage {
    height: 300px;
  }
}
</style>
