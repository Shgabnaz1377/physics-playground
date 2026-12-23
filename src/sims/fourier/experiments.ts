import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Three circles',
    look: 'Even three terms give a recognisable heart: smooth curves have fast-decaying coefficients.',
    query: { terms: '3' },
  },
  {
    title: 'A star needs many terms',
    look: 'Sharp corners make |c_k| fall only like 1/k², so ten terms round every point off.',
    query: { shape: 'star', terms: '10' },
  },
  {
    title: 'All 256 terms',
    look: 'With every coefficient the square is rebuilt exactly at the samples: the error falls to rounding.',
    query: { shape: 'square', terms: '256' },
  },
]
