import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Half, then half again',
    look: 'No nucleus knows how old it is: each has the same chance of decaying every second. Yet after one half-life half are gone, after two a quarter remain, and the curve is a clean exponential.',
    query: { chain: 'false', T1: '5' },
  },
  {
    title: 'Few nuclei, lumpy curve',
    look: 'With only a hundred nuclei the count wanders off the smooth curve: the randomness of each decay shows through, by about √N.',
    query: { N: '100', T1: '5' },
  },
  {
    title: 'A decay chain',
    look: 'Let the daughter decay too. It builds up, peaks, and dies away once its parent is used up, just as Bateman’s equations predict.',
    query: { chain: 'true', T1: '6', T2: '2' },
  },
  {
    title: 'Secular equilibrium',
    look: 'With a long-lived parent and a short-lived daughter, the daughter soon decays exactly as fast as it is made: their activities match. This is how radium keeps radon topped up.',
    query: { chain: 'true', T1: '60', T2: '1', speed: '2' },
  },
]
