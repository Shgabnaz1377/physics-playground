import type { Experiment } from '@/components/TryThis.vue'

export const experiments: Experiment[] = [
  {
    title: 'Below Tc: domains coarsen',
    look: 'From a random start, patches of up and down spins grow until one wins.',
    query: { T: '1.6' },
  },
  {
    title: 'At the critical point, large lattice',
    look: 'Clusters of every size at once: there is no typical length scale at Tc ≈ 2.269.',
    query: { T: '2.27', size: '256', speed: '6' },
  },
  {
    title: 'Above Tc: disorder',
    look: 'Spins flip independently and the magnetisation stays near zero.',
    query: { T: '4' },
  },
  {
    title: 'A field picks a side',
    look: 'A small h > 0 breaks the up/down symmetry, so the lattice magnetises even above Tc.',
    query: { T: '2.6', h: '0.2' },
  },
]
