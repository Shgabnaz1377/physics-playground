import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Watch the sand find the nodes',
    look: 'Grains bounce wherever the plate moves and come to rest only where it stays still. In a few seconds the sand draws the nodal lines of the vibration.',
    query: { n: '3', m: '2', mix: 'plus' },
  },
  {
    title: 'Same note, different figure',
    look: 'The (3, 1) and (1, 3) waves have the same frequency, so the plate can mix them two ways. The plus mix and the minus mix make quite different figures at the same pitch: switch between them.',
    query: { n: '3', m: '1', mix: 'minus' },
  },
  {
    title: 'Higher notes, finer figures',
    look: 'Each step up in n or m adds a nodal line; the frequency grows roughly as n² + m², so the figures crowd in as the pitch rises.',
    query: { n: '7', m: '4', mix: 'plus' },
  },
  {
    title: 'A gentle shake',
    look: 'With a light shake the sand drifts slowly and the lines are sharp but take longer to form. Shake harder and they form fast but stay fuzzy.',
    query: { n: '5', m: '2', shake: '0.015' },
  },
]
