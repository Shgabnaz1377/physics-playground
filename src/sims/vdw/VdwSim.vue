<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ToggleControl from '@/components/ToggleControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors } from '@/composables/useTheme'
import { liquidFraction, maxwell, phaseCurves, pressure, type Coexistence } from '@/physics/vdw'
import { mulberry32 } from '@/lib/random'
import { vdwSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(vdwSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const { binodal, spinodal } = phaseCurves(0.55, 70)
const V0 = 0.4
const V1 = 8
const P0 = -0.45
const P1 = 2

/** Isotherms sampled once each: the van der Waals curve and its Maxwell line. */
interface Iso {
  t: number
  c: Coexistence | null
  v: number[]
  p: number[]
}
const isoCache = new Map<number, Iso>()
function iso(t: number): Iso {
  let r = isoCache.get(t)
  if (!r) {
    const v: number[] = []
    const pp: number[] = []
    for (let i = 0; i <= 240; i++) {
      const vv = Math.exp(Math.log(V0 + 0.02) + ((Math.log(V1) - Math.log(V0 + 0.02)) * i) / 240)
      v.push(vv)
      pp.push(pressure(vv, t))
    }
    r = { t, c: maxwell(t), v, p: pp }
    if (isoCache.size > 64) isoCache.clear()
    isoCache.set(t, r)
  }
  return r
}

const coex = computed(() => maxwell(p.t))
const vNow = ref(p.v)
let clock = 0
const eqP = (v: number, t: number, c: Coexistence | null) => (c && v > c.vl && v < c.vg ? c.p : pressure(v, t))
const pNow = computed(() => eqP(vNow.value, p.t, coex.value))
const xLiquid = computed(() => liquidFraction(vNow.value, p.t))

// Molecules in the cylinder: positions within their phase's region, in [0, 1]².
const N = 110
const rnd = mulberry32(7)
const mol = Array.from({ length: N }, () => ({ u: rnd(), w: rnd(), du: rnd() - 0.5, dw: rnd() - 0.5 }))

function step(dt: number) {
  clock += dt
  if (p.sweep) {
    const a = 0.5 + 0.5 * Math.cos((2 * Math.PI * clock) / 18)
    vNow.value = Math.exp(Math.log(0.5) + (Math.log(5.5) - Math.log(0.5)) * a)
  }
  const speed = 0.9 * Math.sqrt(p.t)
  for (const m of mol) {
    m.du += (rnd() - 0.5) * 2 * dt
    m.dw += (rnd() - 0.5) * 2 * dt
    const n = Math.hypot(m.du, m.dw) || 1
    m.du /= n
    m.dw /= n
    m.u += m.du * speed * dt
    m.w += m.dw * speed * dt
    if (m.u < 0 || m.u > 1) {
      m.du = -m.du
      m.u = Math.min(1, Math.max(0, m.u))
    }
    if (m.w < 0 || m.w > 1) {
      m.dw = -m.dw
      m.w = Math.min(1, Math.max(0, m.w))
    }
  }
}

function axes(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const col = colors.value
  c.strokeStyle = col.muted
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x0, y0)
  c.lineTo(x0, y1)
  c.lineTo(x1, y1)
  c.stroke()
}

function drawPV(c: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
  const col = colors.value
  const L = 44
  const B = 32
  const T = 14
  const Rm = 10
  const lv0 = Math.log(V0)
  const lv1 = Math.log(V1)
  const X = (v: number) => ox + L + ((Math.log(v) - lv0) / (lv1 - lv0)) * (w - L - Rm)
  const Y = (pp: number) => oy + T + ((P1 - pp) / (P1 - P0)) * (h - T - B)
  c.save()
  c.beginPath()
  c.rect(ox + L, oy + T, w - L - Rm, h - T - B)
  c.clip()
  // Grid.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  for (const v of [0.5, 1, 2, 4, 8]) {
    c.beginPath()
    c.moveTo(X(v), oy + T)
    c.lineTo(X(v), oy + h - B)
    c.stroke()
  }
  for (const pp of [0, 0.5, 1, 1.5, 2]) {
    c.beginPath()
    c.moveTo(ox + L, Y(pp))
    c.lineTo(ox + w - Rm, Y(pp))
    c.stroke()
  }
  // The coexistence dome.
  c.fillStyle = col.dark ? 'rgba(120,170,255,0.13)' : 'rgba(40,90,200,0.09)'
  c.beginPath()
  binodal.forEach((b, i) => (i ? c.lineTo(X(b.vl), Y(b.p)) : c.moveTo(X(b.vl), Y(b.p))))
  for (let i = binodal.length - 1; i >= 0; i--) c.lineTo(X(binodal[i]!.vg), Y(binodal[i]!.p))
  c.fill()
  c.strokeStyle = col.muted
  c.beginPath()
  binodal.forEach((b, i) => (i ? c.lineTo(X(b.vl), Y(b.p)) : c.moveTo(X(b.vl), Y(b.p))))
  for (let i = binodal.length - 1; i >= 0; i--) c.lineTo(X(binodal[i]!.vg), Y(binodal[i]!.p))
  c.stroke()
  // The spinodal: where the loop turns, the limit of superheating and supercooling.
  c.setLineDash([3, 4])
  c.beginPath()
  spinodal.forEach((s, i) => (i ? c.lineTo(X(s.v1), Y(s.p1)) : c.moveTo(X(s.v1), Y(s.p1))))
  for (let i = spinodal.length - 1; i >= 0; i--) c.lineTo(X(spinodal[i]!.v2), Y(spinodal[i]!.p2))
  c.stroke()
  c.setLineDash([])
  // Background isotherms.
  for (const t of [0.7, 0.8, 0.9, 1, 1.1, 1.2]) {
    if (Math.abs(t - p.t) < 1e-6) continue
    const I = iso(t)
    c.strokeStyle = col.grid
    c.lineWidth = 1.2
    c.beginPath()
    I.v.forEach((v, i) => (i ? c.lineTo(X(v), Y(eqP(v, t, I.c))) : c.moveTo(X(v), Y(eqP(v, t, I.c)))))
    c.stroke()
  }
  const I = iso(p.t)
  // The loop and its equal-area lobes.
  if (I.c && p.loop) {
    const { vl, vg, p: ps } = I.c
    const lobe = () => {
      c.beginPath()
      c.moveTo(X(vl), Y(ps))
      I.v.forEach((v, i) => {
        if (v > vl && v < vg) c.lineTo(X(v), Y(I.p[i]!))
      })
      c.lineTo(X(vg), Y(ps))
      c.closePath()
    }
    for (const [above, colour] of [
      [true, col.series[2]],
      [false, col.series[3]],
    ] as const) {
      c.save()
      c.beginPath()
      if (above) c.rect(ox, oy, w, Y(ps) - oy)
      else c.rect(ox, Y(ps), w, oy + h - Y(ps))
      c.clip()
      lobe()
      c.globalAlpha = 0.28
      c.fillStyle = colour
      c.fill()
      c.restore()
    }
    c.strokeStyle = col.fg
    c.globalAlpha = 0.7
    c.lineWidth = 1.3
    c.setLineDash([2, 3])
    c.beginPath()
    let first = true
    I.v.forEach((v, i) => {
      if (v < vl || v > vg) return
      if (first) c.moveTo(X(v), Y(I.p[i]!))
      else c.lineTo(X(v), Y(I.p[i]!))
      first = false
    })
    c.stroke()
    c.setLineDash([])
    c.globalAlpha = 1
  }
  // The current isotherm as the real fluid follows it.
  c.strokeStyle = col.accent
  c.lineWidth = 2.5
  c.beginPath()
  I.v.forEach((v, i) => (i ? c.lineTo(X(v), Y(eqP(v, p.t, I.c))) : c.moveTo(X(v), Y(eqP(v, p.t, I.c)))))
  c.stroke()
  // Labels.
  c.fillStyle = col.muted
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  const ps = I.c?.p ?? 0.3
  c.fillText('liquid + gas', X(1.6), Y(ps < 0.55 ? 0.72 : ps - 0.22))
  c.fillText('liquid', X(0.5), Y(1.75))
  c.fillText('gas', X(6), Y(0.82))
  c.fillText('supercritical', X(2.6), Y(1.8))
  // Critical point.
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(X(1), Y(1), 4, 0, 2 * Math.PI)
  c.fill()
  c.textAlign = 'left'
  c.fillText('critical point', X(1) + 8, Y(1) - 6)
  // The state now.
  c.fillStyle = col.series[1]
  c.strokeStyle = col.bg
  c.lineWidth = 2
  c.beginPath()
  c.arc(X(vNow.value), Y(Math.min(P1, pNow.value)), 6.5, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  c.restore()
  axes(c, ox + L, oy + T, ox + w - Rm, oy + h - B)
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  for (const v of [0.5, 1, 2, 4, 8]) c.fillText(String(v), X(v), oy + h - B + 14)
  c.fillText('volume per molecule  v / v_c  (log scale)', ox + L + (w - L - Rm) / 2, oy + h - 4)
  c.textAlign = 'right'
  for (const pp of [0, 0.5, 1, 1.5, 2]) c.fillText(String(pp), ox + L - 6, Y(pp) + 4)
  c.save()
  c.translate(ox + 12, oy + T + (h - T - B) / 2)
  c.rotate(-Math.PI / 2)
  c.textAlign = 'center'
  c.fillText('pressure  p / p_c', 0, 0)
  c.restore()
}

function drawCylinder(c: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
  const col = colors.value
  const cw = Math.min(w * 0.6, 150)
  const x0 = ox + (w - cw) / 2
  const bottom = oy + h - 10
  const top = oy + 38
  const full = bottom - top
  const colH = Math.max(6, (vNow.value / 6) * full)
  const pistonY = bottom - colH
  // Walls.
  c.strokeStyle = col.muted
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(x0, top)
  c.lineTo(x0, bottom)
  c.lineTo(x0 + cw, bottom)
  c.lineTo(x0 + cw, top)
  c.stroke()
  // Piston and rod.
  c.fillStyle = col.muted
  c.fillRect(x0 + 2, pistonY - 8, cw - 4, 8)
  c.fillRect(x0 + cw / 2 - 3, top - 14, 6, pistonY - 8 - top + 14)
  const x = xLiquid.value
  const c0 = coex.value
  const supercritical = !c0
  // Liquid layer: its share of the volume is x·v_l / v.
  const liqH = supercritical || !Number.isFinite(x) ? 0 : (x * c0.vl * colH) / vNow.value
  if (liqH > 0) {
    c.fillStyle = col.dark ? 'rgba(90,150,255,0.28)' : 'rgba(40,100,220,0.18)'
    c.fillRect(x0 + 1, bottom - liqH, cw - 2, liqH)
    if (x < 1) {
      c.strokeStyle = col.accent
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(x0 + 1, bottom - liqH)
      c.lineTo(x0 + cw - 1, bottom - liqH)
      c.stroke()
    }
  }
  if (supercritical) {
    c.fillStyle = col.dark ? 'rgba(160,140,255,0.12)' : 'rgba(110,80,220,0.08)'
    c.fillRect(x0 + 1, pistonY, cw - 2, colH)
  }
  const nLiq = supercritical || !Number.isFinite(x) ? 0 : Math.round(x * N)
  const r = 2.6
  c.fillStyle = col.fg
  mol.forEach((m, i) => {
    let yy: number
    if (i < nLiq) yy = bottom - r - m.w * Math.max(0, liqH - 2 * r)
    else yy = bottom - liqH - r - m.w * Math.max(0, colH - liqH - 2 * r)
    const xx = x0 + r + 1 + m.u * (cw - 2 * r - 2)
    c.beginPath()
    c.arc(xx, yy, r, 0, 2 * Math.PI)
    c.fill()
  })
  c.fillStyle = col.fg
  c.font = '600 12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('in the cylinder', ox + w / 2, oy + 12)
}

function drawPT(c: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
  const col = colors.value
  const L = 38
  const B = 28
  const T = 22
  const Rm = 10
  const X = (t: number) => ox + L + ((t - 0.55) / (1.2 - 0.55)) * (w - L - Rm)
  const Y = (pp: number) => oy + T + ((1.6 - pp) / 1.6) * (h - T - B)
  c.strokeStyle = col.accent
  c.lineWidth = 2
  c.beginPath()
  binodal.forEach((b, i) => (i ? c.lineTo(X(b.t), Y(b.p)) : c.moveTo(X(b.t), Y(b.p))))
  c.stroke()
  c.fillStyle = col.fg
  c.beginPath()
  c.arc(X(1), Y(1), 3.5, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('liquid', X(0.7), Y(1.1))
  c.fillText('gas', X(1.0), Y(0.25))
  c.textAlign = 'left'
  c.fillText('boiling curve', X(0.93), Y(0.6))
  c.textAlign = 'center'
  c.fillStyle = col.series[1]
  c.strokeStyle = col.bg
  c.lineWidth = 2
  c.beginPath()
  c.arc(X(p.t), Y(Math.max(0, Math.min(1.6, pNow.value))), 5.5, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  axes(c, ox + L, oy + T, ox + w - Rm, oy + h - B)
  c.fillStyle = col.muted
  c.textAlign = 'center'
  for (const t of [0.6, 0.8, 1, 1.2]) c.fillText(String(t), X(t), oy + h - B + 13)
  c.fillText('temperature  T / T_c', ox + L + (w - L - Rm) / 2, oy + h - 3)
  c.textAlign = 'right'
  for (const pp of [0, 0.5, 1, 1.5]) c.fillText(String(pp), ox + L - 5, Y(pp) + 4)
  c.fillStyle = col.fg
  c.font = '600 12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.fillText('phase diagram', ox + w / 2, oy + 12)
}

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  c.fillStyle = colors.value.bg
  c.fillRect(0, 0, w, h)
  if (w > 640) {
    const lw = Math.round(w * 0.64)
    drawPV(c, 0, 0, lw, h)
    drawCylinder(c, lw, 0, w - lw, h * 0.56)
    drawPT(c, lw, h * 0.56, w - lw, h * 0.44)
  } else {
    const th = Math.round(h * 0.56)
    drawPV(c, 0, 0, w, th)
    drawCylinder(c, 0, th, w * 0.42, h - th)
    drawPT(c, w * 0.42, th, w * 0.58, h - th)
  }
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(
  () => [p.v, p.sweep],
  () => {
    if (!p.sweep) vNow.value = p.v
    invalidate()
  },
  { immediate: true },
)
watch(() => [p.t, p.loop], () => invalidate())

function reset() {
  resetParams()
  clock = 0
  vNow.value = p.v
}

const state = computed(() => {
  const c = coex.value
  const x = xLiquid.value
  if (!c) return p.t === 1 ? 'at the critical temperature: one fluid' : 'supercritical fluid: no boiling, no surface'
  if (x >= 1) return 'all liquid'
  if (x <= 0) return 'all gas'
  return `boiling: ${Math.round(x * 100)}% liquid by mass`
})
const water = computed(() => {
  const T = p.t * 647.1 - 273.15
  const P = pNow.value * 22.06
  return `${T.toFixed(0)} °C, ${P.toFixed(1)} MPa`
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Boiling and the critical point"
    lede="Squeeze a gas in a cylinder and it condenses at a fixed pressure; heat it past the critical point and liquid and gas become one fluid. The van der Waals equation explains both."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`A van der Waals fluid at ${p.t.toFixed(2)} times its critical temperature: the pressure–volume diagram, a cylinder of molecules, and the phase diagram. Now ${state}.`"
    />

    <template #readouts>
      <span>temperature <b>{{ p.t.toFixed(3) }} T<sub>c</sub></b></span>
      <span>volume <b>{{ vNow.toFixed(2) }} v<sub>c</sub></b></span>
      <span>pressure <b>{{ pNow.toFixed(3) }} p<sub>c</sub></b></span>
      <span><b>{{ state }}</b></span>
      <span v-if="coex">boils at <b>{{ coex.p.toFixed(3) }} p<sub>c</sub></b>; the liquid is {{ (coex.vg / coex.vl).toFixed(1) }}× denser than its vapour</span>
      <span>if it were water: {{ water }}</span>
    </template>

    <template #controls>
      <RangeControl v-model="p.t" label="Temperature" unit="T_c" :spec="vdwSpecs.t" hint="1 is the critical temperature" />
      <ToggleControl v-model="p.sweep" label="Squeeze and release the piston" />
      <RangeControl v-if="!p.sweep" v-model="p.v" label="Volume" unit="v_c" :spec="vdwSpecs.v" />
      <ToggleControl v-model="p.loop" label="Show the van der Waals loop and its equal areas" />
    </template>

    <template #explainer>
      <p>
        An ideal gas has <TexMath expr="pV = NkT" /> and never condenses. In 1873 van der Waals made two corrections: molecules
        take up room, a volume <TexMath expr="b" /> each, and they attract, lowering the pressure on the walls by
        <TexMath expr="a/v^2" />:
      </p>
      <TexMath display expr="\Big(p + \frac{a}{v^2}\Big)(v - b) = kT ." />
      <p>
        Measured in units of the critical point, every such fluid obeys the same equation, the law of corresponding states:
      </p>
      <TexMath display expr="p = \frac{8t}{3v - 1} - \frac{3}{v^2} ." />
      <p>
        Above <TexMath expr="t = 1" /> the pressure falls smoothly as the volume grows. Below it each curve has a loop where squeezing
        would <i>lower</i> the pressure: unstable. The real fluid splits into liquid and vapour instead, and while it does the pressure
        stays at the boiling pressure. Maxwell found where: the flat line must cut off equal areas above and below, because then
        the work done round the loop is zero and the two phases have the same Gibbs free energy.
      </p>
      <p>
        Between the flat line and the dotted spinodal lie the metastable states, superheated liquid and supercooled vapour, which
        is how a bubble chamber and a cloud chamber work. As <TexMath expr="t \to 1" /> the liquid and vapour volumes meet at the
        critical point, where <TexMath expr="\partial p/\partial v = \partial^2 p/\partial v^2 = 0" />, the compressibility diverges and
        density fluctuations grow large enough to scatter light (critical opalescence). Real fluids follow the same picture,
        though the van der Waals numbers are only rough: it predicts <TexMath expr="p_c v_c / kT_c = 3/8" />, while water has 0.23.
      </p>
      <p>
        The tests check that the critical point is an inflection, that Maxwell's line gives the tabulated boiling pressure
        (0.647 at <TexMath expr="t = 0.9" />) with equal areas, that the coexistence region narrows to the critical point as the
        boiling pressure rises, the lever rule, and the ideal-gas limit at large volume.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(380px, 40vw, 500px);
  display: block;
  border-radius: 8px;
}
@media (max-width: 640px) {
  .stage {
    height: 560px;
  }
}
</style>
