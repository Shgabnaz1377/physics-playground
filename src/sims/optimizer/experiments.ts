import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'An ill-conditioned bowl',
    look: 'SGD zig-zags across the narrow valley; momentum and Adam cut straight down it.',
    query: { surface: 'bowl' },
  },
  {
    title: 'Rastrigin’s many traps',
    look: 'Most optimisers stop in the nearest local minimum, not the global one at the centre.',
    query: { surface: 'rastrigin' },
  },
  {
    title: 'Noisy gradients',
    look: 'Gradient noise imitates minibatches: the paths jitter and the loss plateaus above zero.',
    query: { noise: '1.5' },
  },
  {
    title: 'Learning rates too large',
    look: 'Scaled up about six times, some optimisers overshoot and oscillate or diverge.',
    query: { lr: '0.8' },
  },
]
