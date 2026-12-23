import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'On resonance',
    look: 'At ω = ω₀ the amplitude reaches F/γω₀ = 3 and the mass lags the drive by exactly a quarter period (90°).',
    query: { omega: '1' },
  },
  {
    title: 'Beats while it settles',
    look: 'Just off resonance with light damping, the start-up transient beats against the drive before dying away over about 2/γ = 40.',
    query: { omega: '0.9', gamma: '0.05' },
  },
  {
    title: 'Above resonance',
    look: 'Driven fast, the mass moves opposite to the force (lag near 180°) with a small amplitude.',
    query: { omega: '1.8' },
  },
  {
    title: 'Hysteresis and jumps',
    look: 'With a stiffening spring, press Sweep: going up the amplitude climbs until ω ≈ 1.3 and crashes; coming down it jumps back up near 1.2.',
    query: { beta: '0.2', gamma: '0.1', F: '0.3' },
  },
]
