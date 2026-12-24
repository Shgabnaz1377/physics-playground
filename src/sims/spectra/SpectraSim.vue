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
import { band, cascade, level, NUCLEI, photonEV, seriesLimit, seriesName, wavelength } from '@/physics/spectra'
import { wavelengthRGB } from '@/physics/diffraction'
import { mulberry32 } from '@/lib/random'
import { spectraSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(spectraSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const strip = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())
const { ctx: sctx, size: ssize } = useCanvas2D(strip, () => invalidate())

const nuc = computed(() => NUCLEI.find((n) => n.id === p.atom)!)
/** Every line the atom can give off from the levels in play: upper, lower, wavelength. */
const lines = computed(() => {
  const out: { u: number; l: number; nm: number }[] = []
  for (let u = 2; u <= p.top; u++) for (let l = 1; l < u; l++) out.push({ u, l, nm: wavelength(u, l, nuc.value) })
  return out
})
const key = (u: number, l: number) => u * 100 + l
let counts = new Map<number, number>()
const photons = ref(0)
const last = ref<{ u: number; l: number } | null>(null)
let rnd = mulberry32(1)
let due = 0
/** The cascade on screen, and how far through it the animation is. */
let path: number[] = []
let phase = 0
const JUMP = 0.45

function restart() {
  counts = new Map()
  photons.value = 0
  last.value = null
  rnd = mulberry32(1)
  due = 0
  path = []
  phase = 0
  invalidate()
}

function excite() {
  const top = 2 + Math.floor(rnd() * (p.top - 1))
  const c = cascade(top, rnd)
  for (let i = 1; i < c.length; i++) {
    const k = key(c[i - 1]!, c[i]!)
    counts.set(k, (counts.get(k) ?? 0) + 1)
    photons.value++
  }
  return c
}

function step(dt: number) {
  due += dt * p.rate
  // Several atoms may light up in one frame; the latest is the one animated.
  while (due >= 1) {
    due -= 1
    const c = excite()
    if (!path.length || phase > path.length * JUMP) {
      path = c
      phase = 0
    }
  }
  phase += dt * Math.max(1, p.rate / 4)
  if (path.length && phase >= path.length * JUMP) {
    const i = path.length - 1
    last.value = i > 0 ? { u: path[i - 1]!, l: path[i]! } : last.value
  }
  // Report the jump being shown as soon as it happens.
  const shown = Math.floor(phase / JUMP)
  if (shown >= 1 && shown < path.length) last.value = { u: path[shown - 1]!, l: path[shown]! }
}

function lineColour(nm: number, alpha = 1): string {
  if (band(nm) !== 'visible') return colors.value.dark ? `rgba(170,175,190,${alpha})` : `rgba(90,96,110,${alpha})`
  const [r, g, b] = wavelengthRGB(nm)
  // Stretch each colour to full brightness so the dim violet lines still show.
  const m = Math.max(r, g, b, 0.05)
  return `rgba(${Math.round((r / m) * 255)}, ${Math.round((g / m) * 255)}, ${Math.round((b / m) * 255)}, ${alpha})`
}

function drawLevels() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const E1 = level(1, nuc.value)
  const top = 46
  const bottom = h - 22
  const Y = (E: number) => top + (E / E1) * (bottom - top)
  const x0 = 70
  const x1 = w - 16
  c.font = '11px system-ui, sans-serif'
  // Ionisation, at zero energy.
  c.strokeStyle = col.muted
  c.setLineDash([4, 4])
  c.beginPath()
  c.moveTo(x0, Y(0))
  c.lineTo(x1, Y(0))
  c.stroke()
  c.setLineDash([])
  c.fillStyle = col.muted
  c.textAlign = 'right'
  c.fillText('0 eV: the electron is free', x1, Y(0) - 5)
  for (let n = 1; n <= p.top; n++) {
    const y = Y(level(n, nuc.value))
    c.strokeStyle = col.fg
    c.lineWidth = n === 1 ? 2 : 1.2
    c.beginPath()
    c.moveTo(x0, y)
    c.lineTo(x1, y)
    c.stroke()
    c.fillStyle = col.fg
    c.textAlign = 'right'
    // Energies only where there is room beneath the level above.
    if (n <= 3 && (n === p.top || y - Y(level(n + 1, nuc.value)) >= 14)) {
      c.fillStyle = col.muted
      c.textAlign = 'right'
      c.fillText(`${level(n, nuc.value).toFixed(2)} eV`, x1, y - 4)
    }
  }
  // Name the levels from the top down, skipping any that would crowd the one above.
  c.fillStyle = col.fg
  c.textAlign = 'right'
  let labelled = -Infinity
  for (let n = p.top; n >= 1; n--) {
    const y = Y(level(n, nuc.value))
    if (y - labelled < 13 && n !== 1) continue
    c.fillText(`n = ${n}`, x0 - 8, y + 4)
    labelled = y
  }
  c.textAlign = 'left'
  c.font = '600 12px system-ui, sans-serif'
  c.fillText(`energy levels of ${nuc.value.label}`, 10, 16)
  // The jumps of the atom on screen: one arrow up (the kick), then the drops.
  if (!path.length) return
  const shown = Math.min(path.length - 1, Math.floor(phase / JUMP))
  const span = x1 - x0 - 120
  const xOf = (i: number) => x0 + 40 + (span * i) / Math.max(1, path.length)
  c.lineWidth = 2
  c.strokeStyle = col.muted
  c.setLineDash([3, 3])
  arrow(c, xOf(0) - 20, Y(level(1, nuc.value)), xOf(0) - 20, Y(level(path[0]!, nuc.value)))
  c.setLineDash([])
  for (let i = 1; i <= shown; i++) {
    const u = path[i - 1]!
    const l = path[i]!
    const nm = wavelength(u, l, nuc.value)
    c.strokeStyle = lineColour(nm)
    c.lineWidth = 3
    arrow(c, xOf(i), Y(level(u, nuc.value)), xOf(i), Y(level(l, nuc.value)))
    c.fillStyle = lineColour(nm)
    c.font = '11px system-ui, sans-serif'
    c.textAlign = 'left'
    c.fillText(`${nm < 1000 ? nm.toFixed(0) : (nm / 1000).toFixed(2) + ' µ'}${nm < 1000 ? ' nm' : 'm'}`, xOf(i) + 6, (Y(level(u, nuc.value)) + Y(level(l, nuc.value))) / 2)
  }
  // The electron.
  const now = path[shown]!
  c.fillStyle = col.accent
  c.beginPath()
  c.arc(xOf(shown), Y(level(now, nuc.value)), 6, 0, 2 * Math.PI)
  c.fill()
}

