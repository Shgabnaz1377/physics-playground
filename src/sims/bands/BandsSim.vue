<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import TexMath from '@/components/TexMath.vue'
import LinePlot, { type PlotSeries } from '@/components/LinePlot.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { bandEnergy, bands, blochD, blochWave, fermi, nearlyFreeGap, type Band, type Lattice } from '@/physics/bands'
import { bandsSpecs } from './params'
import { experiments } from './experiments'

/** Top of the energy window shown. */
const EMAX = 30
/** Bottom of the energy window, a little below zero to leave room for the wave. */
const EMIN = -2
/** Lattice cells drawn in real space. */
const CELLS = 6
const WAVE_N = 600
const K_N = 64
const D_N = 360

const { values: p, resetParams } = useUrlParams(bandsSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const lattice = computed<Lattice>(() => ({ V0: p.V0, b: p.b }))
const bandList = computed<Band[]>(() => bands(lattice.value, EMAX))
/** E(k) on k = 0…π for each band. */
const curves = computed(() =>
  bandList.value.map((b) => Float64Array.from({ length: K_N + 1 }, (_, i) => bandEnergy(lattice.value, b, (i / K_N) * Math.PI))),
)
/** Bands far enough up to hold every electron, even above the window shown. */
const fermiBands = computed(() => {
  const need = Math.ceil(p.electrons / 2) + 1
  let top = EMAX
  let bs = bandList.value
  while (bs.length < need && top < 1e5) {
    top *= 2
    bs = bands(lattice.value, top)
  }
  return bs
})
const fermiInfo = computed(() => fermi(lattice.value, fermiBands.value, p.electrons))
const wave = computed(() => blochWave(lattice.value, p.E, CELLS, WAVE_N))
/** Which band (1-based) the chosen energy is in, or 0 in a gap. */
const bandOfE = computed(() => {
  const i = bandList.value.findIndex((b) => p.E >= b.lo && p.E <= b.hi)
  return i + 1
})
const gaps = computed(() => {
  const out: { lo: number; hi: number; n: number }[] = []
  const bs = bandList.value
  // Below the lowest band nothing is allowed either.
  if (bs[0] && bs[0].lo > 1e-6) out.push({ lo: 0, hi: bs[0].lo, n: 0 })
  for (let i = 0; i + 1 < bs.length; i++) {
    const g = bs[i + 1]!.lo - bs[i]!.hi
    if (g > 1e-6) out.push({ lo: bs[i]!.hi, hi: bs[i + 1]!.lo, n: i + 1 })
  }
  return out
})

let phase = 0
function step(dt: number) {
  phase += dt * 2.5
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const wide = w > h * 1.2
  const pad = 26
  // Real space on the left (or top), the band diagram on the right (or below).
  const rs = wide ? { x: pad + 6, y: 20, w: w * 0.58 - pad - 6, h: h - 20 - pad } : { x: pad + 6, y: 20, w: w - pad - 14, h: h * 0.5 - 30 }
  const bd = wide ? { x: w * 0.58 + 26, y: 20, w: w * 0.42 - 34, h: h - 20 - pad } : { x: pad + 6, y: h * 0.5 + 20, w: w - pad - 14, h: h * 0.5 - 20 - pad }
  const Y = (box: typeof rs, E: number) => box.y + box.h - ((E - EMIN) / (EMAX - EMIN)) * box.h

  c.font = '12px system-ui, sans-serif'
  // Gaps, shaded across both panels.
  c.fillStyle = col.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'
  for (const g of gaps.value)
    for (const box of [rs, bd]) {
      const y1 = Y(box, Math.min(EMAX, g.hi))
      const y0 = Y(box, g.lo)
      if (g.lo < EMAX) c.fillRect(box.x, y1, box.w, y0 - y1)
    }

  // --- Real space: the potential and the wave at the chosen energy.
  const cellW = rs.w / CELLS
  c.fillStyle = col.dark ? 'rgba(160,170,190,0.28)' : 'rgba(80,90,110,0.22)'
  const top = Y(rs, Math.min(p.V0, EMAX))
  for (let n = 0; n < CELLS; n++) {
    const x = rs.x + (n + 1 - p.b) * cellW
    c.fillRect(x, top, p.b * cellW, rs.y + rs.h - top)
  }
  if (p.V0 > EMAX) {
    c.fillStyle = col.muted
    c.textAlign = 'center'
    c.textBaseline = 'top'
    c.fillText(`barriers V₀ = ${p.V0}`, rs.x + rs.w / 2, rs.y + 2)
  }
  const yE = Y(rs, p.E)
  c.strokeStyle = col.accent
  c.setLineDash([5, 4])
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(rs.x, yE)
  c.lineTo(rs.x + rs.w, yE)
  c.stroke()
  c.setLineDash([])
  const wv = wave.value
  const amp = Math.min(rs.h * 0.1, 44)
  const cr = Math.cos(phase)
  const ci = Math.sin(phase)
  c.save()
  c.beginPath()
  c.rect(rs.x, rs.y, rs.w, rs.h)
  c.clip()
  // |ψ|² as a faint fill, Re(ψ e^{−iωt}) as a line.
  c.fillStyle = col.series[1] + '40'
  c.beginPath()
  c.moveTo(rs.x, yE)
  for (let j = 0; j < WAVE_N; j++) {
    const m2 = wv.re[j]! ** 2 + wv.im[j]! ** 2
    c.lineTo(rs.x + (j / (WAVE_N - 1)) * rs.w, yE - m2 * amp)
  }
  c.lineTo(rs.x + rs.w, yE)
  c.fill()
  c.strokeStyle = col.series[0]
  c.lineWidth = 2
  c.beginPath()
  for (let j = 0; j < WAVE_N; j++) {
    const v = wv.re[j]! * cr + wv.im[j]! * ci
    const x = rs.x + (j / (WAVE_N - 1)) * rs.w
    if (j === 0) c.moveTo(x, yE - v * amp)
    else c.lineTo(x, yE - v * amp)
  }
  c.stroke()
  c.restore()
  c.fillStyle = col.muted
  c.textAlign = 'left'
  c.textBaseline = 'bottom'
  c.fillText('the crystal, and the wave at energy E', rs.x, rs.y - 4)

  // --- Band diagram E(k), with the free-electron parabola folded in.
  const X = (k: number) => bd.x + bd.w / 2 + (k / Math.PI) * (bd.w / 2)
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.strokeRect(bd.x + 0.5, bd.y + 0.5, bd.w - 1, bd.h - 1)
  c.setLineDash([3, 4])
  c.strokeStyle = col.muted
  for (let n = -3; n <= 3; n++) {
    c.beginPath()
    let started = false
    for (let i = 0; i <= 80; i++) {
      const k = -Math.PI + (i / 80) * 2 * Math.PI
      const E = (k + 2 * Math.PI * n) ** 2 / 2
      if (E > EMAX) {
        started = false
        continue
      }
      if (!started) c.moveTo(X(k), Y(bd, E))
      else c.lineTo(X(k), Y(bd, E))
      started = true
    }
    c.stroke()
  }
  c.setLineDash([])
  const F = fermiInfo.value
  curves.value.forEach((cv, n) => {
    for (const filled of [false, true]) {
      c.strokeStyle = filled ? col.accent : col.fg
      c.lineWidth = filled ? 3.5 : 1.8
      c.beginPath()
      let started = false
      for (let i = -K_N; i <= K_N; i++) {
        const E = cv[Math.abs(i)]!
        const on = !filled || (Number.isFinite(F.E) && E <= F.E + 1e-9 && E <= EMAX)
        if (!on || E >= EMAX - 1e-6) {
          started = false
          continue
        }
        const x = X((i / K_N) * Math.PI)
        if (!started) c.moveTo(x, Y(bd, E))
        else c.lineTo(x, Y(bd, E))
        started = true
      }
      c.stroke()
    }
    void n
  })
  if (Number.isFinite(F.E) && F.E < EMAX) {
    c.strokeStyle = col.accent
    c.setLineDash([2, 3])
    c.beginPath()
    c.moveTo(bd.x, Y(bd, F.E))
    c.lineTo(bd.x + bd.w, Y(bd, F.E))
    c.stroke()
    c.setLineDash([])
    c.fillStyle = col.accent
    c.textAlign = 'right'
    c.textBaseline = 'bottom'
    c.fillText('Fermi level', bd.x + bd.w - 4, Y(bd, F.E) - 2)
  }
  // The chosen energy and its crystal momenta ±k.
  const yb = Y(bd, p.E)
  c.strokeStyle = col.series[0]
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(bd.x, yb)
  c.lineTo(bd.x + bd.w, yb)
  c.stroke()
  if (Number.isFinite(wv.k)) {
    c.fillStyle = col.series[0]
    for (const s of [-1, 1]) {
      c.beginPath()
      c.arc(X(s * wv.k), yb, 5, 0, 2 * Math.PI)
      c.fill()
    }
  }
  c.fillStyle = col.muted
  c.textAlign = 'center'
  c.textBaseline = 'top'
  for (const [k, t] of [
    [-Math.PI, '−π/a'],
    [0, '0'],
    [Math.PI, 'π/a'],
  ] as const)
    c.fillText(t, Math.min(bd.x + bd.w - 14, Math.max(bd.x + 14, X(k))), bd.y + bd.h + 4)
  c.textAlign = 'left'
  c.textBaseline = 'bottom'
  c.fillText('bands E(k); dashed: free electron', bd.x, bd.y - 4)
  c.save()
  c.translate(rs.x - 14, rs.y + rs.h / 2)
  c.rotate(-Math.PI / 2)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('energy →', 0, 0)
  c.restore()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.V0, p.b, p.E, p.electrons], () => invalidate())

