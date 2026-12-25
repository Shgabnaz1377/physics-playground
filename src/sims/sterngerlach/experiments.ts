import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Measure twice, get the same answer',
    look: 'Two magnets both along z: every atom that came out of the first one up comes out of the second one up. Nothing is stopped at the second magnet.',
    query: { magnets: '2', a1: '0', a2: '0', rate: '100' },
  },
  {
    title: 'The middle magnet brings spin-down back',
    look: 'z, then x, then z again. The first magnet removed every spin-down atom, yet a quarter of those reaching the last magnet come out down. Measuring along x wiped out what the atoms knew about z.',
    query: { magnets: '3', a1: '0', a2: '90', a3: '0', rate: '150' },
  },
  {
    title: 'Turn the spin around in steps',
    look: 'z then −z (180°) passes nothing. Put a magnet at 90° in between and an eighth of the atoms get through; at 60° and 120° in steps, more still.',
    query: { magnets: '3', a1: '0', a2: '90', a3: '180', rate: '150' },
  },
]
