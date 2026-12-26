<script setup lang="ts">
import { computed, ref } from 'vue'
import SimLayout from '@/components/SimLayout.vue'
import RangeControl from '@/components/RangeControl.vue'
import ChoiceControl from '@/components/ChoiceControl.vue'
import TexMath from '@/components/TexMath.vue'
import { useUrlParams } from '@/composables/useUrlParams'
import { useAnimationLoop } from '@/composables/useAnimationLoop'
import { useCanvas2D } from '@/composables/useCanvas2D'
import { useCanvasColors, useTheme } from '@/composables/useTheme'
import {
  LINE_C,
  LINE_D,
  LINE_F,
  abbe,
  axisCrossing,
  backFocalDistance,
  cauchy,
  criticalAngle,
  lens,
  lensmaker,
  minimumDeviation,
  pool,
  prism,
  trace,
  type Ray,
  type Scene,
} from '@/physics/optics'
import { opticsSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(opticsSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { theme } = useTheme()
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const DEG = Math.PI / 180
const PRISM_SIDE = 70
const PRISM_BASE = -25

const glass = computed(() => cauchy(p.n, p.disp))
const isLens = computed(() => p.scene === 'convex' || p.scene === 'concave')

/** Lens geometry: radii, thickness, and a height that keeps the rim at least 0.5 mm thick. */
const geom = computed(() => {
  const R = p.R
  const convex = p.scene === 'convex'
  const t = convex ? p.t : Math.max(1, Math.min(p.t, 8))
  let H = Math.min(25, 0.95 * R)
  if (convex) {
    const sag = (t - 0.5) / 2
    if (sag < R) H = Math.min(H, Math.sqrt(R * R - (R - sag) ** 2))
  }
  return { R1: convex ? R : -R, R2: convex ? -R : R, t, H }
})

const scene = computed<Scene>(() => {
  if (p.scene === 'prism') return { elements: [prism(0, PRISM_BASE, PRISM_SIDE, p.apex * DEG, glass.value)], ambient: 1 }
  if (p.scene === 'water') return { elements: [pool(0, -2000, 2000, 2000, glass.value)], ambient: 1 }
  const g = geom.value
  return { elements: [lens({ x0: 0, R1: g.R1, R2: g.R2, t: g.t, H: g.H, index: glass.value })], ambient: 1 }
})

const focal = computed(() => {
  const g = geom.value
  return { f: lensmaker(p.n, g.R1, g.R2, g.t), bfd: backFocalDistance(p.n, g.R1, g.R2, g.t) }
})

/** Incidence on the prism's first face that gives minimum deviation. */
const prismIncidence = computed(() => {
  const s = p.n * Math.sin((p.apex * DEG) / 2)
  // Beyond n sin(A/2) = 1 no ray gets through at any angle; aim at 60° to show the reflection.
  return s < 1 ? Math.asin(s) : 60 * DEG
})

/** The rays the source sends out. */
const sourceRays = computed<Ray[]>(() => {
  const N = p.rays
  const out: Ray[] = []
  const frac = (i: number) => (N === 1 ? 0 : (2 * i) / (N - 1) - 1)
  if (p.scene === 'prism') {
    const A = p.apex * DEG
    const th = prismIncidence.value + p.angle * DEG
    // Inward normal of the left face, turned by the incidence angle towards the base.
    const mx = Math.cos(A / 2)
    const my = -Math.sin(A / 2)
    const dx = mx * Math.cos(th) - my * Math.sin(th)
    const dy = mx * Math.sin(th) + my * Math.cos(th)
    const s = PRISM_SIDE / 2
    const cx = -PRISM_SIDE * Math.sin(A / 2) + s * Math.sin(A / 2)
    const cy = PRISM_BASE + s * Math.cos(A / 2)
    const half = 9 * p.beam
    for (let i = 0; i < N; i++) {
      const o = frac(i) * half
      out.push({ x: cx - 120 * dx - o * dy, y: cy - 120 * dy + o * dx, dx, dy })
    }
    return out
  }
  if (p.scene === 'water') {
    const depth = p.dist / 3
    const spread = 85 * DEG
    for (let i = 0; i < N; i++) {
      const a = frac(i) * spread
      out.push({ x: 0, y: -depth, dx: Math.sin(a), dy: Math.cos(a) })
    }
    return out
  }
  const g = geom.value
  const span = p.beam * g.H * 0.98
  if (p.source === 'parallel') {
    const a = p.angle * DEG
    const x0 = -Math.max(120, Math.abs(focal.value.f) * 0.9)
    // Start each ray where it will reach its height y at the lens.
    for (let i = 0; i < N; i++) {
      const y = frac(i) * span
      out.push({ x: x0, y: y + x0 * Math.tan(a), dx: Math.cos(a), dy: Math.sin(a) })
    }
    return out
  }
  const sx = -p.dist
  const sy = Math.tan(p.angle * DEG) * p.dist
  for (let i = 0; i < N; i++) {
    const y = frac(i) * span
    const dx = -g.t / 2 - sx
    const dy = y - sy
    const l = Math.hypot(dx, dy)
    out.push({ x: sx, y: sy, dx: dx / l, dy: dy / l })
  }
  return out
})

const wavelengths = computed(() => (p.light === 'white' ? [LINE_C, LINE_D, LINE_F] : [LINE_D]))

/** World window, mm. */
const view = computed(() => {
  if (p.scene === 'prism') return { x0: -110, x1: 150, yc: 10 }
  if (p.scene === 'water') {
    const d = p.dist / 3
    return { x0: -Math.max(160, 2.2 * d), x1: Math.max(160, 2.2 * d), yc: -d / 2 + 15 }
  }
  const f = Math.abs(focal.value.f)
  let x0 = -Math.max(130, Math.min(600, f * 1.1))
  let x1 = Math.max(160, Math.min(900, f * 1.5))
  if (p.source === 'point') {
    x0 = Math.min(x0, -p.dist - 25)
    const img = image.value
    if (img && img.real) x1 = Math.max(x1, Math.min(900, img.x * 1.15 + 20))
  }
  return { x0, x1, yc: 0 }
})

const TAIL = 2000

const paths = computed(() =>
  wavelengths.value.map((nm) => sourceRays.value.map((r) => trace(scene.value, r, nm, 24, TAIL))),
)

/** Paraxial image of the point source, traced with a ray a hair off the axis. */
const image = computed(() => {
  if (!isLens.value || p.source !== 'point') return null
  const g = geom.value
  const sx = -p.dist
  const out = trace(scene.value, { x: sx, y: 0, dx: 1, dy: 0.0005 * g.H / p.dist }, LINE_D, 24, 0).out
  const x = axisCrossing(out)
  // Real when the rays actually converge on it, ahead of where they leave the lens.
  return { x, real: (x - out.x) * out.dx > 0 }
})

/** Paraxial and marginal foci for a parallel beam along the axis. */
const foci = computed(() => {
  if (!isLens.value || p.source !== 'parallel') return null
  const g = geom.value
  const at = (y: number, nm = LINE_D) => axisCrossing(trace(scene.value, { x: -500, y, dx: 1, dy: 0 }, nm, 24, 0).out)
  const par = at(0.01)
  const marg = at(p.beam * g.H * 0.98)
  const colour = at(0.01, LINE_C) - at(0.01, LINE_F)
  return { par, marg, lsa: par - marg, colour }
})

const prismDeviation = computed(() => {
  if (p.scene !== 'prism') return null
  const mid = sourceRays.value[Math.floor(sourceRays.value.length / 2)]!
  const dev = (nm: number) => {
    const res = trace(scene.value, mid, nm, 24, 0)
    if (res.tir) return NaN
    const o = res.out
    return Math.atan2(mid.dx * o.dy - mid.dy * o.dx, mid.dx * o.dx + mid.dy * o.dy)
  }
  return { d: Math.abs(dev(LINE_D)), spread: Math.abs(dev(LINE_F) - dev(LINE_C)), min: minimumDeviation(p.n, p.apex * DEG) }
})

const escaping = computed(() => {
  if (p.scene !== 'water') return null
  const set = paths.value[0]!
  const n = set.filter((r) => r.out.dy > 0).length
  return { n, total: set.length }
})

const RAY_COLOURS: Record<number, string> = { [LINE_C]: '#ff4a3d', [LINE_D]: '#ffd23a', [LINE_F]: '#3d8bff' }
let phase = 0

function step(dt: number) {
  phase += dt
}

function draw() {
  const c = ctx.value
  if (!c) return
  const col = colors.value
  const { width: w, height: h } = size
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  if (w < 40) return
  const v = view.value
  const s = w / (v.x1 - v.x0)
  const X = (x: number) => (x - v.x0) * s
  const Y = (y: number) => h / 2 - (y - v.yc) * s

  // Axis.
  c.strokeStyle = col.grid
  c.lineWidth = 1
  c.setLineDash([6, 6])
  if (isLens.value) {
    c.beginPath()
    c.moveTo(0, Y(0))
    c.lineTo(w, Y(0))
    c.stroke()
  }
  c.setLineDash([])

  // The glass.
  const glassFill = theme.value === 'dark' ? 'rgba(120,180,255,0.16)' : 'rgba(60,120,200,0.14)'
  const glassEdge = theme.value === 'dark' ? 'rgba(150,200,255,0.7)' : 'rgba(40,90,160,0.7)'
  c.fillStyle = glassFill
  c.strokeStyle = glassEdge
  c.lineWidth = 1.5
  if (p.scene === 'water') {
    c.fillRect(0, Y(0), w, h - Y(0))
    c.beginPath()
    c.moveTo(0, Y(0))
    c.lineTo(w, Y(0))
    c.stroke()
  } else {
    const el = scene.value.elements[0]!
    // Fill by scanning: cheap and exact for any shape the scene builds.
    c.beginPath()
    const key = `${p.scene}|${p.R}|${p.t}|${p.apex}|${v.x0}|${v.x1}|${v.yc}|${w}|${h}`
    if (key !== outlineKey) {
      outlineKey = key
      outlineRuns = outlineOf(el.inside, v, s, w, h)
    }
    const outline = outlineRuns
    for (const [x, y0, y1] of outline) c.rect(x, y0, 1.01, y1 - y0)
    c.fill()
    if (isLens.value) drawLensEdge(c, X, Y)
    else drawPrismEdge(c, X, Y)
  }

  // Rays.
  const multi = wavelengths.value.length > 1
  c.lineWidth = multi ? 1.4 : 1.6
  c.globalCompositeOperation = theme.value === 'dark' && multi ? 'lighter' : 'source-over'
  paths.value.forEach((set, wi) => {
    const nm = wavelengths.value[wi]!
    c.strokeStyle = multi ? RAY_COLOURS[nm]! : col.accent
    c.globalAlpha = multi ? 0.75 : 0.85
    for (const r of set) {
      c.beginPath()
      for (let k = 0; k < r.points.length; k += 2) c.lineTo(X(r.points[k]!), Y(r.points[k + 1]!))
      c.stroke()
    }
  })
  // Pulses of light travelling along the rays.
  if (!multi) {
    c.globalAlpha = 1
    c.lineWidth = 3
    c.setLineDash([3, 34])
    c.lineDashOffset = -phase * 60
    c.strokeStyle = col.fg
    for (const r of paths.value[0]!) {
      c.beginPath()
      for (let k = 0; k < r.points.length; k += 2) c.lineTo(X(r.points[k]!), Y(r.points[k + 1]!))
      c.stroke()
    }
    c.setLineDash([])
  }
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'

  // Markers.
  c.font = '12px system-ui, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'top'
  const mark = (x: number, y: number, label: string, color: string) => {
    if (!Number.isFinite(x) || X(x) < 0 || X(x) > w) return
    c.fillStyle = color
    c.beginPath()
    c.arc(X(x), Y(y), 4, 0, 2 * Math.PI)
    c.fill()
    c.fillText(label, X(x), Y(y) + 7)
  }
  if (isLens.value) {
    const g = geom.value
    const bfd = focal.value.bfd
    mark(g.t / 2 + bfd, 0, "F′", col.fg)
    mark(-g.t / 2 - bfd, 0, 'F', col.muted)
    if (p.source === 'point') {
      mark(-p.dist, Math.tan(p.angle * DEG) * p.dist, 'source', col.series[1])
      const img = image.value
      if (img && Number.isFinite(img.x)) mark(img.x, 0, img.real ? 'image' : 'virtual image', col.series[2])
    }
  }
  if (p.scene === 'water') {
    const d = p.dist / 3
    mark(0, -d, 'source', col.series[1])
    // The escape cone.
    const cr = criticalAngle(p.n, 1)
    c.strokeStyle = col.series[2]
    c.setLineDash([4, 4])
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(X(-d * Math.tan(cr)), Y(0))
    c.lineTo(X(0), Y(-d))
    c.lineTo(X(d * Math.tan(cr)), Y(0))
    c.stroke()
    c.setLineDash([])
    c.fillStyle = col.series[2]
    // To the right of the cone's edge, or to the left of it when that would run off the canvas.
    const label = `critical angle ${(cr / DEG).toFixed(1)}°`
    const right = X(d * Math.tan(cr)) + 6 + c.measureText(label).width <= size.width - 4
    c.textAlign = right ? 'left' : 'right'
    c.fillText(label, right ? X(d * Math.tan(cr)) + 6 : X(d * Math.tan(cr)) - 6, Y(0) + 6)
  }
  // Scale bar.
  c.fillStyle = col.muted
  c.textAlign = 'right'
  const bar = [5, 10, 20, 50, 100, 200].find((b) => b * s > 60) ?? 200
  c.fillRect(w - 12 - bar * s, h - 14, bar * s, 2)
  c.fillText(`${bar} mm`, w - 12, h - 30)
}

let outlineKey = ''
let outlineRuns: [number, number, number][] = []

/** Column runs of a shape's inside, in screen pixels. */
function outlineOf(inside: (x: number, y: number) => boolean, v: { x0: number; yc: number }, s: number, w: number, h: number): [number, number, number][] {
  const runs: [number, number, number][] = []
  for (let px = 0; px < w; px++) {
    const x = v.x0 + (px + 0.5) / s
    let start = -1
    for (let py = 0; py <= h; py += 1) {
      const y = v.yc + (h / 2 - py - 0.5) / s
      const ins = py < h && inside(x, y)
      if (ins && start < 0) start = py
      else if (!ins && start >= 0) {
        runs.push([px, start, py])
        start = -1
      }
    }
  }
  return runs
}

function drawLensEdge(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number) {
  const g = geom.value
  const v1 = -g.t / 2
  const v2 = g.t / 2
  const surf = (v: number, R: number, y: number) => v + R - Math.sign(R) * Math.sqrt(R * R - y * y)
  c.beginPath()
  for (let i = 0; i <= 60; i++) {
    const y = -g.H + (2 * g.H * i) / 60
    c.lineTo(X(surf(v1, g.R1, y)), Y(y))
  }
  for (let i = 60; i >= 0; i--) {
    const y = -g.H + (2 * g.H * i) / 60
    c.lineTo(X(surf(v2, g.R2, y)), Y(y))
  }
  c.closePath()
  c.stroke()
}

function drawPrismEdge(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number) {
  const A = p.apex * DEG
  const half = PRISM_SIDE * Math.sin(A / 2)
  c.beginPath()
  c.moveTo(X(-half), Y(PRISM_BASE))
  c.lineTo(X(0), Y(PRISM_BASE + PRISM_SIDE * Math.cos(A / 2)))
  c.lineTo(X(half), Y(PRISM_BASE))
  c.closePath()
  c.stroke()
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })

function reset() {
  resetParams()
}

const sceneLabels = { convex: 'Converging lens', concave: 'Diverging lens', prism: 'Prism', water: 'Under water' }
const sourceLabels = { parallel: 'Parallel beam (from far away)', point: 'Point source' }
const lightLabels = { single: 'One colour (587.6 nm)', white: 'White (red, yellow, blue lines)' }
const fmt = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d).replace('-', '−') : '∞')
const abbeNumber = computed(() => abbe(glass.value))
const magnification = computed(() => {
  const img = image.value
  if (!img) return NaN
  return -(img.x - geom.value.t / 2) / (p.dist - geom.value.t / 2)
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Lenses and refraction"
    lede="Rays traced exactly through glass and water with Snell's law. Watch a lens focus light, see where the simple formulas stop working, split white light with a prism, and trap light under water."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main optics"
      role="img"
      :aria-label="`${sceneLabels[p.scene]} with ${p.rays} rays of ${p.light === 'white' ? 'white' : 'single-colour'} light, glass index ${p.n}.`"
    />

    <template #readouts>
      <template v-if="isLens">
        <span>focal length (lensmaker) f = <b>{{ fmt(focal.f) }} mm</b></span>
        <span>back focus <b>{{ fmt(focal.bfd) }} mm</b> behind the lens</span>
        <span v-if="foci">marginal rays cross <b>{{ fmt(Math.abs(foci.lsa)) }} mm</b> {{ (foci.lsa > 0) === (focal.f > 0) ? 'before' : 'beyond' }} the paraxial focus</span>
        <span v-if="foci && p.light === 'white'">red focus − blue focus = <b>{{ fmt(foci.colour, 2) }} mm</b> (Abbe number {{ fmt(abbeNumber, 0) }})</span>
        <span v-if="image">{{ image.real ? 'real image' : 'virtual image' }} at <b>{{ fmt(image.x - geom.t / 2) }} mm</b>, magnification <b>{{ fmt(magnification, 2) }}</b></span>
      </template>
      <template v-else-if="prismDeviation">
        <span>deviation <b>{{ Number.isFinite(prismDeviation.d) ? `${fmt(prismDeviation.d / DEG, 2)}°` : 'none: totally reflected' }}</b></span>
        <span v-if="Number.isFinite(prismDeviation.min)">minimum 2 asin(n sin A/2) − A = <b>{{ fmt(prismDeviation.min / DEG, 2) }}°</b></span>
        <span v-else>no minimum: n sin(A/2) = <b>{{ (p.n * Math.sin((p.apex * DEG) / 2)).toFixed(2) }}</b> &gt; 1, so every ray is trapped at the second face</span>
        <span v-if="p.light === 'white' && Number.isFinite(prismDeviation.spread)">blue − red spread <b>{{ fmt(prismDeviation.spread / DEG, 2) }}°</b></span>
      </template>
      <template v-else-if="escaping">
        <span>critical angle asin(1/n) = <b>{{ fmt(criticalAngle(p.n, 1) / DEG) }}°</b></span>
        <span><b>{{ escaping.n }}</b> of {{ escaping.total }} rays escape; the rest are totally reflected</span>
      </template>
      <span>n = {{ p.n.toFixed(2) }}</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.scene" label="Scene" :options="opticsSpecs.scene.options" :labels="sceneLabels" />
      <ChoiceControl v-if="isLens" v-model="p.source" label="Light source" :options="opticsSpecs.source.options" :labels="sourceLabels" />
      <RangeControl v-if="isLens" v-model="p.R" label="Radius of curvature R" unit="mm" :spec="opticsSpecs.R" />
      <RangeControl v-if="isLens" v-model="p.t" label="Centre thickness" unit="mm" :spec="opticsSpecs.t" />
      <RangeControl v-if="p.scene === 'prism'" v-model="p.apex" label="Apex angle A" unit="°" :spec="opticsSpecs.apex" />
      <RangeControl v-model="p.n" label="Refractive index n" :spec="opticsSpecs.n" />
      <RangeControl v-if="p.scene !== 'water'" v-model="p.angle" :label="p.scene === 'prism' ? 'Turn the beam (from minimum deviation)' : 'Beam angle'" unit="°" :spec="opticsSpecs.angle" />
      <RangeControl v-if="(isLens && p.source === 'point') || p.scene === 'water'" v-model="p.dist" :label="p.scene === 'water' ? 'Depth of the source ×3' : 'Source distance'" unit="mm" :spec="opticsSpecs.dist" />
      <RangeControl v-model="p.rays" label="Number of rays" :spec="opticsSpecs.rays" />
      <RangeControl v-if="p.scene !== 'water'" v-model="p.beam" label="Beam width" :spec="opticsSpecs.beam" />
      <ChoiceControl v-model="p.light" label="Light" :options="opticsSpecs.light.options" :labels="lightLabels" />
      <RangeControl v-if="p.light === 'white'" v-model="p.disp" label="Dispersion (× BK7 glass)" :spec="opticsSpecs.disp" />
    </template>

    <template #explainer>
      <p>
        At a boundary between media of refractive index <TexMath expr="n_1" /> and <TexMath expr="n_2" />
        a ray bends so that
      </p>
      <TexMath display expr="n_1 \sin\theta_1 = n_2 \sin\theta_2." />
      <p>
        Every ray here is traced exactly: find the next surface it meets (a circle or a straight line), take
        the normal there, and apply Snell's law in vector form. If no refracted ray exists, because
        <TexMath expr="n_1 \sin\theta_1 > n_2" />, the light is totally reflected.
      </p>
      <h3>Lenses</h3>
      <p>
        For rays close to the axis a lens with surface radii <TexMath expr="R_1, R_2" /> and thickness
        <TexMath expr="d" /> has the focal length
      </p>
      <TexMath display expr="\frac{1}{f} = (n-1)\left[\frac{1}{R_1} - \frac{1}{R_2} + \frac{(n-1)\,d}{n R_1 R_2}\right]," />
      <p>
        and images obey <TexMath expr="1/s + 1/s' = 1/f" />. Rays further out are bent too much by
        spherical surfaces and cross the axis early: spherical aberration, which grows roughly as the square
        of the ray height. Glass also bends blue light more than red (dispersion, modelled here by Cauchy's
        <TexMath expr="n(\lambda) = A + B/\lambda^2" />), so each colour has its own focus.
      </p>
      <h3>Prisms and water</h3>
      <p>
        A prism with apex angle <TexMath expr="A" /> deviates light least when the ray crosses it
        symmetrically, by <TexMath expr="\delta_{\min} = 2\arcsin(n\sin\tfrac{A}{2}) - A" />, which is how
        refractive indices are measured. Under water, light meets the surface beyond the critical angle
        <TexMath expr="\arcsin(1/n) \approx 48.6^\circ" /> and is reflected back down, so a diver sees the
        sky squeezed into a bright circle overhead.
      </p>
      <p>
        The tests check Snell's law and the critical angle; that paraxial rays meet at the thick-lens back
        focus to 2 parts in 10⁵ for three lenses; that spherical aberration grows as the square of the height;
        a diverging lens's virtual focus; that blue focuses before red by about <TexMath expr="f/V" />; the
        prism's minimum deviation; and which rays escape from under water.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.optics {
  aspect-ratio: 16 / 9;
  max-height: 600px;
}
@media (max-width: 600px) {
  .optics {
    aspect-ratio: 4 / 3;
  }
}
</style>