let dragging = false
function pick(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  const w = rect.width
  const h = rect.height
  const wide = w > h * 1.2
  const y = e.clientY - rect.top
  // Both panels share the energy axis; work out which one was hit.
  const lower = !wide && y > h * 0.5
  const y0 = lower ? h * 0.5 + 20 : 20
  const hh = wide ? h - 46 : lower ? h * 0.5 - 46 : h * 0.5 - 30
  const E = EMIN + ((y0 + hh - y) / hh) * (EMAX - EMIN)
  const spec = bandsSpecs.E
  p.E = Math.round(Math.min(spec.max, Math.max(spec.min, E)) / spec.step) * spec.step
}
function onDown(e: PointerEvent) {
  dragging = true
  ;(e.target as Element).setPointerCapture?.(e.pointerId)
  pick(e)
}
function onMove(e: PointerEvent) {
  if (dragging) pick(e)
}
function onUp() {
  dragging = false
}

function reset() {
  resetParams()
  invalidate()
}

/** The Kronig–Penney function D(E) = ½ tr M: allowed where it lies between the lines. */
const dCurve = computed(() => Float64Array.from({ length: D_N }, (_, i) => Math.max(-3, Math.min(3, blochD(lattice.value, ((i + 0.5) / D_N) * EMAX)))))
const dVersion = ref(0)
watch(dCurve, () => dVersion.value++)
const dSeries = computed<PlotSeries[]>(() => [{ label: 'D(E) = ½ tr M, clipped to ±3', color: 0, length: D_N, at: (i) => dCurve.value[i]! }])
const dRefs = [
  { y: 1, label: '+1' },
  { y: -1, label: '−1' },
]

