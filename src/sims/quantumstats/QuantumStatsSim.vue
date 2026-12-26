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
import { chemicalPotential, createGas, occupancy, sweep, type Gas } from '@/physics/quantumstats'
import { mulberry32 } from '@/lib/random'
import { quantumStatsSpecs } from './params'
import { experiments } from './experiments'

const { values: p, resetParams } = useUrlParams(quantumStatsSpecs)
const running = ref(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const canvas = ref<HTMLCanvasElement | null>(null)
const colors = useCanvasColors(() => invalidate())
const { ctx, size } = useCanvas2D(canvas, () => invalidate())

const LEVELS = 24
/** Frames thrown away after a change, while the gas forgets its zero-temperature start. */
const BURN = 40
let gas: Gas = createGas(LEVELS, p.N, p.stats)
let rnd = mulberry32(1)
let sums = new Float64Array(LEVELS)
let energySum = 0
const frames = ref(0)
const samples = ref(0)

function restart() {
  gas = createGas(LEVELS, p.N, p.stats)
  rnd = mulberry32(1)
  sums = new Float64Array(LEVELS)
  energySum = 0
  frames.value = 0
  samples.value = 0
  invalidate()
}

function step() {
  sweep(gas, p.T, p.speed, rnd)
  frames.value++
  if (frames.value <= BURN) return
  for (let i = 0; i < LEVELS; i++) sums[i]! += gas.n[i]!
  energySum += gas.energy
  samples.value++
}

const mu = computed(() => chemicalPotential(p.stats, LEVELS, p.N, p.T))
const theory = computed(() => Array.from({ length: LEVELS }, (_, i) => occupancy(p.stats, i, mu.value, p.T)))

function draw() {
  const c = ctx.value
  if (!c || size.width < 10) return
  const w = size.width
  const h = size.height
  const col = colors.value
  c.fillStyle = col.bg
  c.fillRect(0, 0, w, h)
  const top = 26
  const bottom = h - 28
  const dy = (bottom - top) / LEVELS
  const Y = (i: number) => bottom - dy * (i + 0.5)
  const split = Math.round(w * 0.46)
  // The ladder: each level with the particles on it.
  const lx0 = 34
  const lx1 = split - 12
  const r = Math.max(1.5, Math.min(dy * 0.36, 5))
  c.font = '11px system-ui, sans-serif'
  for (let i = 0; i < LEVELS; i++) {
    const y = Y(i)
    c.strokeStyle = col.grid
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(lx0, y)
    c.lineTo(lx1, y)
    c.stroke()
    const k = gas.n[i]!
    if (!k) continue
    c.fillStyle = col.accent
    const gap = Math.min(2.4 * r, (lx1 - lx0 - 2 * r) / Math.max(1, k - 1))
    c.beginPath()
    for (let j = 0; j < k; j++) {
      const x = lx0 + r + 2 + j * gap
      c.moveTo(x + r, y)
      c.arc(x, y, r, 0, 2 * Math.PI)
    }
    c.fill()
  }
  c.fillStyle = col.muted
  c.textAlign = 'right'
  for (const i of [0, 5, 10, 15, 20, LEVELS - 1]) c.fillText(`${i}`, lx0 - 6, Y(i) + 4)
  c.save()
  c.translate(10, (top + bottom) / 2)
  c.rotate(-Math.PI / 2)
  c.textAlign = 'center'
  c.fillText('energy ε (level spacings)', 0, 0)
  c.restore()
  c.fillStyle = col.fg
  c.textAlign = 'left'
  c.font = '600 12px system-ui, sans-serif'
  c.fillText(`${gas.N} ${p.stats === 'classical' ? 'classical particles' : p.stats} now`, lx0, 16)

  // Occupation: counted average (bars) against the grand-canonical law (curve).
  const px0 = split + 12
  const px1 = w - 14
  const avg = samples.value ? Array.from(sums, (s) => s / samples.value) : null
  // Scale to the levels above the lowest: cold bosons pile so many into the lowest level that
  // everything else would vanish, so its bar runs off the edge with its value written on it.
  let xmax = 1
  if (p.stats !== 'fermions') {
    for (let i = 1; i < LEVELS; i++) xmax = Math.max(xmax, theory.value[i]!, avg ? avg[i]! : 0)
    xmax = Math.max(xmax, Math.min(theory.value[0]!, 3 * xmax))
  }
  xmax *= p.stats === 'fermions' ? 1.05 : 1.12
  const X = (v: number) => px0 + (Math.min(v, xmax) / xmax) * (px1 - px0)
  c.strokeStyle = col.muted
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(px0, top - 4)
  c.lineTo(px0, bottom)
  c.lineTo(px1, bottom)
  c.stroke()
  if (avg) {
    c.fillStyle = col.dark ? 'rgba(120,170,255,0.5)' : 'rgba(40,100,220,0.4)'
    for (let i = 0; i < LEVELS; i++) c.fillRect(px0, Y(i) - dy * 0.4, X(avg[i]!) - px0, dy * 0.8)
  }
  const big = Math.max(theory.value[0]!, avg ? avg[0]! : 0)
  if (big > xmax) {
    c.fillStyle = col.fg
    c.font = '600 11px system-ui, sans-serif'
    c.textAlign = 'right'
    c.fillText(`lowest level ${(avg ? avg[0]! : theory.value[0]!).toFixed(1)} →`, px1, Y(0) - dy * 0.6 - 2)
  }
  c.strokeStyle = col.fg
  c.lineWidth = 2
  c.beginPath()
  // A smooth curve through the law at every ε, not only at the levels.
  for (let k = 0; k <= 200; k++) {
    const e = ((LEVELS - 1) * k) / 200
    const x = X(occupancy(p.stats, e, mu.value, p.T))
    const y = bottom - dy * (e + 0.5)
    if (k === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  c.stroke()
  // The chemical potential, where it falls on the ladder.
  if (mu.value > -0.5 && mu.value < LEVELS - 0.5) {
    const y = bottom - dy * (mu.value + 0.5)
    c.strokeStyle = col.accent
    c.setLineDash([5, 4])
    c.beginPath()
    c.moveTo(px0, y)
    c.lineTo(px1, y)
    c.stroke()
    c.setLineDash([])
    c.fillStyle = col.accent
    c.textAlign = 'right'
    c.font = '11px system-ui, sans-serif'
    c.fillText('μ', px1, y - 4)
  }
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textAlign = 'center'
  const ticks = p.stats === 'fermions' ? [0, 0.5, 1] : [0, xmax / 2.24, xmax / 1.12].map((v) => Number(v.toPrecision(2)))
  for (const t of ticks) c.fillText(`${t}`, X(t), bottom + 14)
  c.fillText('particles per level, ⟨n⟩', (px0 + px1) / 2, bottom + 24)
  c.fillStyle = col.fg
  c.textAlign = 'left'
  c.font = '600 12px system-ui, sans-serif'
  const law = p.stats === 'fermions' ? 'Fermi–Dirac' : p.stats === 'bosons' ? 'Bose–Einstein' : 'Boltzmann'
  c.fillText(w < 560 ? `average vs ${law}` : `bars: average so far · line: ${law}`, px0, 16)
}

const { fps, invalidate } = useAnimationLoop(running, { step, draw })
watch(() => [p.stats, p.N, p.T], restart, { immediate: true })

function reset() {
  resetParams()
  restart()
}

const statLabels = { fermions: 'Fermions (one per level)', bosons: 'Bosons', classical: 'Classical, distinguishable' }
const n0 = computed(() => (samples.value ? sums[0]! / samples.value : null))
const ePer = computed(() => (samples.value ? energySum / samples.value / gas.N : null))
const eTheory = computed(() => theory.value.reduce((s, n, i) => s + n * i, 0) / p.N)
const acceptance = computed(() => {
  void frames.value
  return gas.tried ? (100 * gas.accepted) / gas.tried : 0
})
</script>

<template>
  <SimLayout
    v-model:running="running"
    :experiments="experiments"
    title="Fermions and bosons: how identical particles share energy"
    lede="Put a handful of particles on a ladder of energy levels and let them swap heat at random. Whether they are fermions, bosons or ordinary classical particles changes everything: a sea one deep, a pile at the bottom, or a smooth Boltzmann slope."
    :fps="fps"
    @reset="reset"
  >
    <canvas
      ref="canvas"
      class="main stage"
      role="img"
      :aria-label="`${p.N} ${p.stats} on ${LEVELS} levels at temperature ${p.T}: the particles now, and the average number per level against the ${p.stats === 'fermions' ? 'Fermi–Dirac' : p.stats === 'bosons' ? 'Bose–Einstein' : 'Boltzmann'} law.`"
    />

    <template #readouts>
      <span>μ <b>{{ mu.toFixed(2) }}</b></span>
      <span>lowest level <b>{{ n0 === null ? '…' : n0.toFixed(2) }}</b> (law {{ theory[0]!.toFixed(2) }})</span>
      <span>energy per particle <b>{{ ePer === null ? '…' : ePer.toFixed(2) }}</b> (law {{ eTheory.toFixed(2) }})</span>
      <span>samples <b>{{ samples }}</b></span>
      <span>moves accepted {{ acceptance.toFixed(0) }}%</span>
    </template>

    <template #controls>
      <ChoiceControl v-model="p.stats" label="Particles" :options="quantumStatsSpecs.stats.options" :labels="statLabels" />
      <RangeControl v-model="p.N" label="Number of particles" :spec="quantumStatsSpecs.N" />
      <RangeControl v-model="p.T" label="Temperature (level spacings)" :spec="quantumStatsSpecs.T" />
      <RangeControl v-model="p.speed" label="Moves per frame" :spec="quantumStatsSpecs.speed" />
    </template>

    <template #explainer>
      <p>
        Quantum particles of one kind are truly identical: swapping two of them gives back the very same state, not a new one.
        A state of the gas is then just how many particles sit on each level. Fermions (electrons, protons, neutrons) obey
        the Pauli principle as well, at most one per state. Classical particles are told apart, so each pattern of
        occupations counts once for every way of assigning the particles to it, N!/∏nᵢ!.
      </p>
      <p>
        Here 24 equally spaced levels share a fixed number of particles. A Metropolis walk picks a level and a neighbour, tries
        to move one particle across, and accepts with probability min(1, e^(−ΔE/T)), times the change in the number of ways for
        classical particles. Over time each pattern turns up in proportion to its Boltzmann weight. Averaged, the occupation
        follows the law for each kind:
      </p>
      <TexMath display expr="\langle n \rangle = \frac{1}{e^{(\varepsilon - \mu)/T} + 1}\ \text{(Fermi–Dirac)}, \quad \frac{1}{e^{(\varepsilon - \mu)/T} - 1}\ \text{(Bose–Einstein)}, \quad e^{-(\varepsilon - \mu)/T}\ \text{(Boltzmann)} ." />
      <p>
        The chemical potential μ is set so that the levels hold N particles on average. Cold fermions fill a sea up to μ, the
        Fermi level, and only those near its surface can move, which is why metals hold so little heat. Cold bosons crowd into
        the lowest level with μ just below it, the start of Bose–Einstein condensation. Hot and sparse, every level holds much
        less than one particle and all three laws become Boltzmann's.
      </p>
      <p>
        The laws are for a gas that can trade particles with a reservoir; here N is fixed, so with few particles the averages
        differ slightly from the curves. The tests check the sampled averages against the exact fixed-N answer, Pauli
        exclusion, the energy bookkeeping and the fitted μ.
      </p>
    </template>
  </SimLayout>
</template>

<style scoped>
.stage {
  width: 100%;
  height: clamp(360px, 40vw, 520px);
  display: block;
  border-radius: 8px;
}
</style>