function arrow(c: CanvasRenderingContext2D, x: number, ya: number, xb: number, yb: number) {
  c.beginPath()
  c.moveTo(x, ya)
  c.lineTo(xb, yb)
  c.stroke()
  const d = Math.sign(yb - ya) || 1
  c.beginPath()
  c.moveTo(xb - 5, yb - 8 * d)
  c.lineTo(xb, yb)
  c.lineTo(xb + 5, yb - 8 * d)
  c.stroke()
}

let stripKey = ''
function drawStrip() {
  const c = sctx.value
  if (!c || ssize.width < 10) return
  const w = ssize.width
  const h = ssize.height
  const col = colors.value
  // The spectrum only changes when a photon arrives, so skip the frames in between.
  const k = `${photons.value},${w},${h},${ssize.dpr},${col.bg},${col.fg},${p.atom},${p.top}`
  if (k === stripKey) return
  stripKey = k
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  let max = 1
  for (const v of counts.values()) max = Math.max(max, v)
  const bright = (n: number) => (n ? 0.25 + (0.75 * Math.log(1 + n)) / Math.log(1 + max) : 0)
  c.font = '11px system-ui, sans-serif'
  // What the eye sees: the visible range, dark between the lines.
  const ml = 10
  const mr = 10
  const vTop = 22
  const vH = Math.max(40, h * 0.42)
  const VX = (nm: number) => ml + ((nm - 380) / 370) * (w - ml - mr)
  c.fillStyle = '#06080c'
  c.fillRect(ml, vTop, w - ml - mr, vH)
  for (const ln of lines.value) {
    const n = counts.get(key(ln.u, ln.l)) ?? 0
    if (!n || band(ln.nm) !== 'visible') continue
    c.fillStyle = lineColour(ln.nm, bright(n))
    c.fillRect(VX(ln.nm) - 1.5, vTop, 3, vH)
  }
  c.fillStyle = col.fg
  c.textAlign = 'left'
  c.fillText(w < 500 ? 'what the eye sees' : 'what the eye sees (380 to 750 nm)', ml, 14)
  c.fillStyle = col.muted
  for (const nm of [400, 500, 600, 700]) {
    c.textAlign = 'center'
    c.fillText(`${nm}`, VX(nm), vTop + vH + 13)
  }
  // Everything, ultraviolet to infrared, on a log scale.
  const fTop = vTop + vH + 38
  const fH = h - fTop - 22
  const lo = Math.log10(20)
  const hi = Math.log10(8000)
  const FX = (nm: number) => ml + ((Math.log10(nm) - lo) / (hi - lo)) * (w - ml - mr)
  c.fillStyle = col.dark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)'
  c.fillRect(ml, fTop, w - ml - mr, fH)
  // The visible window, marked with its rainbow.
  const g = c.createLinearGradient(FX(380), 0, FX(750), 0)
  for (let k = 0; k <= 8; k++) g.addColorStop(k / 8, lineColour(380 + (370 * k) / 8, 0.35))
  c.fillStyle = g
  c.fillRect(FX(380), fTop, FX(750) - FX(380), fH)
  for (const ln of lines.value) {
    const n = counts.get(key(ln.u, ln.l)) ?? 0
    if (!n || ln.nm < 20 || ln.nm > 8000) continue
    c.fillStyle = lineColour(ln.nm, bright(n))
    c.fillRect(FX(ln.nm) - 1, fTop, 2, fH)
  }
  // Series limits.
  c.strokeStyle = col.muted
  c.setLineDash([2, 3])
  for (let l = 1; l <= 4; l++) {
    const nm = seriesLimit(l, nuc.value)
    if (nm < 20 || nm > 8000) continue
    c.beginPath()
    c.moveTo(FX(nm), fTop - 4)
    c.lineTo(FX(nm), fTop + fH)
    c.stroke()
  }
  c.setLineDash([])
  c.fillStyle = col.fg
  c.textAlign = 'left'
  c.fillText(w < 500 ? 'ultraviolet to infrared (log scale)' : 'the whole spectrum, ultraviolet to infrared (log scale); dotted: series limits', ml, fTop - 8)
  c.fillStyle = col.muted
  for (const nm of w < 500 ? [50, 200, 1000, 5000] : [50, 100, 200, 500, 1000, 2000, 5000]) {
    c.textAlign = 'center'
    c.fillText(nm >= 1000 ? `${nm / 1000} µm` : `${nm} nm`, FX(nm), fTop + fH + 14)
  }
}

