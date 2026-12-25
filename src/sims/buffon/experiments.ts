import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Throw a thousand needles a second',
    look: 'The estimate homes in on π, but slowly: the error only halves when you drop four times as many needles, and the curve stays inside the shaded band about 19 times in 20.',
    query: { length: '1', rate: '2000' },
  },
  {
    title: 'Short needles waste throws',
    look: 'A needle a tenth of the gap rarely crosses, so each throw tells you little and the estimate wanders far more than with a needle as long as the gap.',
    query: { length: '0.1', rate: '2000' },
  },
  {
    title: 'Long needles still work',
    look: 'A needle three gaps long can cross several lines. The chance of crossing at least one follows a messier formula, but the average number of crossings is still 2l/πd, and counting every crossing still measures π.',
    query: { length: '3', rate: '600' },
  },
]
