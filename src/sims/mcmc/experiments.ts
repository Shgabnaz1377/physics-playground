import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Steps too small',
    look: 'Almost every tiny step is accepted, but the chain crawls: the trace wanders slowly and the effective sample size stays small. High acceptance is not the goal.',
    query: { target: 'banana', method: 'metropolis', step: '0.1', speed: '60' },
  },
  {
    title: 'Steps too big',
    look: 'Most proposals land far out in the tails and are rejected (red crosses). The chain sits still for long stretches: the trace turns into flat steps.',
    query: { target: 'banana', method: 'metropolis', step: '3.5', speed: '60' },
  },
  {
    title: 'Hamiltonian Monte Carlo',
    look: 'Each proposal follows a frictionless trajectory along the banana, so it travels far and is still accepted. Compare the effective sample size with Metropolis.',
    query: { target: 'banana', method: 'hmc', eps: '0.15', L: '20', speed: '10' },
  },
  {
    title: 'A narrow ridge',
    look: 'A Gaussian with correlation 0.95. Metropolis has to take steps as small as the narrow width; HMC slides along the ridge.',
    query: { target: 'gaussian', method: 'metropolis', step: '0.4', speed: '100' },
  },
  {
    title: 'Two separate modes',
    look: 'Neither sampler crosses the empty gap easily: the chain stays in one mode for a long time, and the estimated mean of x is badly off until it jumps.',
    query: { target: 'two-modes', method: 'hmc', eps: '0.2', L: '15', speed: '60' },
  },
]
