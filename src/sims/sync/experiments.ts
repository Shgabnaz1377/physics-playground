import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Below the threshold',
    look: 'At K = 0.8 with γ = 0.5 every oscillator runs at its own pace and r stays near zero, just above the 1/√N noise.',
    query: { k: '0.8', dist: 'lorentzian', width: '0.5' },
  },
  {
    title: 'A synchronised core',
    look: 'At K = 2 a cluster forms and locks: the oscillators with |ω| < K r stop drifting while the fast ones keep slipping round. r settles at √(1 − 2γ/K) ≈ 0.71.',
    query: { k: '2', dist: 'lorentzian', width: '0.5' },
  },
  {
    title: 'Sweep through the transition',
    look: 'Let K rise slowly and watch the dot climb the theory curve after K_c = 2γ, then come back down.',
    query: { k: '0', dist: 'lorentzian', width: '0.5', sweep: 'true', speed: '2' },
  },
  {
    title: 'An abrupt transition',
    look: 'With uniformly spread frequencies, synchrony switches on suddenly at K_c = 4w/π, jumping straight to r = π/4.',
    query: { k: '0.5', dist: 'uniform', width: '0.5', sweep: 'true', speed: '2' },
  },
]
