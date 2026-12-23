import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Just below the threshold',
    look: 'At p = 0.58 the clusters are large and stringy but none crosses from top to bottom. Nudge p up by a hundredth or two.',
    query: { p: '0.58', L: '128', lattice: 'square' },
  },
  {
    title: 'The incipient cluster',
    look: 'Right at p_c the spanning cluster is a fractal full of holes of every size, and it holds only a small share of the sites.',
    query: { p: '0.59', L: '256', lattice: 'square', seed: '4' },
  },
  {
    title: 'Exactly one half',
    look: 'On the triangular lattice the threshold is exactly ½, a consequence of its symmetry between occupied and empty sites. Watch the histogram of thresholds centre on it.',
    query: { p: '0.5', L: '128', lattice: 'triangular' },
  },
  {
    title: 'Size matters',
    look: 'On a small lattice the thresholds spread widely; on a big one they bunch up around p_c. The width shrinks like L^(−3/4).',
    query: { p: '0.59', L: '16', lattice: 'square' },
  },
]
