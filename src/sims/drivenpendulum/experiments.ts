import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Period one',
    look: 'A moderate push: after a transient the pendulum swings once per drive cycle, and the strobe shows a single dot.',
    query: { gamma: '1.06' },
  },
  {
    title: 'Period doubling',
    look: 'Push a little harder and the swings alternate big, small, big, small: it now repeats every two drive cycles. The strobe shows two dots.',
    query: { gamma: '1.07' },
  },
  {
    title: 'Four, then eight',
    look: 'Each doubling comes sooner than the last, closing in about 4.7 times faster each time: the same Feigenbaum ratio as the logistic map.',
    query: { gamma: '1.0826' },
  },
  {
    title: 'Chaos and its strange attractor',
    look: 'Past the cascade the motion never repeats. The once-per-cycle strobe paints a folded fractal set: the strange attractor.',
    query: { gamma: '1.5', speed: '2' },
  },
]