function draw() {
  drawLevels()
  drawStrip()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.atom, p.top], restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const atomLabels = { H: 'Hydrogen', D: 'Deuterium (heavy hydrogen)', He: 'Ionised helium He⁺', Li: 'Lithium Li²⁺' }
const lastLine = computed(() => {
  if (!last.value) return null
  const nm = wavelength(last.value.u, last.value.l, nuc.value)
  return { ...last.value, nm, eV: photonEV(nm), series: seriesName(last.value.l), band: band(nm) }
})
const visibleCount = computed(() => lines.value.filter((l) => band(l.nm) === 'visible').length)
/** The visible lines that have shown up so far, red first. */
const seen = computed(() => {
  void photons.value
  return lines.value
    .filter((l) => band(l.nm) === 'visible' && counts.has(key(l.u, l.l)))
    .sort((a, b) => b.nm - a.nm)
    .map((l) => l.nm.toFixed(1))
})
const fmtNm = (nm: number) => (nm < 1000 ? `${nm.toFixed(1)} nm` : `${(nm / 1000).toFixed(3)} µm`)
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Atomic spectra: the lines of hydrogen"
    lede="Kick atoms up the energy ladder and watch them fall back down. Each jump gives off a photon of one exact colour, and together they paint the atom's fingerprint: a few sharp lines."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`Energy levels of ${nuc.label} up to n = ${p.top}, with an electron falling down them.`"
    />
    <canvas ref="strip" class="strip" role="img" :aria-label="`The spectrum built up so far: ${visibleCount} lines can fall in the visible.`" />

    <template #readouts>
      <span v-if="lastLine">jump <b>{{ lastLine.u }} → {{ lastLine.l }}</b>: {{ fmtNm(lastLine.nm) }}, {{ lastLine.eV.toFixed(2) }} eV, {{ lastLine.series }} series ({{ lastLine.band }})</span>
      <span v-else>waiting for the first atom</span>
      <span>photons <b>{{ photons }}</b></span>
      <span>visible lines seen: <b>{{ seen.length ? seen.join(', ') + ' nm' : 'none yet' }}</b></span>
      <span>{{ lines.length }} possible lines, <b>{{ visibleCount }}</b> visible</span>
      <span>Balmer series limit <b>{{ fmtNm(seriesLimit(2, nuc)) }}</b></span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.atom" label="Atom" :options="spectraSpecs.atom.options" :labels="atomLabels" />
      <RangeControl v-model="p.top" label="Highest level reached" :spec="spectraSpecs.top" />
      <RangeControl v-model="p.rate" label="Atoms excited per second" :spec="spectraSpecs.rate" />
    </template>

    <template #explainer>
      <p>
        An electron bound to a nucleus can only have certain energies. For one electron round a nucleus of charge Ze,
        Bohr's model, and the full Schrödinger equation, give
      </p>
      <TexMath display expr="E_n = -\frac{13.6\ \text{eV}\; Z^2}{n^2}, \qquad n = 1, 2, 3, \dots" />
      <p>
        Here the atoms are kicked up to a level at random, as in a discharge tube, and fall back step by step. Each step
        gives off a photon carrying exactly the energy difference, so its wavelength is fixed by Rydberg's formula:
      </p>
      <TexMath display expr="\frac{1}{\lambda} = R\, Z^2 \left(\frac{1}{m^2} - \frac{1}{n^2}\right) ." />
      <p>
        Jumps to the same lower level form a series. Down to n = 1 (Lyman) the photons are ultraviolet; down to n = 2
        (Balmer) four of them are visible, the red, blue-green and violet light of a hydrogen lamp or a glowing nebula;
        down to n = 3 (Paschen) and beyond they are infrared. Each series crowds towards a limit, the jump from far away.
      </p>
      <p>
        R depends slightly on the nucleus, because the nucleus recoils: R = R∞ / (1 + mₑ/M). Deuterium's lines sit 0.18 nm
        bluer than hydrogen's, which is how Harold Urey found deuterium in 1931. Ionised helium has Z = 2, so every level is four
        times deeper; its even-numbered levels repeat hydrogen's lines almost exactly.
      </p>
      <p>
        Real atoms favour some downward jumps over others; here each lower level is picked with equal odds, so the brightness
        of the lines is only a rough guide. The wavelengths are exact (in vacuum). The tests check the measured hydrogen lines,
        the 13.6 eV ground state, the Z² scaling, the deuterium shift and the cascades.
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
.strip {
  width: 100%;
  height: 210px;
  display: block;
  margin-top: 12px;
  border-radius: 8px;
}
</style>
