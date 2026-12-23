import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Resonant tunnelling',
    look: 'Tuned to a peak, probability piles up between the barriers and leaks out slowly on both sides.',
    query: { potential: 'double', k0: '1.1', sigma: '10' },
  },
  {
    title: 'Over the barrier, yet reflected',
    look: 'E is above V₀, so a classical particle would always pass, but part of the packet still bounces back.',
    query: { k0: '1.9', V0: '1.5' },
  },
  {
    title: 'A thick barrier',
    look: 'Transmission falls roughly like e^(−2κa): at a = 4 hardly anything gets through.',
    query: { a: '4' },
  },
  {
    title: 'Reflection from a well',
    look: 'A dip in the potential also reflects: classically impossible, quantum mechanically routine.',
    query: { potential: 'well', k0: '0.7', a: '4', V0: '1' },
  },
]