const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '–')
const firstGap = computed(() => gaps.value.find((g) => g.n === 1))
const nfe = computed(() => nearlyFreeGap(lattice.value, 1))
</script>

<template>
  <SimLayout
    v-model:running="running"
    keyboard-pointer
    :experiments="experiments"
    title="Electrons in a crystal: energy bands"
    lede="An electron in a perfectly repeating crystal can travel forever at some energies and not at all at others. The allowed energies form bands, and where the last electron sits in them decides whether the crystal is a metal or an insulator."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main bands"
      role="img"
      :aria-label="`Band diagram with ${bandList.length} bands below energy ${EMAX}; the chosen energy ${p.E.toFixed(2)} is ${bandOfE ? 'in band ' + bandOfE : 'in a gap'}.`"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
    <LinePlot :series="dSeries" :version="dVersion" :title="`D(E) for E from 0 to ${EMAX}: waves travel where |D| ≤ 1`" :y-min="-3" :y-max="3" :ref-lines="dRefs" :height="110" />

    <template #readouts>
      <span v-if="bandOfE">E = <b>{{ p.E.toFixed(2) }}</b>: in band {{ bandOfE }}, crystal momentum k = <b>{{ fmt(wave.k / Math.PI) }} π/a</b></span>
      <span v-else>E = <b>{{ p.E.toFixed(2) }}</b>: in a gap, no travelling wave; it shrinks <b>×{{ fmt(wave.decay, 3) }}</b> per cell</span>
      <span v-if="firstGap">first gap <b>{{ fmt(firstGap.hi - firstGap.lo) }}</b> (weak-barrier estimate {{ fmt(nfe) }})</span>
      <span v-else>no gaps</span>
      <span v-if="fermiInfo.metal">{{ p.electrons }} electron{{ p.electrons === 1 ? '' : 's' }} per cell: <b>metal</b>, Fermi level {{ fmt(fermiInfo.E) }} inside band
        {{ fermiInfo.band + 1 }}</span>
      <span v-else>{{ p.electrons }} electrons per cell: <b>insulator</b>, {{ fermiInfo.band + 1 }} full band{{ fermiInfo.band ? 's' : '' }}, gap
        {{ fmt(fermiInfo.gap) }} above</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.V0" label="Barrier height V₀" :spec="bandsSpecs.V0" />
      <RangeControl v-model="p.b" label="Barrier width" unit="a" :spec="bandsSpecs.b" />
      <RangeControl v-model="p.E" label="Electron energy E (or drag on the picture)" :spec="bandsSpecs.E" />
      <RangeControl v-model="p.electrons" label="Electrons per cell" :spec="bandsSpecs.electrons" />
    </template>

    <template #explainer>
      <p>
        The Kronig–Penney model (1931) is the simplest crystal: a row of square barriers of height
        <TexMath expr="V_0" />, repeating every <TexMath expr="a" />. Units are <TexMath expr="\hbar = m = a = 1" />, so a
        free electron has <TexMath expr="E = k^2/2" />. Across one cell the pair <TexMath expr="(\psi, \psi')" /> is
        multiplied by a 2 × 2 transfer matrix <TexMath expr="M(E)" /> with determinant 1. Bloch's theorem says a wave
        in a crystal only picks up a phase from one cell to the next, <TexMath expr="\psi(x + a) = e^{ika}\psi(x)" />,
        and that is possible exactly when
      </p>
      <TexMath display expr="D(E) = \tfrac12 \operatorname{tr} M(E) = \cos ka" />
      <p>
        has a real solution <TexMath expr="k" />, that is, when <TexMath expr="|D| \le 1" />. Those energies are the bands.
        Where <TexMath expr="|D| > 1" /> the eigenvalues of <TexMath expr="M" /> are real, and every solution grows or
        shrinks by the same factor per cell: a gap, where an electron sent in is reflected.
      </p>
      <p>
        Weak barriers only matter near <TexMath expr="k = \pm\pi/a" />, where waves reflected by every cell add in step
        (Bragg reflection); the gap there is close to <TexMath expr="2|V_n|" />, twice the Fourier component of the
        potential. Tall barriers trap the electron in each well, and the lowest band narrows to the bound-state energy
        of a single well: tight binding.
      </p>
      <p>
        Each band holds two electrons per cell, one of each spin. With an even number the bands are full or empty, the
        Fermi level sits at the top of a gap, and the crystal is an insulator; with an odd number a band is half full,
        and the electrons at the Fermi level can be pushed into empty states at no cost: a metal. The tests check that
        <TexMath expr="\det M = 1" />, the free-electron limit, the weak-barrier gaps, the narrowing to a single well's
        bound state, the Bloch phase from cell to cell, the decay inside a gap, and the metal–insulator rule.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.bands {
  aspect-ratio: 16 / 8;
  max-height: 540px;
  touch-action: none;
  cursor: ns-resize;
}
@media (max-width: 600px) {
  .bands {
    aspect-ratio: 3 / 4;
  }
}
</style>
