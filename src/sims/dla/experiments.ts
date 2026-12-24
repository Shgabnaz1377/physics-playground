import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Branches that shield themselves',
    look: 'Wandering particles almost never reach the inner fjords: the tips catch them first. So tips grow faster, and the cluster branches into a fractal like frost or lightning.',
    query: { stick: '1' },
  },
  {
    title: 'Measure the dimension',
    look: 'Watch the dimension readout settle near 1.7 as the cluster grows: more than a line, less than a filled disc. Doubling the radius gives about 3.3 times as many particles, not 4.',
    query: { target: '15000' },
  },
  {
    title: 'Sticky or slippery',
    look: 'Let walkers bounce off most of the time and they wander into the gaps before sticking. The branches thicken and the cluster becomes denser, though still fractal on large scales.',
    query: { stick: '0.05' },
  },
]
