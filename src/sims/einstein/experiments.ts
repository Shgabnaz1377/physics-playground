import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Hot meets cold',
    look: 'All the energy starts in A. Quanta hop at random, as likely one way as the other, yet the energy flows into B until both have the same temperature, and then stays. Nothing pushes it: there are simply vastly more ways to share it.',
    query: { start: 'hot-a', contact: 'true' },
  },
  {
    title: 'An insulating wall',
    look: 'Keep the solids apart and quanta still hop, but only within each solid: A stays hot and B cold. Tick the box to let them touch.',
    query: { contact: 'false', start: 'hot-a' },
  },
  {
    title: 'Small solids fluctuate',
    look: 'With only a few oscillators the split wanders widely around the likeliest value and the energy sometimes flows back. Large solids hardly fluctuate at all: the second law is a law of large numbers.',
    query: { NA: '20', NB: '20', q: '40', rate: '20' },
  },
  {
    title: 'A big block and a small one',
    look: 'The big block ends up with most of the energy, but at the same temperature as the small one: it is temperature, not energy, that evens out.',
    query: { NA: '600', NB: '60', q: '660', start: 'hot-b' },
  },
]
