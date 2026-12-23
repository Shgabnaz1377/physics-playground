import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Release a charge near the dipole',
    look: 'Click just above the + charge: the test charge follows a field line at first, then overshoots it, because it has inertia and the line only gives the direction of the force.',
    query: { preset: 'dipole' },
  },
  {
    title: 'Two like charges',
    look: 'No line joins them. Halfway between them the field is zero, and the equipotentials cross there in an X.',
    query: { preset: 'like' },
  },
  {
    title: 'Unequal charges',
    look: 'Only half the lines from +2 can end on −1; the rest go off to infinity. Far away the pattern looks like a single charge of +1.',
    query: { preset: 'unequal', lines: '16' },
  },
  {
    title: 'A parallel-plate capacitor',
    look: 'Between the plates the lines are nearly straight and evenly spaced and the equipotentials are flat: a uniform field. It bulges out at the edges.',
    query: { preset: 'capacitor', lines: '8' },
  },
]
