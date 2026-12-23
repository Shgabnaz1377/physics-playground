import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Avalanches of every size',
    look: 'The pile is first filled to its critical state; then grains land one at a time. Most do nothing, some topple a few cells, and now and then one sweeps the whole grid. The histogram is a straight line on log–log axes: a power law, with no typical size.',
    query: { mode: 'drive', where: 'random', rate: '5' },
  },
  {
    title: 'A pile from a single point',
    look: '65 536 grains dropped on one cell spread into a pattern with the square’s symmetry and endless detail, the same whatever order the cells topple in.',
    query: { mode: 'pile', grains: '16', size: '200', speed: '100000' },
  },
  {
    title: 'The identity',
    look: 'The stable piles form a group under “add, then topple”. Its zero element, the pile that changes nothing it is added to, is this fractal.',
    query: { mode: 'identity', size: '128', speed: '200000' },
  },
]
